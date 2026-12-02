from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Base class seluruh model ORM Krakatau Sentinel."""


def _build_engine():
    settings = get_settings()
    connect_args: dict[str, object] = {}
    if settings.is_sqlite:
        connect_args = {"check_same_thread": False}
    eng = create_engine(settings.database_url, connect_args=connect_args, pool_pre_ping=True)

    if settings.is_sqlite:

        @event.listens_for(eng, "connect")
        def _enable_sqlite_fk(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return eng


engine = _build_engine()
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, class_=Session)


def get_db() -> Generator[Session, None, None]:
    """Dependency sesi database per request FastAPI."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
