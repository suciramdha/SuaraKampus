import json
import logging
import os
import socket
import time
import uuid
from datetime import datetime, timezone

import redis
from redis.exceptions import ResponseError
from pymongo import MongoClient
from pymongo.errors import DuplicateKeyError, PyMongoError


# ==========================================
# KONFIGURASI
# ==========================================

REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))

STREAM_NAME = os.getenv(
    "REDIS_STREAM",
    "suarakampus:complaint-events"
)

DEAD_STREAM = f"{STREAM_NAME}:dead"

CONSUMER_GROUP = os.getenv(
    "REDIS_CONSUMER_GROUP",
    "resolution-service-group"
)

MIN_IDLE_MS = int(os.getenv("MIN_IDLE_MS", "30000"))
MAX_DELIVERIES = int(os.getenv("MAX_DELIVERIES", "5"))

MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb://resolution-db:27017/"
)

MONGO_DATABASE = os.getenv(
    "MONGO_DATABASE",
    "suara_kampus_resolution"
)

SUPPORTED_EVENTS = {
    "complaint.status_changed"
}


# ==========================================
# STRUCTURED LOGGING (JSON)
# ==========================================

class JsonFormatter(logging.Formatter):

    def format(self, record):
        data = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "service": "resolution-consumer",
            "message": record.getMessage()
        }

        fields = (
            "event_id",
            "request_id",
            "entry_id",
            "deliveries",
            "max_deliveries",
            "event_type",
            "consumer_group",
            "consumer_name",
            "stream"
        )

        for field in fields:
            value = getattr(record, field, None)

            if value is not None:
                data[field] = value

        if record.exc_info:
            data["exception"] = self.formatException(
                record.exc_info
            )

        return json.dumps(
            data,
            ensure_ascii=False
        )


handler = logging.StreamHandler()
handler.setFormatter(JsonFormatter())

logger = logging.getLogger("resolution-consumer")
logger.setLevel(os.getenv("LOG_LEVEL", "INFO").upper())
logger.handlers.clear()
logger.addHandler(handler)
logger.propagate = False


# ==========================================
# KONEKSI REDIS DAN MONGODB
# ==========================================

redis_client = redis.Redis(
    host=REDIS_HOST,
    port=REDIS_PORT,
    decode_responses=True,
    socket_connect_timeout=5,
    socket_timeout=15,
    health_check_interval=30
)

mongo_client = MongoClient(
    MONGO_URI,
    serverSelectionTimeoutMS=5000
)

database = mongo_client[MONGO_DATABASE]

processed_events = database["complaint_status_events"]

processed_events.create_index(
    "event_id",
    unique=True
)


# ==========================================
# IDENTITAS CONSUMER
# ==========================================

CONSUMER_NAME = (
    f"resolution-consumer-{socket.gethostname()}-"
    f"{uuid.uuid4().hex[:8]}"
)


# ==========================================
# CONSUMER GROUP
# ==========================================

def create_consumer_group():
    try:
        redis_client.xgroup_create(
            name=STREAM_NAME,
            groupname=CONSUMER_GROUP,
            id="0",
            mkstream=True
        )

        logger.info(
            "Consumer Group berhasil dibuat.",
            extra={
                "consumer_group": CONSUMER_GROUP,
                "stream": STREAM_NAME
            }
        )

    except ResponseError as error:
        if "BUSYGROUP" in str(error):
            logger.info(
                "Consumer Group sudah tersedia.",
                extra={
                    "consumer_group": CONSUMER_GROUP,
                    "stream": STREAM_NAME
                }
            )
        else:
            raise


# ==========================================
# MEMPROSES EVENT
# ==========================================

def process_event(entry_id, fields):
    event_id = fields.get("id")
    event_type = fields.get("type")
    payload = fields.get("data")

    if not event_id or not event_type or not payload:
        raise ValueError("Field event wajib tidak lengkap.")

    event = json.loads(payload)

    if not isinstance(event, dict):
        raise ValueError("Payload event harus berupa JSON object.")

    if event.get("id") != event_id:
        raise ValueError("Event ID tidak cocok dengan payload.")

    if event.get("type") != event_type:
        raise ValueError("Event type tidak cocok dengan payload.")

    request_id = event.get("request_id")

    if event_type not in SUPPORTED_EVENTS:
        logger.warning(
            "Event tidak dikenal, akan di-ACK.",
            extra={
                "event_id": event_id,
                "request_id": request_id,
                "event_type": event_type,
                "entry_id": entry_id
            }
        )
        return

    event_data = event.get("data")

    if not isinstance(event_data, dict):
        raise ValueError("Data event harus berupa JSON object.")

    complaint_id = event_data.get("complaint_id")

    if (
        not isinstance(complaint_id, int)
        or isinstance(complaint_id, bool)
        or complaint_id <= 0
    ):
        raise ValueError("complaint_id tidak valid.")

    document = {
        "event_id": event_id,
        "event_type": event_type,
        "occurred_at": event.get("occurred_at"),
        "request_id": request_id,
        "data": event_data,
        "stream_entry_id": entry_id,
        "processed_at": datetime.now(timezone.utc)
    }

    processed_events.insert_one(document)

    logger.info(
        "Event berhasil diproses.",
        extra={
            "event_id": event_id,
            "request_id": request_id,
            "event_type": event_type,
            "entry_id": entry_id
        }
    )


