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
    me.put(f"/me/ignored/characters/{cited}")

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
    stranger.put(f"/me/ignored/characters/{mine}")

    assert stranger.get(f"/stories?mentioning={cited}").json()["items"] == []


def test_mentions_are_counted_once_and_capped() -> None:
    body = " ".join(f"@[N{i}]({i})" for i in range(MAX_MENTIONS + 10)) + " @[N0](0)"

    ids = mentioned_ids(body)

    assert ids == list(range(MAX_MENTIONS))


# Retirer le lien vers son personnage, et le rétablir


@pytest.fixture
def two_cited(
    me: TestClient, stranger: TestClient, mine: int, cited: int, server: GameServer
) -> tuple[dict, int]:
    """Une histoire qui cite Nérée et Ysolde, deux fiches du même autre membre."""
    other = stranger.post(
        "/characters", json={"name": "Ysolde", "server_id": server.id}
    )
    ysolde = other.json()["id"]
    return write(
        me, mine, f"@[Nérée]({cited}) et @[Ysolde]({ysolde}) se taisaient."
    ), ysolde


def test_the_owner_removes_the_link_for_everyone_and_only_for_that_character(
    me: TestClient, stranger: TestClient, cited: int, two_cited: tuple[dict, int]
) -> None:
    story, ysolde = two_cited

    assert (
        stranger.delete(f"/stories/{story['id']}/mentions/{cited}").status_code == 204
    )

    for reader in (me, stranger):
        assert names(reader.get(f"/stories/{story['id']}").json()) == ["Ysolde"]
    assert me.get(f"/stories?mentioning={cited}").json()["items"] == []
    assert [
        s["id"] for s in me.get(f"/stories?mentioning={ysolde}").json()["items"]
    ] == [story["id"]]


def test_the_owner_still_finds_it_to_restore_the_link(
    stranger: TestClient, cited: int, two_cited: tuple[dict, int]
) -> None:
    story, _ = two_cited
    stranger.delete(f"/stories/{story['id']}/mentions/{cited}")

    listed = stranger.get(f"/stories?mentioning={cited}").json()["items"]
    assert [(s["id"], s["link_removed"]) for s in listed] == [(story["id"], True)]

    assert stranger.put(f"/stories/{story['id']}/mentions/{cited}").status_code == 204
    assert "Nérée" in names(stranger.get(f"/stories/{story['id']}").json())
    listed = stranger.get(f"/stories?mentioning={cited}").json()["items"]
    assert [s["link_removed"] for s in listed] == [False]


def test_rewriting_the_text_does_not_bring_a_removed_link_back(
    me: TestClient, stranger: TestClient, cited: int, two_cited: tuple[dict, int]
) -> None:
    story, ysolde = two_cited
    stranger.delete(f"/stories/{story['id']}/mentions/{cited}")

    me.patch(f"/stories/{story['id']}", json={"body": f"@[Ysolde]({ysolde}) seule."})
    me.patch(
        f"/stories/{story['id']}",
        json={"body": f"@[Nérée]({cited}) revient, @[Ysolde]({ysolde}) aussi."},
    )

    assert names(me.get(f"/stories/{story['id']}").json()) == ["Ysolde"]


def test_only_the_owner_can_remove_or_restore_a_link(
    me: TestClient, cited: int, two_cited: tuple[dict, int]
) -> None:
    story, _ = two_cited

    assert me.delete(f"/stories/{story['id']}/mentions/{cited}").status_code == 404
    assert me.put(f"/stories/{story['id']}/mentions/{cited}").status_code == 404


def test_a_draft_citing_me_stays_unknown(
    me: TestClient, stranger: TestClient, mine: int, cited: int
) -> None:
    draft = write(me, mine, f"@[Nérée]({cited})", publish=False)

    assert (
        stranger.delete(f"/stories/{draft['id']}/mentions/{cited}").status_code == 404
    )


