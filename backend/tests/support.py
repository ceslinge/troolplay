"""Ce que plusieurs fichiers de test partagent, hors fixtures."""

import re

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.moderation.models import ModerationAction

# Le mot de passe des inscriptions de test.
PASSWORD = "une phrase de passe assez longue"


def sign_up(client: TestClient, email: str, **changes: object):
    body = {
        "email": email,
        "password": PASSWORD,
        "accept_rules": True,
        "age_confirmed": True,
    } | changes
    return client.post("/accounts", json=body)


def link_token(email: dict[str, str]) -> str:
    """Le jeton du lien d'un mail du site (confirmation, mot de passe oublié)."""
    match = re.search(r"jeton=([\w-]+)", email["body"])
    assert match, "pas de lien dans l'email"
    return match.group(1)


# Le texte de l'histoire publiée par la fixture story (conftest.py).
STORY_TEXT = "Le vent tournait. *Encore une nuit sans sommeil*, pensa-t-elle."


def journal(session: Session) -> list[ModerationAction]:
    """Les lignes du journal de modération, de la plus ancienne à la plus récente."""
    return list(session.scalars(select(ModerationAction).order_by(ModerationAction.id)))


# Le pseudo d'un joueur qui montre ses personnages ensemble (#201).
PSEUDO = "Joueur-de-test"


def show_together(client: TestClient, on: bool = True) -> None:
    body: dict = (
        {"show_together": on, "pseudo": PSEUDO} if on else {"show_together": False}
    )
    assert client.patch("/me/player", json=body).status_code == 200
