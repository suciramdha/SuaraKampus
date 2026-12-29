import os
from datetime import datetime, timezone
from functools import wraps

import jwt
import requests
from flask import Flask, jsonify, request
from pymongo import MongoClient, DESCENDING
from pymongo.errors import PyMongoError
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

# ==========================================
# KONFIGURASI
# ==========================================

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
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
        auth_header = request.headers.get("Authorization", "")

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

    # Staff boleh mengakses tindak lanjut semua pengaduan.
    if user.get("role") == "staff":
        return None

    # Role selain staff dan mahasiswa tidak diizinkan.
    if user.get("role") != "mahasiswa":
        return jsonify({
            "message": "Role pengguna tidak diizinkan."
        }), 403

    # Minta Complaint Service memeriksa kepemilikan.
    auth_header = request.headers.get("Authorization")

    try:
        response = requests.get(
            f"{COMPLAINT_SERVICE_URL}/api/complaints/{complaint_id}",
            headers={
                "Authorization": auth_header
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
        return jsonify({
            "service": "Resolution Service",
            "status": "unhealthy",
            "database": "disconnected"
        }), 503


# ==========================================
# RESOLUTION API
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

        return jsonify({
            "message": "Catatan tindak lanjut berhasil disimpan.",
            "data": serialize_resolution(document)
        }), 201

    except PyMongoError:
        app.logger.exception("Gagal menyimpan catatan tindak lanjut")

        return jsonify({
            "message": "Gagal menyimpan catatan tindak lanjut."
        }), 503


@app.route("/resolutions/<int:complaint_id>", methods=["GET"])
@authenticate_token
def get_resolutions(complaint_id):

    # Periksa role dan kepemilikan sebelum membaca MongoDB.
    ownership_result = verify_complaint_ownership(complaint_id)

    if ownership_result is not None:
        return ownership_result

    try:
        documents = list(
            resolutions.find({
                "complaint_id": complaint_id
            }).sort("created_at", DESCENDING)
        )

        return jsonify({
            "message": "Catatan tindak lanjut berhasil diambil.",
            "data": [
                serialize_resolution(document)
                for document in documents
            ]
        }), 200

    except PyMongoError:
        app.logger.exception("Gagal mengambil catatan tindak lanjut")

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
