"""Un pseudo de joueur déplacé (#201) : on le signale, l'équipe le retire, on peut contester."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from support import journal

from backend.accounts.models import User
from backend.servers.models import GameServer

WHY = {"reason": "Un pseudo insultant, contraire à la charte."}
CONTEST = {"body": "Ce pseudo vient de mon personnage, il n'insulte personne."}


def together(client: TestClient, pseudo: str) -> None:
    assert (
        client.patch(
            "/me/player", json={"show_together": True, "pseudo": pseudo}
        ).status_code
        == 200
    )


def report(client: TestClient, pseudo: str):
    return client.post(
        "/reports",
        json={"target": "player", "target_pseudo": pseudo, "reason": "disrespect"},
    )


def test_a_pseudo_is_reported_by_name_and_reaches_the_team(
    me: TestClient, stranger: TestClient, moderator: TestClient, mine: int
) -> None:
    together(me, "Joueur-de-test")

    assert report(stranger, "jöueur-de-test").status_code == 202

    case = moderator.get("/moderation/cases").json()["items"][0]
    assert (case["target"], case["label"]) == ("player", "Joueur-de-test")
    detail = moderator.get(f"/moderation/cases/player/{case['target_id']}").json()
    assert detail["owner"]["pseudo"] == "Joueur-de-test"


def test_only_a_shown_pseudo_of_someone_else_can_be_reported(
    me: TestClient, stranger: TestClient, mine: int
) -> None:
    assert report(stranger, "Personne").status_code == 404
    together(me, "Joueur-de-test")
    assert report(me, "Joueur-de-test").status_code == 422
    assert (
        stranger.post(
            "/reports", json={"target": "player", "reason": "disrespect"}
        ).status_code
        == 422
    )


def test_the_team_takes_a_pseudo_back_and_says_why(
    session: Session,
    me: TestClient,
    stranger: TestClient,
    moderator: TestClient,
    owner: User,
    mine: int,
    outbox: list,
) -> None:
    together(me, "Joueur-de-test")

    cleared = moderator.post(f"/moderation/accounts/{owner.id}/pseudo/clear", json=WHY)

    assert cleared.status_code == 200
    assert cleared.json()["pseudo"] is None
    assert stranger.get("/players/Joueur-de-test").status_code == 404
    assert stranger.get(f"/characters/{mine}").json()["player"] is None
    assert me.get("/me").json()["show_together"] is False
    entry = journal(session)[-1]
    assert (entry.action, entry.detail) == ("clear_pseudo", "Joueur-de-test")
    mail = next(m for m in outbox if m["to"] == owner.email)
    assert "Joueur-de-test" in mail["subject"] and "contester" in mail["body"]
    decision = me.get("/me/decisions").json()["items"][0]
    assert (decision["action"], decision["target_name"]) == (
        "clear_pseudo",
        "Joueur-de-test",
    )


def test_a_lifted_contest_gives_the_pseudo_back_if_still_free(
    me: TestClient, stranger: TestClient, moderator: TestClient, owner: User, mine: int
) -> None:
    together(me, "Joueur-de-test")
    moderator.post(f"/moderation/accounts/{owner.id}/pseudo/clear", json=WHY)
    decision = me.get("/me/decisions").json()["items"][0]
    me.post(f"/me/decisions/{decision['id']}/contest", json=CONTEST)
    contest = moderator.get("/moderation/contests").json()["items"][0]

    moderator.post(
        f"/moderation/contests/{contest['id']}/answer",
        json={"answer": "Relu : rien à redire.", "outcome": "lifted"},
    )

    assert stranger.get("/players/Joueur-de-test").status_code == 200


def test_a_lifted_contest_never_steals_a_pseudo_taken_since(
    me: TestClient,
    stranger: TestClient,
    moderator: TestClient,
    owner: User,
    mine: int,
    server: GameServer,
) -> None:
    together(me, "Joueur-de-test")
    moderator.post(f"/moderation/accounts/{owner.id}/pseudo/clear", json=WHY)
    together(stranger, "Joueur-de-test")
    decision = me.get("/me/decisions").json()["items"][0]
    me.post(f"/me/decisions/{decision['id']}/contest", json=CONTEST)
    contest = moderator.get("/moderation/contests").json()["items"][0]

    moderator.post(
        f"/moderation/contests/{contest['id']}/answer",
        json={"answer": "Relu : rien à redire.", "outcome": "lifted"},
    )

    assert me.get("/me").json()["pseudo"] is None


def test_deciding_a_pseudo_case_closes_it(
    me: TestClient, stranger: TestClient, moderator: TestClient, owner: User, mine: int
) -> None:
    together(me, "Joueur-de-test")
    report(stranger, "Joueur-de-test")

    decided = moderator.post(
        f"/moderation/cases/player/{owner.id}/decide",
        json={"decision": "no_action", **WHY},
    )

    assert decided.status_code == 200
    assert decided.json()["open_reports"] == 0


def test_members_cannot_take_a_pseudo_back(
    me: TestClient, stranger: TestClient, owner: User, mine: int
) -> None:
    together(me, "Joueur-de-test")

    assert (
        stranger.post(
            f"/moderation/accounts/{owner.id}/pseudo/clear", json=WHY
        ).status_code
        == 403
    )
