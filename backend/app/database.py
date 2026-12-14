import logging
from collections.abc import Generator

from sqlalchemy import event, inspect, text
from sqlmodel import Session, SQLModel, create_engine

from .config import settings

logger = logging.getLogger(__name__)

_is_sqlite = settings.database_url.startswith("sqlite")
connect_args = {"check_same_thread": False} if _is_sqlite else {}

engine = create_engine(settings.database_url, connect_args=connect_args)


if _is_sqlite:

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


def _migrate_legacy_swiggy_credential() -> None:
    """Move the old singleton Swiggy credential aside (it was not per-user)."""
    inspector = inspect(engine)
    if "swiggycredential" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("swiggycredential")}
    if "user_id" in columns:
        return
    with engine.begin() as connection:
        connection.execute(
            text("ALTER TABLE swiggycredential RENAME TO swiggycredential_legacy")
        )
    logger.warning(
        "Legacy singleton Swiggy credential moved to swiggycredential_legacy. "
        "Connect Swiggy again to create a per-user session."
    )


def init_db() -> None:
    # Import models so SQLModel knows every table before create_all.
    from . import models  # noqa: F401

    _migrate_legacy_swiggy_credential()
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
