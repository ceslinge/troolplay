"""Les traces (#198) : un mot rapide après une scène, signé d'un personnage."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.characters.models import Character
from backend.servers.models import GameServer
from backend.stories.models import TRACE_MAX, Story
from backend.stories.traces import TRACE_LIMIT


@pytest.fixture
def nerée(stranger: TestClient, server: GameServer) -> int:
    """Nérée, la fiche d'un autre membre."""
    response = stranger.post(
        "/characters", json={"name": "Nérée", "server_id": server.id}
    )
    return response.json()["id"]


def note(client: TestClient, character: int, body: str) -> dict:
    response = client.post("/traces", json={"character_id": character, "body": body})
    assert response.status_code == 201, response.text
    return response.json()


def ids(client: TestClient, **params) -> list[int]:
    return [t["id"] for t in client.get("/traces", params=params).json()["items"]]


def test_a_trace_is_published_at_once_with_its_mentions(
    me: TestClient, mine: int, nerée: int
) -> None:
    trace = note(me, mine, f"  Croisé @[Nérée]({nerée}) à la bibliothèque.  ")

    assert trace["body"] == f"Croisé @[Nérée]({nerée}) à la bibliothèque."
    assert trace["published_at"] is not None
    assert [c["name"] for c in trace["mentions"]] == ["Nérée"]
    assert trace["is_mine"] is True


@pytest.mark.parametrize("body", ["", "   ", "x" * (TRACE_MAX + 1)])
def test_a_trace_is_short_and_never_empty(me: TestClient, mine: int, body: str) -> None:
    response = me.post("/traces", json={"character_id": mine, "body": body})

    assert response.status_code == 422


def test_a_trace_is_signed_by_my_own_character(me: TestClient, nerée: int) -> None:
    response = me.post("/traces", json={"character_id": nerée, "body": "Volée."})

    assert response.status_code in (403, 422)


def test_a_sheet_shows_the_traces_it_signs_and_those_citing_it(
    me: TestClient, stranger: TestClient, mine: int, nerée: int
) -> None:
    signed = note(me, mine, "Une nuit sans sommeil.")
    citing = note(stranger, nerée, f"@[Maëlis]({mine}) m'a menti.")
    note(stranger, nerée, "Seule, ce soir.")

    assert ids(stranger, character_id=mine) == [citing["id"], signed["id"]]


def test_a_removed_link_takes_the_trace_off_the_cited_sheet(
    me: TestClient, stranger: TestClient, mine: int, nerée: int
) -> None:
    citing = note(stranger, nerée, f"@[Maëlis]({mine}) m'a menti.")

    me.delete(f"/stories/{citing['id']}/mentions/{mine}")

    assert ids(stranger, character_id=mine) == []
    assert ids(stranger, character_id=nerée) == [citing["id"]]


def test_traces_stay_out_of_story_lists(
    me: TestClient, stranger: TestClient, mine: int, server: GameServer
) -> None:
    note(me, mine, "Une trace.")

    assert stranger.get(f"/stories?server_id={server.id}").json()["total"] == 0
    assert stranger.get(f"/stories?character_id={mine}").json()["total"] == 0
    assert me.get("/me/stories").json()["items"] == []


def test_ignored_characters_are_left_out_except_on_their_own_sheet(
    me: TestClient, stranger: TestClient, mine: int, nerée: int, server: GameServer
) -> None:
    trace = note(me, mine, f"Croisé @[Nérée]({nerée}).")
    stranger.put(f"/me/ignored/characters/{mine}")

    assert ids(stranger, server_id=server.id) == []
    assert ids(stranger, character_id=nerée) == []
    assert ids(stranger, character_id=mine) == [trace["id"]]


def test_hidden_traces_and_hidden_signers_are_left_out(
    session: Session, me: TestClient, stranger: TestClient, mine: int
) -> None:
    trace = note(me, mine, "Une trace.")
    session.get(Story, trace["id"]).hidden_at = datetime.now(UTC)
    session.flush()
    assert trace["id"] not in ids(stranger, limit=100)

    session.get(Story, trace["id"]).hidden_at = None
    session.get(Character, mine).hidden_at = datetime.now(UTC)
    session.flush()
    assert trace["id"] not in ids(stranger, limit=100)


def test_the_author_corrects_or_deletes_a_trace(
    me: TestClient, stranger: TestClient, mine: int, nerée: int
) -> None:
    trace = note(me, mine, "Croisé personne.")

    fixed = me.patch(
        f"/traces/{trace['id']}", json={"body": f"Croisé @[Nérée]({nerée})."}
    )
    assert fixed.status_code == 200
    assert [c["name"] for c in fixed.json()["mentions"]] == ["Nérée"]

    assert (
        stranger.patch(f"/traces/{trace['id']}", json={"body": "Non."}).status_code
        == 403
    )
    assert me.delete(f"/stories/{trace['id']}").status_code == 204
    assert ids(stranger, character_id=mine) == []


def test_a_trace_is_not_edited_as_a_story(me: TestClient, mine: int) -> None:
    trace = note(me, mine, "Une trace.")

    assert (
        me.patch(f"/stories/{trace['id']}", json={"title": "Titre"}).status_code == 404
    )
    assert me.post(f"/stories/{trace['id']}/unpublish").status_code == 404


def test_a_trace_is_reported_and_named_by_its_first_words(
    me: TestClient, stranger: TestClient, moderator: TestClient, mine: int
) -> None:
    trace = note(
        me, mine, "Je sais où tu habites, et tu le regretteras bientôt, crois-moi."
    )

    response = stranger.post(
        "/reports",
        json={"target": "story", "target_id": trace["id"], "reason": "illegal"},
    )
    assert response.status_code == 202
    assert (
        me.post(
            "/reports",
            json={"target": "story", "target_id": trace["id"], "reason": "spam"},
        ).json()["detail"][0]["msg"]
        == "Tu ne peux pas signaler ta trace"
    )

    case = moderator.get("/moderation/cases").json()["items"][0]
    assert case["label"].startswith("Je sais où tu habites")


def test_traces_are_for_members(client: TestClient, mine: int) -> None:
    with TestClient(client.app) as visitor:
        assert visitor.get("/traces").status_code == 401


def test_noting_a_lot_is_fine_flooding_is_not(me: TestClient, mine: int) -> None:
    for n in range(TRACE_LIMIT):
        note(me, mine, f"Trace {n}.")

    response = me.post("/traces", json={"character_id": mine, "body": "Une de trop."})

    assert response.status_code == 429
