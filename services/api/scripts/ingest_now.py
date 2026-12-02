"""Skrip CLI untuk mengambil data Open-Meteo terbaru & menjalankan inferensi LSTM."""

from __future__ import annotations

import json
import sys
from pathlib import Path

API_DIR = Path(__file__).resolve().parents[1]
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from app.core.config import get_settings  # noqa: E402
from app.core.database import SessionLocal  # noqa: E402
from app.services.ingest import bootstrap_telemetry_if_empty, run_ingest_cycle  # noqa: E402


def main() -> None:
    settings = get_settings()
    with SessionLocal() as db:
        result = run_ingest_cycle(db, settings)
        if not result["sukses"]:
            bootstrap_telemetry_if_empty(db, settings)
    print(json.dumps(result, indent=2, default=str))


if __name__ == "__main__":
    main()
