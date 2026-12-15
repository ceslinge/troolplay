"""Un compte qui n'a pas encore confirmé son adresse (#200).

Connecté dès l'inscription, il ne fait que ses fiches, que lui seul voit, et gérer son
compte. Garde-fou : sur chaque route qui demande d'être connecté, il reçoit 403, sauf
sur celles qui lui sont ouvertes (NewcomerUser, SessionUser). Une route ajoutée plus
tard est vérifiée d'office.
"""

import re
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from httpx import Response
from sqlalchemy.orm import Session

from backend.accounts.models import User
from backend.accounts.sessions import UNVERIFIED
from backend.characters.models import Character
from backend.main import app
from backend.servers.models import GameServer

# Ce qu'un nouveau venu peut faire avant de confirmer son adresse : ses fiches, et son compte.
OPEN_TO_NEWCOMERS = {
    ("GET", "/me"),
    ("GET", "/me/export"),
    ("GET", "/me/decisions"),
    ("POST", "/me/decisions/{action_id}/contest"),
    ("PATCH", "/me/password"),
    ("DELETE", "/me"),
    ("DELETE", "/session"),
    ("GET", "/me/characters"),
    ("PUT", "/me/characters/order"),
    ("POST", "/characters"),
    ("PATCH", "/characters/{character_id}"),
    ("DELETE", "/characters/{character_id}"),
    ("PUT", "/characters/{character_id}/hangouts"),
}


@pytest.fixture
def newcomer_user(session: Session, make_member) -> User:
    user: User = make_member("nouveau.venu.test@example.com")
    user.email_verified_at = None
    session.flush()
    return user


@pytest.fixture
def newcomer(
    client: TestClient, newcomer_user: User, member_password: str
) -> Iterator[TestClient]:
    """Un nouveau venu connecté. Dépend de client : c'est lui qui branche la base de test."""
    with TestClient(app) as other:
        # La connexion est ouverte à une adresse pas encore confirmée.
        response = other.post(
            "/session", json={"email": newcomer_user.email, "password": member_password}
        )
        assert response.status_code == 204
        yield other


def every_route() -> list[tuple[str, str]]:
    return [
        (method.upper(), path)
        for path, methods in app.openapi()["paths"].items()
        for method in methods
    ]


def respond(client: TestClient, method: str, path: str) -> Response:
    url = re.sub(r"\{[^}]+\}", "1", path)
    body = {} if method in ("POST", "PUT", "PATCH") else None
    return client.request(method, url, json=body)


def call(client: TestClient, method: str, path: str) -> int:
    return respond(client, method, path).status_code


def test_the_open_routes_still_exist() -> None:
    assert OPEN_TO_NEWCOMERS <= set(every_route())


@pytest.mark.parametrize(
    ("method", "path"),
    [r for r in every_route() if r not in OPEN_TO_NEWCOMERS],
    ids=lambda value: value,
)
def test_a_newcomer_waits_for_its_address_everywhere_else(
    client: TestClient, newcomer: TestClient, method: str, path: str
) -> None:
    """Là où un visiteur doit se connecter, un nouveau venu doit d'abord confirmer."""
    with TestClient(app) as visitor:
        as_visitor = call(visitor, method, path)

    as_newcomer = call(newcomer, method, path)

    assert as_newcomer == (403 if as_visitor == 401 else as_visitor)


@pytest.mark.parametrize(("method", "path"), sorted(OPEN_TO_NEWCOMERS))
def test_the_open_routes_let_a_newcomer_in(
    newcomer: TestClient, method: str, path: str
) -> None:
    """Il peut y être refusé pour une autre raison (la fiche n°1 n'est pas la sienne),
    jamais parce que son adresse attend."""
    response = respond(newcomer, method, path)

    assert response.status_code != 401
    assert not response.content or response.json().get("detail") != UNVERIFIED


def pin(client: TestClient, server: GameServer) -> int:
    response = client.post(
        "/characters", json={"name": "Nouvelle", "server_id": server.id}
    )
    assert response.status_code == 201
    return response.json()["id"]


def test_a_newcomers_sheet_is_seen_by_its_owner_only(
    newcomer: TestClient, stranger: TestClient, server: GameServer
) -> None:
    sheet = pin(newcomer, server)

    assert newcomer.get(f"/characters/{sheet}").status_code == 200
    assert stranger.get(f"/characters/{sheet}").status_code == 404
    listed = stranger.get("/characters", params={"server_id": server.id}).json()
    assert sheet not in [c["id"] for c in listed["items"]]
    assert sheet not in [c["id"] for c in stranger.get("/home").json()["recent"]]


def test_confirming_the_address_puts_the_sheet_on_the_board(
    session: Session,
    newcomer: TestClient,
    newcomer_user: User,
    stranger: TestClient,
    server: GameServer,
) -> None:
    sheet = pin(newcomer, server)

    newcomer_user.email_verified_at = datetime.now(UTC)
    session.flush()

    assert stranger.get(f"/characters/{sheet}").status_code == 200


@pytest.fixture
def tidy(client: TestClient, member: User, log_in_as) -> Callable[[], object]:
    """Le ménage se fait au passage, à chaque connexion réussie."""
    return lambda: log_in_as(client, member)


def test_an_unconfirmed_account_is_reminded_once_after_five_days(
    session: Session, tidy, newcomer_user: User, outbox: list
) -> None:
    newcomer_user.created_at = datetime.now(UTC) - timedelta(days=5, hours=1)
    session.flush()

    tidy()
    tidy()

    reminders = [m for m in outbox if m["to"] == newcomer_user.email]
    assert len(reminders) == 1
    assert "jeton=" in reminders[0]["body"]
    assert newcomer_user.verify_reminded_at is not None


def test_an_unconfirmed_account_is_erased_with_its_sheets_after_seven_days(
    session: Session,
    tidy,
    newcomer: TestClient,
    newcomer_user: User,
    server: GameServer,
) -> None:
    sheet = pin(newcomer, server)
    user_id = newcomer_user.id
    newcomer_user.created_at = datetime.now(UTC) - timedelta(days=7, hours=1)
    session.flush()

    tidy()

    session.expire_all()
    assert session.get(User, user_id) is None
    assert session.get(Character, sheet) is None


def test_a_confirmed_account_is_never_erased(
    session: Session, tidy, owner: User
) -> None:
    owner.created_at = datetime.now(UTC) - timedelta(days=30)
    session.flush()

    tidy()

    session.expire_all()
    assert session.get(User, owner.id) is not None