def test_a_character_from_another_server_stays_plain_text(
    session: Session, me: TestClient, stranger: TestClient, mine: int
) -> None:
    """On ne croise en jeu que ceux de son serveur : un texte forgé n'y change rien."""
    elsewhere = GameServer(game="dofus", name="Autre serveur de test")
    session.add(elsewhere)
    session.flush()
    far = stranger.post(
        "/characters", json={"name": "Lointaine", "server_id": elsewhere.id}
    )

    story = write(me, mine, f"Croisé @[Lointaine]({far.json()['id']}).")

    assert names(story) == []


# Contre le harcèlement : une trace aussi, et tous les liens d'un personnage d'un coup


def trace(client: TestClient, character: int, body: str) -> dict:
    response = client.post("/traces", json={"character_id": character, "body": body})
    assert response.status_code == 201
    return response.json()


def traces_on(client: TestClient, character: int) -> list[dict]:
    return client.get("/traces", params={"character_id": character}).json()["items"]


def test_a_trace_citing_me_can_lose_its_link_and_get_it_back(
    me: TestClient, stranger: TestClient, mine: int, cited: int
) -> None:
    """Une trace qui cite Nérée s'affiche sur sa fiche : sa propriétaire peut l'en retirer."""
    noted = trace(me, mine, f"Croisé @[Nérée]({cited}) au port.")

    assert (
        stranger.delete(f"/stories/{noted['id']}/mentions/{cited}").status_code == 204
    )

    assert traces_on(me, cited) == []
    mine_view = traces_on(stranger, cited)
    assert [(t["id"], t["link_removed"]) for t in mine_view] == [(noted["id"], True)]

    stranger.put(f"/stories/{noted['id']}/mentions/{cited}")
    assert [t["id"] for t in traces_on(me, cited)] == [noted["id"]]


def test_taking_back_every_link_from_one_character_now_and_later(
    me: TestClient, stranger: TestClient, mine: int, cited: int, server: GameServer
) -> None:
    story = write(me, mine, f"@[Nérée]({cited}) encore.")
    before = trace(me, mine, f"@[Nérée]({cited}) toujours.")
    other = me.post("/characters", json={"name": "Ysolde", "server_id": server.id})
    ysolde = other.json()["id"]
    elsewhere = trace(me, ysolde, f"@[Nérée]({cited}), vue de loin.")

    blocked = stranger.put(f"/characters/{cited}/mention-blocks/{mine}")
    assert blocked.status_code == 204
    after = trace(me, mine, f"@[Nérée]({cited}), une fois de plus.")

    # Plus aucun lien depuis Maëlis, maintenant comme plus tard ; Ysolde garde le sien.
    assert names(me.get(f"/stories/{story['id']}").json()) == []
    for t in (before, after):
        assert names(me.get(f"/stories/{t['id']}").json()) == []
    assert names(me.get(f"/stories/{elsewhere['id']}").json()) == ["Nérée"]
    assert [t["id"] for t in traces_on(me, cited)] == [elsewhere["id"]]
    # Sa propriétaire, elle, les voit, marqués, pour pouvoir tout rétablir.
    flagged = {t["id"]: t["author_blocked"] for t in traces_on(stranger, cited)}
    assert flagged == {after["id"]: True, elsewhere["id"]: False, before["id"]: True}
    cited_in = stranger.get(f"/stories?mentioning={cited}").json()["items"]
    assert [(s["id"], s["author_blocked"]) for s in cited_in] == [(story["id"], True)]

    assert (
        stranger.delete(f"/characters/{cited}/mention-blocks/{mine}").status_code == 204
    )
    assert names(me.get(f"/stories/{after['id']}").json()) == ["Nérée"]
    assert len(traces_on(me, cited)) == 3


def test_only_the_owner_takes_back_links_and_never_from_oneself(
    me: TestClient, stranger: TestClient, mine: int, cited: int
) -> None:
    assert me.put(f"/characters/{cited}/mention-blocks/{mine}").status_code == 404
    assert (
        stranger.put(f"/characters/{cited}/mention-blocks/{cited}").status_code == 404
    )
    assert (
        stranger.put(f"/characters/{cited}/mention-blocks/999999999").status_code == 404
    )
