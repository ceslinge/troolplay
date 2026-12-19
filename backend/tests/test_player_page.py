"""Montrer ses personnages ensemble (#201), au choix du joueur : décoché par défaut."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.accounts.models import User
from backend.players.routes import NEEDED, TAKEN
from backend.servers.models import GameServer


def together(
    client: TestClient, pseudo: str | None = "Joueur-de-test", on: bool = True
):
    body: dict = {"show_together": on}
    if pseudo is not None:
        body["pseudo"] = pseudo
    return client.patch("/me/player", json=body)


@pytest.fixture
def two(me: TestClient, mine: int, server: GameServer) -> tuple[int, int]:
    """Maëlis, et Oswin du même joueur."""
    other = me.post("/characters", json={"name": "Oswin", "server_id": server.id})
    return mine, other.json()["id"]


def names(response) -> list[str]:
    return [c["name"] for c in response.json()["characters"]]


def test_by_default_nothing_links_a_player_to_their_characters(
    me: TestClient, stranger: TestClient, two: tuple[int, int]
) -> None:
    assert stranger.get(f"/characters/{two[0]}").json()["player"] is None
    assert stranger.get("/players/Joueur-de-test").status_code == 404


def test_showing_together_needs_a_pseudo(me: TestClient, two: tuple[int, int]) -> None:
    response = together(me, pseudo=None)

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == NEEDED


def test_the_player_page_lists_their_characters(
    me: TestClient, stranger: TestClient, two: tuple[int, int]
) -> None:
    assert together(me).status_code == 200

    page = stranger.get("/players/jöueur-de-test")
    assert page.status_code == 200
    assert page.json()["pseudo"] == "Joueur-de-test"
    assert names(page) == ["Maëlis", "Oswin"]
    assert stranger.get(f"/characters/{two[1]}").json()["player"] == "Joueur-de-test"
    assert me.get("/me").json()["pseudo"] == "Joueur-de-test"
    # Rien d'autre du compte : ni adresse, ni numéro interne.
    assert "user_id" not in page.text
    assert "proprietaire.test@example.com" not in page.text


def test_a_pseudo_is_unique_whatever_the_case_or_accents(
    me: TestClient, stranger: TestClient, two: tuple[int, int]
) -> None:
    together(me)

    response = together(stranger, "JOUEUR-DE-TÉST")

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == TAKEN
    # Son propre pseudo, lui, se réécrit librement.
    assert together(me, "joueur-de-test").status_code == 200


@pytest.mark.parametrize("pseudo", ["C", "x" * 31, "<script>", "   "])
def test_a_pseudo_is_a_plain_name(me: TestClient, pseudo: str) -> None:
    assert together(me, pseudo).status_code == 422


def test_a_character_kept_apart_shows_nowhere_with_the_others(
    me: TestClient, stranger: TestClient, two: tuple[int, int]
) -> None:
    together(me)
    me.patch(f"/characters/{two[1]}", json={"apart": True})

    assert names(stranger.get("/players/Joueur-de-test")) == ["Maëlis"]
    fiche = stranger.get(f"/characters/{two[1]}").json()
    assert fiche["player"] is None
    # Que ce personnage est à part, seul son propriétaire le sait.
    assert "apart" not in fiche
    assert me.get(f"/characters/{two[1]}").json()["apart"] is True


def test_unchecking_hides_everything_again(
    me: TestClient, stranger: TestClient, two: tuple[int, int]
) -> None:
    together(me)

    together(me, pseudo=None, on=False)

    assert stranger.get("/players/Joueur-de-test").status_code == 404
    assert stranger.get(f"/characters/{two[0]}").json()["player"] is None


def test_ignored_characters_stay_out_of_the_page(
    me: TestClient, stranger: TestClient, two: tuple[int, int]
) -> None:
    together(me)
    stranger.put(f"/me/ignored/characters/{two[1]}")

    assert names(stranger.get("/players/Joueur-de-test")) == ["Maëlis"]


def test_a_suspended_player_has_no_page(
    session: Session, me: TestClient, stranger: TestClient, owner: User, two
) -> None:
    together(me)
    owner.banned_at = datetime.now(UTC)
    session.flush()

    assert stranger.get("/players/Joueur-de-test").status_code == 404
