import json
import logging
from datetime import UTC, datetime


class JsonFormatter(logging.Formatter):
    """Formatter log terstruktur satu baris JSON."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "waktu": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "pesan": record.getMessage(),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def configure_logging(level: str = "INFO") -> None:
    """Atur logging terstruktur untuk seluruh layanan backend."""
    root = logging.getLogger()
    root.setLevel(level.upper())
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    root.handlers = [handler]
