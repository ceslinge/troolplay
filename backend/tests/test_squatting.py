"""Quelqu'un s'inscrit avec l'adresse d'un autre (#200, revue de sécurité du 16 décembre).

La personne qui reçoit le mail doit pouvoir reconnaître le compte, le refuser, ou le reprendre
sans hériter en silence de ce que l'intrus y a mis. Et son adresse n'est pas inondée de mails.
"""

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session
from support import PASSWORD, link_token, sign_up

from backend.accounts.models import ThrottleEvent, User
from backend.characters.models import Character
from backend.servers.models import GameServer

VICTIM = "victime.test@example.com"


def squat(client: TestClient, outbox: list, server: GameServer) -> str:
    """L'intrus s'inscrit avec l'adresse de la victime et épingle une fiche ; le lien part chez elle."""
    assert sign_up(client, VICTIM).status_code == 201
    client.post("/characters", json={"name": "Usurpée", "server_id": server.id})
    return link_token(next(m for m in outbox if m["to"] == VICTIM))


def account(session: Session) -> User | None:
    session.expire_all()
    return session.scalars(select(User).where(User.email == VICTIM)).one_or_none()


def test_the_link_shows_what_it_would_confirm_without_confirming(
    session: Session, client: TestClient, outbox: list, server: GameServer
) -> None:
    token = squat(client, outbox, server)

    with TestClient(client.app) as victim:
        shown = victim.post("/accounts/verify/check", json={"token": token})

    assert shown.status_code == 200
    assert shown.json()["email"] == VICTIM
    assert shown.json()["characters"] == ["Usurpée"]
    assert account(session).email_verified_at is None


def test_not_me_erases_the_account_and_its_sheets(
    session: Session, client: TestClient, outbox: list, server: GameServer
) -> None:
    token = squat(client, outbox, server)

    with TestClient(client.app) as victim:
        assert (
            victim.post("/accounts/verify/refuse", json={"token": token}).status_code
            == 204
        )
        assert victim.post("/accounts/verify", json={"token": token}).status_code == 400

    assert account(session) is None
    assert (
        session.scalars(select(Character).where(Character.name == "Usurpée")).all()
        == []
    )
    # L'intrus, encore connecté, n'a plus de compte.
    assert client.get("/me").status_code == 401


def test_a_confirmed_account_is_never_erased_by_a_link(
    session: Session, client: TestClient, outbox: list, server: GameServer
) -> None:
    token = squat(client, outbox, server)
    account(session).email_verified_at = datetime.now(UTC)
    session.flush()

    with TestClient(client.app) as victim:
        assert (
            victim.post("/accounts/verify/refuse", json={"token": token}).status_code
            == 409
        )

    assert account(session) is not None


def test_a_dead_link_shows_nothing(client: TestClient) -> None:
    for path in ("/accounts/verify/check", "/accounts/verify/refuse"):
        assert client.post(path, json={"token": "rien"}).status_code == 400


def test_taking_back_the_address_lists_the_sheets_already_there(
    session: Session, client: TestClient, outbox: list, server: GameServer
) -> None:
    squat(client, outbox, server)

    with TestClient(client.app) as victim:
        victim.post("/password/forgot", json={"email": VICTIM})
        reset = link_token(next(m for m in reversed(outbox) if m["to"] == VICTIM))
        taken = victim.post(
            "/password/reset", json={"token": reset, "password": PASSWORD + "!"}
        )

    assert taken.status_code == 200
    assert taken.json()["earlier_characters"] == ["Usurpée"]
    # Repris : l'intrus est déconnecté.
    assert client.get("/me").status_code == 401


def test_an_address_gets_five_links_a_day_at_most(
    session: Session, client: TestClient, outbox: list, server: GameServer
) -> None:
    squat(client, outbox, server)
    # Cinq renvois plus tôt dans la journée, au-delà de la limite par heure.
    earlier = datetime.now(UTC) - timedelta(hours=3)
    session.add_all(
        ThrottleEvent(action="resend-day", key=VICTIM, created_at=earlier)
        for _ in range(5)
    )
    session.flush()

    response = client.post("/accounts/verify/resend", json={"email": VICTIM})

    assert response.status_code == 429
