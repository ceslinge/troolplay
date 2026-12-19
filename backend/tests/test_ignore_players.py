"""Ignorer un joueur (#241) : tous les personnages qu'il montre ensemble, et ceux à venir,
jamais ceux qu'il garde à part. Comme un suivi de joueur, privé, et endormi s'il cesse de
se montrer."""

from fastapi.testclient import TestClient
from support import PSEUDO, show_together

from backend.servers.models import GameServer


def ignored(client: TestClient, character_id: int) -> str | None:
    return client.get(f"/characters/{character_id}").json()["ignored"]


def directory(client: TestClient, server: GameServer) -> list[str]:
    response = client.get("/characters", params={"server_id": server.id})
    return [c["name"] for c in response.json()["items"]]


def test_ignoring_a_player_hides_what_they_show_and_what_comes(
    me: TestClient, stranger: TestClient, server: GameServer, mine: int, oswin: int
) -> None:
    me.patch(f"/characters/{oswin}", json={"apart": True})
    show_together(me)

    assert stranger.put(f"/me/ignored/players/{PSEUDO.lower()}").status_code == 204
    assert stranger.put(f"/me/ignored/players/{PSEUDO}").status_code == 204

    assert ignored(stranger, mine) == "player"
    # Celui qu'il garde à part ne se laisse pas deviner.
    assert ignored(stranger, oswin) is None
    later = me.post("/characters", json={"name": "Tobias", "server_id": server.id})
    assert ignored(stranger, later.json()["id"]) == "player"
    assert directory(stranger, server) == ["Oswin"]
    assert stranger.get("/me/ignored").json()["players"] == [{"pseudo": PSEUDO}]
    # Personne d'autre n'en sait rien.
    assert ignored(me, mine) is None
    assert directory(me, server) == ["Maëlis", "Oswin", "Tobias"]


def test_their_stories_leave_my_lists(
    me: TestClient, stranger: TestClient, story: int
) -> None:
    show_together(me)
    stranger.put(f"/me/ignored/players/{PSEUDO}")

    assert story not in [s["id"] for s in stranger.get("/stories").json()["items"]]
    assert story in [s["id"] for s in me.get("/stories").json()["items"]]
    # Elle s'ouvre toujours par un lien.
    assert stranger.get(f"/stories/{story}").status_code == 200


def test_their_page_still_shows_them_to_me(
    me: TestClient, stranger: TestClient, mine: int, oswin: int
) -> None:
    """On vient exprès sur sa page : ses personnages y restent, et elle dit qu'on l'ignore."""
    show_together(me)
    stranger.put(f"/me/ignored/players/{PSEUDO}")

    page = stranger.get(f"/players/{PSEUDO}").json()
    assert page["ignored"] is True
    assert [c["id"] for c in page["characters"]] == [mine, oswin]
    assert me.get(f"/players/{PSEUDO}").json()["ignored"] is False


def test_ignoring_a_player_stops_following_them(
    me: TestClient, stranger: TestClient, mine: int, oswin: int
) -> None:
    show_together(me)
    stranger.put(f"/me/followed/players/{PSEUDO}")
    stranger.put(f"/me/followed/characters/{mine}")

    stranger.put(f"/me/ignored/players/{PSEUDO}")

    assert stranger.get("/me/followed").json() == {"characters": [], "players": []}
    assert stranger.get(f"/characters/{mine}").json()["followed"] is None
    # On ne suit pas un à un ce qu'on ignore par son joueur.
    assert stranger.put(f"/me/followed/characters/{mine}").status_code == 422


def test_following_the_player_again_lifts_the_ignore(
    me: TestClient, stranger: TestClient, mine: int
) -> None:
    show_together(me)
    stranger.put(f"/me/ignored/players/{PSEUDO}")

    stranger.put(f"/me/followed/players/{PSEUDO}")

    assert ignored(stranger, mine) is None
    assert stranger.get(f"/characters/{mine}").json()["followed"] == "player"


def test_a_player_who_stops_showing_puts_the_ignore_to_sleep(
    me: TestClient, stranger: TestClient, server: GameServer, mine: int
) -> None:
    show_together(me)
    stranger.put(f"/me/ignored/players/{PSEUDO}")

    show_together(me, on=False)
    assert ignored(stranger, mine) is None
    assert directory(stranger, server) == ["Maëlis"]
    assert stranger.get("/me/ignored").json()["players"] == []

    show_together(me)
    assert ignored(stranger, mine) == "player"

    assert stranger.delete(f"/me/ignored/players/{PSEUDO}").status_code == 204
    assert ignored(stranger, mine) is None


def test_no_ignoring_myself_or_someone_hidden(
    me: TestClient, stranger: TestClient, mine: int
) -> None:
    show_together(me)
    assert me.put(f"/me/ignored/players/{PSEUDO}").status_code == 422
    assert stranger.put("/me/ignored/players/Personne").status_code == 404
    # Inconnu ou non : ne plus l'ignorer répond pareil.
    assert stranger.delete("/me/ignored/players/Personne").status_code == 204


def test_the_export_names_the_player_by_pseudo_only(
    me: TestClient, stranger: TestClient, mine: int
) -> None:
    show_together(me)
    stranger.put(f"/me/ignored/players/{PSEUDO}")

    data = stranger.get("/me/export").json()
    assert data["ignored_players"][0]["pseudo"] == PSEUDO
    assert "player_id" not in data["ignored_players"][0]


def test_visitors_need_an_account(client: TestClient) -> None:
    assert client.put(f"/me/ignored/players/{PSEUDO}").status_code == 401
