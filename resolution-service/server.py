import os
from flask import Flask, jsonify
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb://localhost:27017/"
)

MONGO_DATABASE = os.getenv(
    "MONGO_DATABASE",
    "suara_kampus_resolution"
)

mongo_client = MongoClient(
    MONGO_URI,
    serverSelectionTimeoutMS=3000
)

database = mongo_client[MONGO_DATABASE]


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


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5000)),
        debug=False
    )