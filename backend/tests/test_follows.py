"""Suivre un personnage ou un joueur, garder une histoire (#136) : tout reste privé."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.characters.models import Character
from backend.follows import routes as follows
from backend.servers.models import GameServer
from backend.stories.models import Story

PSEUDO = "Joueur-de-test"


def follow(client: TestClient, character_id: int) -> int:
    return client.put(f"/me/followed/characters/{character_id}").status_code


def followed(client: TestClient, character_id: int) -> str | None:
    return client.get(f"/characters/{character_id}").json()["followed"]


def show_together(client: TestClient, on: bool = True) -> None:
    body: dict = (
        {"show_together": on, "pseudo": PSEUDO} if on else {"show_together": False}
    )
    assert client.patch("/me/player", json=body).status_code == 200


@pytest.fixture
def oswin(me: TestClient, server: GameServer) -> int:
    """Un second personnage du même joueur."""
    return me.post(
        "/characters", json={"name": "Oswin", "server_id": server.id}
    ).json()["id"]


def test_following_a_character_is_known_to_me_alone(
    me: TestClient, stranger: TestClient, moderator: TestClient, mine: int
) -> None:
    assert follow(stranger, mine) == 204
    assert follow(stranger, mine) == 204

    assert followed(stranger, mine) == "character"
    # Ni son joueur, ni l'équipe, ni un visiteur n'en savent rien : pas même un compteur.
    for other in (me, moderator):
        assert other.get(f"/characters/{mine}").json()["followed"] is None
    assert "follow" not in me.get("/me/characters").text
    names = [c["name"] for c in stranger.get("/me/followed").json()["characters"]]
    assert names == ["Maëlis"]

    assert stranger.delete(f"/me/followed/characters/{mine}").status_code == 204
    assert followed(stranger, mine) is None
    assert stranger.get("/me/followed").json()["characters"] == []


def test_not_my_own_and_not_what_i_cannot_read(
    session: Session, me: TestClient, stranger: TestClient, mine: int
) -> None:
    assert follow(me, mine) == 422

    session.get(Character, mine).hidden_at = datetime.now(UTC)
    session.flush()
    assert follow(stranger, mine) == 404
    assert follow(stranger, 999_999) == 404


def test_following_and_ignoring_exclude_each_other(
    stranger: TestClient, mine: int
) -> None:
    assert stranger.put(f"/me/ignored/{mine}").status_code == 204
    follow(stranger, mine)
    assert stranger.get("/me/ignored").json()["items"] == []

    stranger.put(f"/me/ignored/{mine}")
    assert followed(stranger, mine) is None
    assert stranger.get("/me/followed").json()["characters"] == []


def test_following_a_player_follows_what_they_show_and_what_comes(
    me: TestClient, stranger: TestClient, server: GameServer, mine: int, oswin: int
) -> None:
    me.patch(f"/characters/{oswin}", json={"apart": True})
    show_together(me)

    assert stranger.put(f"/me/followed/players/{PSEUDO.lower()}").status_code == 204

    assert stranger.get(f"/players/{PSEUDO}").json()["followed"] is True
    assert me.get(f"/players/{PSEUDO}").json()["followed"] is False
    assert followed(stranger, mine) == "player"
    # Celui qu'il garde à part ne se laisse pas deviner par le suivi.
    assert followed(stranger, oswin) is None
    later = me.post("/characters", json={"name": "Tobias", "server_id": server.id})
    assert followed(stranger, later.json()["id"]) == "player"
    assert stranger.get("/me/followed").json()["players"] == [
        {"pseudo": PSEUDO, "characters": 2}
    ]


def test_a_player_who_stops_showing_puts_the_follow_to_sleep(
    me: TestClient, stranger: TestClient, mine: int
) -> None:
    show_together(me)
    stranger.put(f"/me/followed/players/{PSEUDO}")

    show_together(me, on=False)
    assert followed(stranger, mine) is None
    assert stranger.get("/me/followed").json()["players"] == []
    assert stranger.get("/characters", params={"followed": True}).json()["total"] == 0

    show_together(me)
    assert followed(stranger, mine) == "player"

    assert stranger.delete(f"/me/followed/players/{PSEUDO}").status_code == 204
    assert followed(stranger, mine) is None


def test_no_following_myself_or_someone_hidden(
    me: TestClient, stranger: TestClient, mine: int
) -> None:
    show_together(me)
    assert me.put(f"/me/followed/players/{PSEUDO}").status_code == 422
    assert stranger.put("/me/followed/players/Personne").status_code == 404
    # Inconnu ou non : se désabonner répond pareil.
    assert stranger.delete("/me/followed/players/Personne").status_code == 204


def test_a_large_ceiling(
    monkeypatch: pytest.MonkeyPatch,
    stranger: TestClient,
    mine: int,
    oswin: int,
) -> None:
    monkeypatch.setattr(follows, "MAX_EACH", 1)
    assert follow(stranger, mine) == 204
    # Le refaire au plafond ne coince pas.
    assert follow(stranger, mine) == 204

    assert follow(stranger, oswin) == 422


def test_the_lists_filter_on_who_i_follow(
    me: TestClient,
    stranger: TestClient,
    client: TestClient,
    server: GameServer,
    mine: int,
    oswin: int,
    story: int,
) -> None:
    follow(stranger, oswin)

    directory = stranger.get("/characters", params={"followed": True}).json()
    assert [c["name"] for c in directory["items"]] == ["Oswin"]
    assert stranger.get("/stories", params={"followed": True}).json()["total"] == 0
    follow(stranger, mine)
    stories = stranger.get(
        "/stories", params={"followed": True, "server_id": server.id}
    ).json()
    assert [s["id"] for s in stories["items"]] == [story]

    with TestClient(client.app) as visitor:
        assert (
            visitor.get("/characters", params={"followed": True}).json()["total"] == 0
        )


def test_keeping_a_story(
    session: Session, me: TestClient, stranger: TestClient, story: int
) -> None:
    assert stranger.put(f"/me/kept/{story}").status_code == 204

    assert stranger.get(f"/stories/{story}").json()["kept"] is True
    assert me.get(f"/stories/{story}").json()["kept"] is False
    assert [s["id"] for s in stranger.get("/me/kept").json()["items"]] == [story]

    # Masquée, elle quitte la liste ; rétablie, elle y revient.
    session.get(Story, story).hidden_at = datetime.now(UTC)
    session.flush()
    assert stranger.get("/me/kept").json()["items"] == []
    session.get(Story, story).hidden_at = None
    session.flush()
    assert len(stranger.get("/me/kept").json()["items"]) == 1

    assert stranger.delete(f"/me/kept/{story}").status_code == 204
    assert stranger.get("/me/kept").json()["items"] == []


def test_only_published_stories_are_kept(
    me: TestClient, stranger: TestClient, mine: int
) -> None:
    draft = me.post("/stories", json={"character_id": mine, "title": "Plus tard"})
    assert stranger.put(f"/me/kept/{draft.json()['id']}").status_code == 404
    assert me.put(f"/me/kept/{draft.json()['id']}").status_code == 404
    trace = me.post("/traces", json={"character_id": mine, "body": "Croisé Nérée."})
    assert stranger.put(f"/me/kept/{trace.json()['id']}").status_code == 404


def test_marks_and_the_home_feed(
    me: TestClient, stranger: TestClient, mine: int, oswin: int, story: int
) -> None:
    assert stranger.get("/me/feed").json() == {"characters": [], "stories": []}
    follow(stranger, mine)
    stranger.put(f"/me/kept/{story}")

    assert stranger.get("/me/marks").json() == {
        "characters": [mine],
        "stories": [story],
    }
    feed = stranger.get("/me/feed").json()
    assert [c["id"] for c in feed["characters"]] == [mine]
    assert [s["id"] for s in feed["stories"]] == [story]


def test_my_export_holds_them_without_anyone_elses_account(
    me: TestClient, stranger: TestClient, mine: int, story: int
) -> None:
    show_together(me)
    follow(stranger, mine)
    stranger.put(f"/me/followed/players/{PSEUDO}")
    stranger.put(f"/me/kept/{story}")

    data = stranger.get("/me/export").json()
    assert data["followed_characters"][0]["name"] == "Maëlis"
    assert data["followed_players"][0]["pseudo"] == PSEUDO
    assert "player_id" not in data["followed_players"][0]
    assert data["kept_stories"][0]["title"] == "La nuit"


def test_an_ignored_character_is_never_followed(
    me: TestClient, stranger: TestClient, mine: int, oswin: int
) -> None:
    """Suivre son joueur n'en ramène pas un qu'on a écarté : sa fiche ne dit plus « Suivi avec … »
    sous le bandeau qui le dit ignoré, et il quitte les marques et l'accueil."""
    show_together(me)
    stranger.put(f"/me/followed/players/{PSEUDO}")
    stranger.put(f"/me/ignored/{mine}")

    sheet = stranger.get(f"/characters/{mine}").json()
    assert sheet["ignored"] is True
    assert sheet["followed"] is None
    assert stranger.get("/me/marks").json()["characters"] == [oswin]
    assert [c["id"] for c in stranger.get("/me/feed").json()["characters"]] == [oswin]

    # Ne plus l'ignorer : le suivi par son joueur reprend.
    stranger.delete(f"/me/ignored/{mine}")
    assert followed(stranger, mine) == "player"
