
import os
import json
import logging
import time
import uuid

from datetime import datetime, timezone
from functools import wraps

import jwt
import requests

from flask import Flask, jsonify, request, g, has_request_context
from pymongo import MongoClient, DESCENDING
from pymongo.errors import PyMongoError
from dotenv import load_dotenv


# ==========================================
# ENVIRONMENT
# ==========================================

load_dotenv()

app = Flask(__name__)


# ==========================================
# STRUCTURED JSON LOGGING
# ==========================================

class JsonFormatter(logging.Formatter):

    def format(self, record):
        data = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "service": "resolution-service",
            "message": record.getMessage()
        }

        if has_request_context():
            data["request_id"] = getattr(g, "request_id", None)

        fields = (
            "status_code",
            "method",
            "path",
            "duration_ms",
            "complaint_id",
            "staff_id",
            "total"
        )

        for field in fields:
            value = getattr(record, field, None)

            if value is not None:
                data[field] = value

        if record.exc_info:
            data["exception"] = self.formatException(record.exc_info)

        return json.dumps(data, ensure_ascii=False)


handler = logging.StreamHandler()
handler.setFormatter(JsonFormatter())

app.logger.handlers.clear()
app.logger.addHandler(handler)
app.logger.setLevel(logging.INFO)
app.logger.propagate = False


@app.before_request
def assign_request_id():
    g.request_id = (
        request.headers.get("X-Request-Id")
        or str(uuid.uuid4())
    )

    g.request_start = time.perf_counter()


@app.after_request
def log_request(response):
    duration_ms = round(
        (time.perf_counter() - g.request_start) * 1000,
        2
    )

    app.logger.info(
        "HTTP request completed",
        extra={
            "status_code": response.status_code,
            "method": request.method,
            "path": request.path,
            "duration_ms": duration_ms
        }
    )

    response.headers["X-Request-Id"] = g.request_id

    return response


# ==========================================
# KONFIGURASI
# ==========================================

MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb://localhost:27017/"
)

MONGO_DATABASE = os.getenv(
    "MONGO_DATABASE",
    "suara_kampus_resolution"
)

JWT_SECRET = os.getenv("JWT_SECRET")

COMPLAINT_SERVICE_URL = os.getenv(
    "COMPLAINT_SERVICE_URL",
    "http://host.docker.internal:8001"
).rstrip("/")


if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET belum dikonfigurasi.")


mongo_client = MongoClient(
    MONGO_URI,
    serverSelectionTimeoutMS=3000
)

database = mongo_client[MONGO_DATABASE]
resolutions = database["resolutions"]


# ==========================================
# JWT AUTHENTICATION
# ==========================================

def authenticate_token(function):

    @wraps(function)
    def wrapper(*args, **kwargs):

        auth_header = request.headers.get(
            "Authorization",
            ""
        )

        if not auth_header.startswith("Bearer "):
            return jsonify({
                "message": "Token tidak ditemukan. Silakan login."
            }), 401

        token = auth_header.split(" ", 1)[1]

        try:
            decoded = jwt.decode(
                token,
                JWT_SECRET,
                algorithms=["HS256"],
                issuer="suara-kampus"
            )

            if not decoded.get("sub") or not decoded.get("role"):
                return jsonify({
                    "message": "Informasi pengguna dalam token tidak lengkap."
                }), 401

            request.current_user = decoded

        except jwt.InvalidTokenError:
            return jsonify({
                "message": "Token tidak valid atau sudah kedaluwarsa."
            }), 401

        return function(*args, **kwargs)

    return wrapper


# ==========================================
# STAFF AUTHORIZATION
# ==========================================

def staff_only(function):

    @wraps(function)
    def wrapper(*args, **kwargs):

        user = getattr(request, "current_user", {})

        if user.get("role") != "staff":
            return jsonify({
                "message": "Hanya staff yang dapat mengelola tindak lanjut."
            }), 403

        return function(*args, **kwargs)

    return wrapper


# ==========================================
# PEMERIKSAAN KEPEMILIKAN PENGADUAN
# ==========================================

