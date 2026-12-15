"""Citer un personnage dans une histoire (#130) : @[Nom](numéro) dans le texte."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.characters.models import Character
from backend.servers.models import GameServer
from backend.stories.mentions import MAX_MENTIONS, mentioned_ids


@pytest.fixture
def cited(stranger: TestClient, server: GameServer) -> int:
    """Nérée, la fiche d'un autre membre."""
    response = stranger.post(
        "/characters", json={"name": "Nérée", "server_id": server.id}
    )
    assert response.status_code == 201
    return response.json()["id"]


def write(
    client: TestClient, character: int, body: str, *, publish: bool = True
) -> dict:
    story = client.post(
        "/stories",
        json={"character_id": character, "title": "La bibliothèque", "body": body},
    ).json()
    if publish:
        assert client.post(f"/stories/{story['id']}/publish").status_code == 200
    return client.get(f"/stories/{story['id']}").json()


def names(story: dict) -> list[str]:
    return [c["name"] for c in story["mentions"]]


def test_a_mention_links_to_the_sheet_and_follows_a_new_name(
    me: TestClient, stranger: TestClient, mine: int, cited: int
) -> None:
    story = write(me, mine, f"Croisé @[Nérée]({cited}) à la bibliothèque.")
    assert names(story) == ["Nérée"]

    stranger.patch(f"/characters/{cited}", json={"name": "Nérée la Grise"})

    assert names(me.get(f"/stories/{story['id']}").json()) == ["Nérée la Grise"]


def test_a_hidden_or_deleted_sheet_falls_back_to_plain_text(
    session: Session, me: TestClient, stranger: TestClient, mine: int, cited: int
) -> None:
    story = write(me, mine, f"Croisé @[Nérée]({cited}).")

    session.get(Character, cited).hidden_at = datetime.now(UTC)
    session.flush()
    assert names(me.get(f"/stories/{story['id']}").json()) == []

    session.get(Character, cited).hidden_at = None
    session.flush()
    assert stranger.delete(f"/characters/{cited}").status_code == 204
    after = me.get(f"/stories/{story['id']}").json()
    assert names(after) == []
    # Le texte garde le nom écrit : rien ne se perd à la lecture.
    assert "@[Nérée]" in after["body"]


def test_an_ignored_character_stays_plain_text_for_who_ignores_it(
    me: TestClient, stranger: TestClient, mine: int, cited: int, server: GameServer
) -> None:
    other = stranger.post(
        "/characters", json={"name": "Ysolde", "server_id": server.id}
    )
    story = write(me, mine, f"@[Nérée]({cited}) et @[Ysolde]({other.json()['id']}).")
    me.put(f"/me/ignored/{cited}")

    assert names(me.get(f"/stories/{story['id']}").json()) == ["Ysolde"]
    assert sorted(names(stranger.get(f"/stories/{story['id']}").json())) == [
        "Nérée",
        "Ysolde",
    ]


def test_an_unknown_number_is_left_to_the_text(me: TestClient, mine: int) -> None:
    story = write(me, mine, "Croisé @[Personne](999999999) ce soir.")

    assert names(story) == []


def test_mentions_follow_the_text_when_it_changes(
    me: TestClient, mine: int, cited: int
) -> None:
    story = write(me, mine, f"Croisé @[Nérée]({cited}).")

    me.patch(f"/stories/{story['id']}", json={"body": "Croisé personne, finalement."})

    assert names(me.get(f"/stories/{story['id']}").json()) == []


def test_a_mention_never_reveals_who_owns_the_character(
    me: TestClient, mine: int, cited: int
) -> None:
    response = me.get(f"/stories/{write(me, mine, f'@[Nérée]({cited})')['id']}")

    assert "user_id" not in response.text
    assert "voisin.test@example.com" not in response.text


def test_an_excerpt_shows_names_not_markup(
    me: TestClient, stranger: TestClient, mine: int, cited: int, server: GameServer
) -> None:
    write(me, mine, f"Croisé @[Nérée]({cited}) à la bibliothèque.")

    listed = stranger.get(f"/stories?server_id={server.id}").json()["items"][0]

    assert listed["excerpt"] == "Croisé Nérée à la bibliothèque."


def test_a_sheet_lists_the_published_stories_that_cite_it(
    me: TestClient, stranger: TestClient, mine: int, cited: int
) -> None:
    published = write(me, mine, f"Croisé @[Nérée]({cited}).")
    write(me, mine, f"Brouillon avec @[Nérée]({cited}).", publish=False)
    write(me, mine, "Sans personne.")

    listed = stranger.get(f"/stories?mentioning={cited}").json()

    assert [s["id"] for s in listed["items"]] == [published["id"]]
    assert (
        stranger.get(f"/stories?mentioning={cited}&character_id={mine}").status_code
        == 422
    )


def test_stories_signed_by_an_ignored_character_are_not_listed_as_citing(
    me: TestClient, stranger: TestClient, mine: int, cited: int
) -> None:
    write(me, mine, f"Croisé @[Nérée]({cited}).")
    stranger.put(f"/me/ignored/{mine}")

    assert stranger.get(f"/stories?mentioning={cited}").json()["items"] == []


def test_mentions_are_counted_once_and_capped() -> None:
    body = " ".join(f"@[N{i}]({i})" for i in range(MAX_MENTIONS + 10)) + " @[N0](0)"

    ids = mentioned_ids(body)

    assert ids == list(range(MAX_MENTIONS))
