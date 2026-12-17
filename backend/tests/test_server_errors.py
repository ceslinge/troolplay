"""Les erreurs du serveur (#61) : journalisées sans données personnelles, et le site dit sa santé."""

import logging

import pytest
from fastapi.testclient import TestClient

from backend.main import SERVER_ERROR, app

ADDRESS = "joueuse.secrete@example.com"


@pytest.fixture
def broken() -> str:
    """Une route qui casse, en citant une adresse dans son message, comme le ferait la base."""
    path = "/essai-panne/{item_id}"

    def explode(item_id: int) -> None:
        raise RuntimeError(
            f"Fiche {item_id} : clé (lower(email))=({ADDRESS}) existe déjà"
        )

    app.add_api_route(path, explode, methods=["POST"])
    yield "/essai-panne/7?q=" + ADDRESS
    app.router.routes[:] = [
        r for r in app.router.routes if getattr(r, "path", None) != path
    ]


def test_an_unexpected_error_answers_plainly(client: TestClient, broken: str) -> None:
    response = client.post(broken)

    assert response.status_code == 500
    assert response.json() == {"detail": SERVER_ERROR}


def test_the_log_says_what_and_where_but_nothing_personal(
    client: TestClient, broken: str, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.ERROR, logger="uvicorn.error.troolplay"):
        client.post(broken)

    logged = caplog.text
    assert "RuntimeError" in logged
    assert "/essai-panne/{item_id}" in logged
    assert "explode" in logged
    assert ADDRESS not in logged
    assert "email" not in logged
    assert "Fiche 7" not in logged


def test_health_checks_the_database(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_says_when_the_database_is_down(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def no_database():
        raise ConnectionError("connexion refusée à db:5432")

    monkeypatch.setattr("backend.main.SessionLocal", no_database)

    response = client.get("/health")

    assert response.status_code == 503
    assert response.json() == {"status": "base injoignable"}
