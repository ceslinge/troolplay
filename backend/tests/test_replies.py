"""Répondre à une histoire par une histoire (#107) : sur un seul niveau, et l'auteur de
l'histoire d'origine peut fermer les réponses ou en détacher une, sans rien effacer."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.characters.models import Character
from backend.servers.models import GameServer
from backend.stories.models import Story

BODY = "Je l'ai croisée ce soir-là, à la taverne. Elle n'a rien dit, moi non plus."


@pytest.fixture
def theirs(stranger: TestClient, server: GameServer) -> int:
    """Un personnage de l'autre membre."""
    return stranger.post(
        "/characters", json={"name": "Gorrik", "server_id": server.id}
    ).json()["id"]


def write(client: TestClient, character: int, origin: int | None, **fields) -> dict:
    return client.post(
        "/stories",
        json={
            "character_id": character,
            "title": "Ma version",
            "body": BODY,
            "reply_to_id": origin,
            **fields,
        },
    ).json()


def reply(client: TestClient, character: int, origin: int) -> int:
    created = write(client, character, origin)
    assert client.post(f"/stories/{created['id']}/publish").status_code == 200
    return created["id"]


def replies(client: TestClient, story: int) -> list[int]:
    return [r["id"] for r in client.get(f"/stories/{story}").json()["replies"]]


def test_a_reply_and_its_story_point_to_each_other(
    me: TestClient, stranger: TestClient, story: int, theirs: int
) -> None:
    answer = reply(stranger, theirs, story)

    origin = me.get(f"/stories/{story}").json()
    assert origin["open_to_replies"] is True
    assert [r["id"] for r in origin["replies"]] == [answer]
    assert origin["detached_replies"] == []
    shown = me.get(f"/stories/{answer}").json()["reply_to"]
    assert shown["id"] == story
    assert shown["title"] == "La nuit"
    assert shown["character"]["name"] == "Maëlis"

    cards = {s["id"]: s for s in me.get("/stories").json()["items"]}
    assert cards[story]["replies"] == 1
    assert cards[answer]["reply_to"]["id"] == story
    assert cards[answer]["replies"] == 0


def test_a_draft_reply_is_not_shown(
    me: TestClient, stranger: TestClient, story: int, theirs: int
) -> None:
    write(stranger, theirs, story)
    assert replies(me, story) == []
    assert me.get("/stories").json()["items"][0]["replies"] == 0


def test_one_level_only(
    me: TestClient, stranger: TestClient, story: int, theirs: int, mine: int
) -> None:
    answer = reply(stranger, theirs, story)

    refused = write(me, mine, answer)
    assert refused["detail"][0]["loc"][-1] == "reply_to_id"
    # Une histoire qui a des réponses ne répond pas à son tour.
    elsewhere = stranger.post(
        "/stories", json={"character_id": theirs, "title": "Ailleurs", "body": BODY}
    ).json()["id"]
    stranger.post(f"/stories/{elsewhere}/publish")
    turned = me.patch(f"/stories/{story}", json={"reply_to_id": elsewhere})
    assert turned.status_code == 422


def test_only_a_published_story_i_can_read(
    session: Session,
    me: TestClient,
    stranger: TestClient,
    story: int,
    theirs: int,
    mine: int,
) -> None:
    draft = me.post("/stories", json={"character_id": mine, "title": "Plus tard"})
    assert "id" not in write(stranger, theirs, draft.json()["id"])
    trace = me.post("/traces", json={"character_id": mine, "body": "Croisé Gorrik."})
    assert "id" not in write(stranger, theirs, trace.json()["id"])
    assert "id" not in write(stranger, theirs, 999_999)
    # Elle ne se répond pas à elle-même.
    assert me.patch(f"/stories/{story}", json={"reply_to_id": story}).status_code == 422

    session.get(Story, story).hidden_at = datetime.now(UTC)
    session.flush()
    assert "id" not in write(stranger, theirs, story)