def verify_complaint_ownership(complaint_id):

    user = request.current_user

    if user.get("role") == "staff":
        return None

    if user.get("role") != "mahasiswa":
        return jsonify({
            "message": "Role pengguna tidak diizinkan."
        }), 403

    auth_header = request.headers.get("Authorization")

    try:
        response = requests.get(
            f"{COMPLAINT_SERVICE_URL}/api/complaints/{complaint_id}",
            headers={
                "Authorization": auth_header,
                "X-Request-Id": g.request_id
            },
            timeout=5
        )

        if response.status_code == 200:
            return None

        if response.status_code == 404:
            return jsonify({
                "message": "Pengaduan tidak ditemukan atau bukan milik Anda."
            }), 404

        if response.status_code in (401, 403):
            return jsonify({
                "message": "Akses ke pengaduan ditolak."
            }), response.status_code

        app.logger.error(
            "Complaint Service mengembalikan status %s",
            response.status_code
        )

        return jsonify({
            "message": "Gagal memverifikasi kepemilikan pengaduan."
        }), 503

    except requests.RequestException:
        app.logger.exception(
            "Tidak dapat menghubungi Complaint Service."
        )

        return jsonify({
            "message": "Complaint Service sedang tidak tersedia."
        }), 503


# ==========================================
# SERIALIZATION
# ==========================================

def serialize_resolution(document):

    return {
        "id": str(document["_id"]),
        "complaint_id": document["complaint_id"],
        "description": document["description"],
        "staff_id": document["staff_id"],
        "staff_name": document["staff_name"],
        "created_at": document["created_at"].isoformat()
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.route("/", methods=["GET"])
def index():

    return jsonify({
        "service": "Resolution Service",
        "message": "Resolution Service SuaraKampus aktif",
        "status": "success"
    }), 200


@app.route("/health", methods=["GET"])
def health():

    try:
        mongo_client.admin.command("ping")

        return jsonify({
            "service": "Resolution Service",
            "status": "healthy",
            "database": "connected"
        }), 200

    except PyMongoError:
        app.logger.exception(
            "Health check MongoDB gagal."
        )

        return jsonify({
            "service": "Resolution Service",
            "status": "unhealthy",
            "database": "disconnected"
        }), 503


# ==========================================
# CREATE RESOLUTION
# ==========================================

@app.route("/resolutions", methods=["POST"])
@authenticate_token
@staff_only
def create_resolution():

    data = request.get_json(silent=True) or {}

    complaint_id = data.get("complaint_id")
    description = data.get("description")

    if (
        isinstance(complaint_id, bool)
        or not isinstance(complaint_id, int)
        or complaint_id <= 0
    ):
        return jsonify({
            "message": "complaint_id harus berupa bilangan bulat positif."
        }), 422

    if not isinstance(description, str) or not description.strip():
        return jsonify({
            "message": "description wajib diisi."
        }), 422

    user = request.current_user

    document = {
        "complaint_id": complaint_id,
        "description": description.strip(),
        "staff_id": user["sub"],
        "staff_name": user.get("name", "Staff"),
        "created_at": datetime.now(timezone.utc)
    }

    try:
        result = resolutions.insert_one(document)

        document["_id"] = result.inserted_id

        app.logger.info(
            "Catatan tindak lanjut berhasil disimpan.",
            extra={
                "complaint_id": complaint_id,
                "staff_id": user["sub"]
            }
        )

        return jsonify({
            "message": "Catatan tindak lanjut berhasil disimpan.",
            "data": serialize_resolution(document)
        }), 201

    except PyMongoError:
        app.logger.exception(
            "Gagal menyimpan catatan tindak lanjut."
        )

        return jsonify({
            "message": "Gagal menyimpan catatan tindak lanjut."
        }), 503


# ==========================================
# GET RESOLUTIONS
# ==========================================

@app.route("/resolutions/<int:complaint_id>", methods=["GET"])
@authenticate_token
def get_resolutions(complaint_id):

    ownership_result = verify_complaint_ownership(
        complaint_id
    )

    if ownership_result is not None:
        return ownership_result

    try:
        documents = list(
            resolutions.find({
                "complaint_id": complaint_id
            }).sort(
                "created_at",
                DESCENDING
            )
        )

        app.logger.info(
            "Catatan tindak lanjut berhasil diambil.",
            extra={
                "complaint_id": complaint_id,
                "total": len(documents)
            }
        )

        return jsonify({
            "message": "Catatan tindak lanjut berhasil diambil.",
            "data": [
                serialize_resolution(document)
                for document in documents
            ]
        }), 200

    except PyMongoError:
        app.logger.exception(
            "Gagal mengambil catatan tindak lanjut."
        )

        return jsonify({
            "message": "Gagal mengambil catatan tindak lanjut."
        }), 503


# ==========================================
# MENJALANKAN SERVICE
# ==========================================

if __name__ == "__main__":

    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5000)),
        debug=False
    )
