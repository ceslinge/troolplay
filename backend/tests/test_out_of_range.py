"""Un nombre que la base ne peut pas contenir est une erreur de saisie, jamais une panne : avant,
/characters/3000000000 ou un niveau de trois milliards répondaient « Une erreur est survenue de
notre côté », comme si le site était tombé."""

import re

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from backend.main import app

TOO_BIG = 2**31  # Un de plus que le plus grand entier d'une colonne integer.
PARAM = re.compile(r"\{[^}]+\}")


def api_routes():
    """Toutes les routes, y compris celles des routeurs inclus (gardées dans une enveloppe)."""
    for route in app.routes:
        if isinstance(route, APIRoute):
            yield route.path, route
        elif hasattr(route, "original_router"):
            prefix = route.include_context.prefix
            for inner in route.original_router.routes:
                if isinstance(inner, APIRoute):
                    yield prefix + inner.path, inner


ROUTES = sorted(
    (method, path)
    for path, route in api_routes()
    if PARAM.search(path)
    for method in route.methods
)


def test_the_sweep_sees_the_routes() -> None:
    assert ("GET", "/characters/{character_id}") in ROUTES
    assert len(ROUTES) > 40


@pytest.mark.parametrize(("method", "path"), ROUTES)
def test_no_route_breaks_on_a_huge_number(
    admin: TestClient, method: str, path: str
) -> None:
    url = PARAM.sub(str(TOO_BIG), path)
    response = admin.request(method, url, json={})

    assert response.status_code < 500, f"{method} {url} : {response.text}"


@pytest.mark.parametrize("url", [f"/characters/{TOO_BIG}", f"/stories/{TOO_BIG}"])
def test_a_huge_number_in_an_address_is_not_found(me: TestClient, url: str) -> None:
    assert me.get(url).status_code == 404


# Une requête par test : après un refus de la base, la transaction de test est à annuler.
@pytest.mark.parametrize(
    "request_",
    [
        lambda me, mine: me.patch(f"/characters/{mine}", json={"server_id": TOO_BIG}),
        lambda me, mine: me.patch(f"/characters/{mine}", json={"level": TOO_BIG}),
        lambda me, mine: me.get("/stories", params={"character_id": TOO_BIG}),
    ],
    ids=["dans un corps", "un niveau", "dans un filtre"],
)
def test_a_huge_number_says_so(me: TestClient, mine: int, request_) -> None:
    response = request_(me, mine)

    assert response.status_code == 422
    assert response.json()["detail"] == "Ce nombre est trop grand."