def test_closing_stops_new_replies_only(
    me: TestClient, stranger: TestClient, story: int, theirs: int
) -> None:
    before = reply(stranger, theirs, story)
    pending = write(stranger, theirs, story)["id"]

    assert (
        me.patch(f"/stories/{story}", json={"open_to_replies": False}).json()[
            "open_to_replies"
        ]
        is False
    )
    assert replies(me, story) == [before]
    assert "id" not in write(stranger, theirs, story)
    # Un brouillon déjà lié est une nouvelle réponse : il attend qu'on rouvre.
    assert stranger.post(f"/stories/{pending}/publish").status_code == 422
    # Renvoyer le même lien ne coince pas.
    resent = stranger.patch(f"/stories/{before}", json={"reply_to_id": story})
    assert resent.status_code == 200

    me.patch(f"/stories/{story}", json={"open_to_replies": True})
    assert stranger.post(f"/stories/{pending}/publish").status_code == 200
    assert (
        me.patch(f"/stories/{story}", json={"open_to_replies": None}).status_code == 422
    )


def test_detaching_is_reversible_and_survives_a_new_link(
    me: TestClient, stranger: TestClient, story: int, theirs: int
) -> None:
    answer = reply(stranger, theirs, story)

    assert me.put(f"/stories/{story}/replies/{answer}/detached").status_code == 204
    assert me.put(f"/stories/{story}/replies/{answer}/detached").status_code == 204
    origin = me.get(f"/stories/{story}").json()
    assert origin["replies"] == []
    assert [r["id"] for r in origin["detached_replies"]] == [answer]
    # L'autre n'en voit rien, sinon que son étiquette s'efface ; son histoire reste en ligne.
    assert stranger.get(f"/stories/{story}").json()["detached_replies"] == []
    assert stranger.get(f"/stories/{answer}").json()["reply_to"] is None
    assert me.get("/stories").json()["items"][1]["replies"] == 0

    # Retirer son lien puis le remettre ne contourne pas le détachement.
    stranger.patch(f"/stories/{answer}", json={"reply_to_id": None})
    stranger.patch(f"/stories/{answer}", json={"reply_to_id": story})
    assert replies(me, story) == []

    # Même réponses fermées, l'auteur la rattache.
    me.patch(f"/stories/{story}", json={"open_to_replies": False})
    assert me.delete(f"/stories/{story}/replies/{answer}/detached").status_code == 204
    assert replies(me, story) == [answer]
    assert stranger.get(f"/stories/{answer}").json()["reply_to"]["id"] == story


def test_only_the_author_detaches(
    me: TestClient,
    stranger: TestClient,
    moderator: TestClient,
    story: int,
    theirs: int,
    mine: int,
) -> None:
    answer = reply(stranger, theirs, story)
    for other in (stranger, moderator):
        assert other.put(f"/stories/{story}/replies/{answer}/detached").status_code in (
            403,
            404,
        )
    # Pas une réponse à cette histoire.
    alone = reply(me, mine, None)
    assert me.put(f"/stories/{story}/replies/{alone}/detached").status_code == 404


def test_ignored_hidden_or_gone(
    session: Session,
    me: TestClient,
    stranger: TestClient,
    story: int,
    theirs: int,
) -> None:
    answer = reply(stranger, theirs, story)

    me.put(f"/me/ignored/characters/{theirs}")
    assert replies(me, story) == []
    me.delete(f"/me/ignored/characters/{theirs}")

    session.get(Character, theirs).hidden_at = datetime.now(UTC)
    session.flush()
    assert replies(me, story) == []
    assert me.get("/stories").json()["items"][0]["replies"] == 0
    session.get(Character, theirs).hidden_at = None
    session.flush()

    # L'histoire d'origine supprimée : la réponse reste, sans le lien.
    assert me.delete(f"/stories/{story}").status_code == 204
    assert stranger.get(f"/stories/{answer}").json()["reply_to"] is None


def test_replying_with_another_character_of_mine_is_fine(
    me: TestClient, server: GameServer, story: int
) -> None:
    other = me.post("/characters", json={"name": "Oswin", "server_id": server.id})
    answer = reply(me, other.json()["id"], story)
    assert replies(me, story) == [answer]


def test_my_export_holds_what_i_detached(
    me: TestClient, stranger: TestClient, story: int, theirs: int
) -> None:
    answer = reply(stranger, theirs, story)
    me.put(f"/stories/{story}/replies/{answer}/detached")

    detached = me.get("/me/export").json()["detached_replies"]
    assert detached == [
        {
            "origin_id": story,
            "reply_id": answer,
            "created_at": detached[0]["created_at"],
            "title": "Ma version",
        }
    ]
    assert stranger.get("/me/export").json()["detached_replies"] == []
