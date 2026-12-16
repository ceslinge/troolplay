"""Le titre d'un personnage (#216) : « Maëlis, la Lame d'Astrub »."""

import re

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.moderation.models import Report
from backend.servers.models import GameServer

TITLE = "la Lame d'Astrub"


def titled(me: TestClient, mine: int, title: str | None = TITLE) -> dict:
    response = me.patch(f"/characters/{mine}", json={"title": title})
    assert response.status_code == 200, response.text
    return response.json()


def test_a_title_is_given_changed_and_cleared(me: TestClient, mine: int) -> None:
    assert titled(me, mine)["title"] == TITLE
    assert titled(me, mine, "l'Ombre de Bonta")["title"] == "l'Ombre de Bonta"
    assert titled(me, mine, None)["title"] is None


def test_a_title_can_be_set_at_creation_and_stays_short(
    me: TestClient, server: GameServer
) -> None:
    created = me.post(
        "/characters", json={"name": "Ysolde", "server_id": server.id, "title": TITLE}
    )
    assert created.json()["title"] == TITLE

    too_long = me.post(
        "/characters",
        json={"name": "Ysolde", "server_id": server.id, "title": "x" * 61},
    )
    assert too_long.status_code == 422


def test_lists_show_the_title(
    me: TestClient, stranger: TestClient, mine: int, server: GameServer
) -> None:
    titled(me, mine)

    listed = stranger.get("/characters", params={"server_id": server.id}).json()[
        "items"
    ]

    assert [(c["name"], c["title"]) for c in listed] == [("Maëlis", TITLE)]


def test_searching_finds_the_title_without_accents_or_case(
    me: TestClient, stranger: TestClient, mine: int, server: GameServer
) -> None:
    titled(me, mine, "la Lame d'Âstrub")

    for q in ("lame", "ASTRUB"):
        found = stranger.get("/characters", params={"server_id": server.id, "q": q})
        assert [c["id"] for c in found.json()["items"]] == [mine]


def test_a_shared_link_shows_the_name_and_the_title(
    me: TestClient, client: TestClient, mine: int
) -> None:
    titled(me, mine)

    html = client.get(f"/preview/personnages/{mine}").text
    found = re.search(r'property="og:title" content="([^"]*)"', html)

    assert found and found.group(1) == "Maëlis, la Lame d&#x27;Astrub"


def test_a_reported_sheet_keeps_its_title(
    session: Session, me: TestClient, stranger: TestClient, mine: int
) -> None:
    """Un titre peut déborder : il fait partie de ce que la modération regarde."""
    titled(me, mine)

    stranger.post(
        "/reports", json={"target": "character", "target_id": mine, "reason": "spam"}
    )

    report = session.scalars(select(Report).order_by(Report.id.desc())).first()
    assert report.snapshot["title"] == TITLE


def test_the_export_keeps_the_title(me: TestClient, mine: int) -> None:
    titled(me, mine)

    exported = me.get("/me/export").json()

    assert exported["characters"][0]["title"] == TITLE
