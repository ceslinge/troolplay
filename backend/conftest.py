"""Les tests en parallèle (#234) : `pytest -n auto` lance un fil par cœur, et chaque fil a sa
propre base, migrée à neuf au démarrage. Les fils ne se marchent jamais dessus, et une base
laissée par une autre branche (d'autres migrations) ne gêne pas.

Ce fichier est à la racine pour passer avant tests/conftest.py : la base doit être choisie
avant que le moteur de backend.db ne soit créé.
"""

import os

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text

from backend.config import settings

WORKER = os.environ.get("PYTEST_XDIST_WORKER")


def _admin(sql: str) -> None:
    """Créer ou supprimer une base se fait hors transaction, depuis la base principale."""
    admin = create_engine(settings.database_url, isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.execute(text(sql))
    admin.dispose()


if WORKER:
    name = f"{settings.postgres_db}_test_{WORKER}"
    _admin(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
    _admin(f'CREATE DATABASE "{name}"')
    settings.postgres_db = name
    command.upgrade(
        Config(os.path.join(os.path.dirname(__file__), "alembic.ini")), "head"
    )


def pytest_sessionfinish(session: pytest.Session) -> None:
    if not WORKER:
        return
    from backend.db import engine

    engine.dispose()
    database = settings.postgres_db
    settings.postgres_db = database.removesuffix(f"_test_{WORKER}")
    _admin(f'DROP DATABASE IF EXISTS "{database}" WITH (FORCE)')