# ==========================================
# PENDING
# ==========================================

def get_delivery_count(entry_id):
    pending = redis_client.xpending_range(
        STREAM_NAME,
        CONSUMER_GROUP,
        min=entry_id,
        max=entry_id,
        count=1
    )

    if not pending:
        return 0

    return pending[0]["times_delivered"]


# ==========================================
# DEAD LETTER QUEUE
# ==========================================

def send_to_dead_letter(
    entry_id,
    fields,
    delivery_count,
    reason
):
    dead_payload = {
        "dead_entry_id": entry_id,
        "dead_deliveries": str(delivery_count),
        "dead_group": CONSUMER_GROUP,
        "reason": str(reason)[:1000],
        "original_fields": json.dumps(
            fields,
            ensure_ascii=False
        ),
        "failed_at": datetime.now(timezone.utc).isoformat()
    }

    # XADD dan XACK dijalankan dalam satu transaksi Redis.
    # Jika transaksi gagal, pesan asli tetap pending.

    pipeline = redis_client.pipeline(transaction=True)

    pipeline.xadd(
        DEAD_STREAM,
        dead_payload,
        maxlen=10000,
        approximate=True
    )

    pipeline.xack(
        STREAM_NAME,
        CONSUMER_GROUP,
        entry_id
    )

    pipeline.execute()

    logger.error(
        "Event dipindahkan ke DLQ.",
        extra={
            "entry_id": entry_id,
            "deliveries": delivery_count,
            "consumer_group": CONSUMER_GROUP
        }
    )


# ==========================================
# ACK DAN RETRY
# ==========================================

def handle_message(entry_id, fields):
    try:
        process_event(entry_id, fields)

        redis_client.xack(
            STREAM_NAME,
            CONSUMER_GROUP,
            entry_id
        )

    except DuplicateKeyError:
        logger.warning(
            "Event duplikat ditemukan.",
            extra={
                "entry_id": entry_id,
                "event_id": fields.get("id")
            }
        )

        redis_client.xack(
            STREAM_NAME,
            CONSUMER_GROUP,
            entry_id
        )

    except Exception as error:
        logger.exception(
            "Gagal memproses event.",
            extra={
                "entry_id": entry_id,
                "event_id": fields.get("id")
            }
        )

        try:
            delivery_count = get_delivery_count(entry_id)

            if delivery_count >= MAX_DELIVERIES:
                send_to_dead_letter(
                    entry_id,
                    fields,
                    delivery_count,
                    error
                )
            else:
                logger.warning(
                    "Event tetap pending untuk dicoba ulang.",
                    extra={
                        "entry_id": entry_id,
                        "deliveries": delivery_count,
                        "max_deliveries": MAX_DELIVERIES
                    }
                )

        except redis.RedisError:
            logger.exception(
                "Gagal menangani pending event.",
                extra={
                    "entry_id": entry_id
                }
            )


# ==========================================
# RECLAIM PENDING EVENT
# ==========================================

def reclaim_pending_events():
    start_id = "0-0"

    while True:
        result = redis_client.xautoclaim(
            name=STREAM_NAME,
            groupname=CONSUMER_GROUP,
            consumername=CONSUMER_NAME,
            min_idle_time=MIN_IDLE_MS,
            start_id=start_id,
            count=10
        )

        next_start_id = result[0]
        messages = result[1]

        for entry_id, fields in messages:
            handle_message(entry_id, fields)

        if next_start_id == "0-0":
            break

        start_id = next_start_id


# ==========================================
# MEMBACA EVENT BARU
# ==========================================

def read_new_events():
    results = redis_client.xreadgroup(
        groupname=CONSUMER_GROUP,
        consumername=CONSUMER_NAME,
        streams={
            STREAM_NAME: ">"
        },
        count=10,
        block=5000
    )

    for stream, messages in results:
        for entry_id, fields in messages:
            handle_message(entry_id, fields)


# ==========================================
# MAIN CONSUMER
# ==========================================

def main():
    logger.info(
        "Resolution Consumer sedang dimulai.",
        extra={
            "consumer_name": CONSUMER_NAME,
            "consumer_group": CONSUMER_GROUP,
            "stream": STREAM_NAME
        }
    )

    while True:
        try:
            redis_client.ping()
            mongo_client.admin.command("ping")

            create_consumer_group()

            logger.info(
                "Consumer aktif dan siap menerima event.",
                extra={
                    "consumer_name": CONSUMER_NAME,
                    "consumer_group": CONSUMER_GROUP,
                    "stream": STREAM_NAME
                }
            )

            break

        except Exception:
            logger.exception(
                "Koneksi Redis atau MongoDB belum tersedia."
            )
            time.sleep(5)

    while True:
        try:
            reclaim_pending_events()
            read_new_events()

        except redis.RedisError:
            logger.exception(
                "Koneksi Redis bermasalah. Mencoba kembali."
            )
            time.sleep(5)

        except Exception:
            logger.exception(
                "Terjadi kesalahan pada Consumer."
            )
            time.sleep(2)


if __name__ == "__main__":
    try:
        main()
    finally:
        mongo_client.close()
        redis_client.close()
