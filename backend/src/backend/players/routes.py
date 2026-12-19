"""Montrer ses personnages ensemble (#201), au choix du joueur.

Décoché par défaut : le lien entre un compte et ses personnages reste caché (décision 6).
Le joueur qui coche la case choisit un pseudo, unique sans tenir compte des majuscules ni
des accents ; sa page montre ses personnages, sauf ceux qu'il garde à part. Rien d'autre
du compte n'y apparaît, ni adresse ni numéro interne.
"""

import re
import unicodedata
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import AfterValidator, BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.accounts.models import User
from backend.accounts.sessions import CurrentUser, OptionalUser
from backend.characters.models import Character
from backend.characters.schemas import CharacterSummary
from backend.db import SessionDep
from backend.errors import field_error
from backend.fields import filled
from backend.follows.models import FollowedPlayer
from backend.ignores.filters import not_ignored
from backend.ignores.models import IgnoredPlayer

router = APIRouter(tags=["players"])

# Des lettres, des chiffres, et quelques signes qu'on trouve dans un pseudo de joueur.
ALLOWED = re.compile(r"^[\w][\w .'\-]*$")
TAKEN = "Ce pseudo est déjà pris : choisis-en un autre."
NEEDED = "Choisis d'abord un pseudo : il nomme ta page de joueur."
UNKNOWN = "Personne ne joue sous ce nom ici."


def key_of(pseudo: str) -> str:
    """La clé d'un pseudo : sans majuscules ni accents, pour l'unicité et les adresses."""
    plain = unicodedata.normalize("NFKD", pseudo)
    plain = "".join(c for c in plain if not unicodedata.combining(c))
    return " ".join(plain.casefold().split())


def well_formed(pseudo: str) -> str:
    pseudo = " ".join(pseudo.split())
    if not ALLOWED.match(pseudo):
        raise ValueError("Des lettres, des chiffres, des espaces, et . ' - _ seulement")
    return pseudo


Pseudo = Annotated[filled(2, 30), AfterValidator(well_formed)]


class PlayerSettingsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    show_together: bool
    pseudo: Pseudo | None = None


class PlayerSettingsOut(BaseModel):
    show_together: bool
    pseudo: str | None


class PlayerOut(BaseModel):
    pseudo: str
    characters: list[CharacterSummary]
    # Vrai seulement pour qui le suit (#136), ou l'ignore (#241).
    followed: bool = False
    ignored: bool = False


def player_of(character: Character) -> str | None:
    """Le pseudo sous lequel cette fiche se montre avec les autres, ou None : son joueur ne
    l'a pas choisi, ou il la garde à part."""
    owner = character.owner
    if owner is None or character.apart or not owner.show_together:
        return None
    return owner.pseudo


@router.patch("/me/player")
def update_player(
    data: PlayerSettingsIn, user: CurrentUser, session: SessionDep
) -> PlayerSettingsOut:
    if data.pseudo is not None:
        key = key_of(data.pseudo)
        other = session.scalar(
            select(User.id).where(User.pseudo_key == key, User.id != user.id)
        )
        if other is not None:
            raise field_error("pseudo", TAKEN)
        user.pseudo, user.pseudo_key = data.pseudo, key
    if data.show_together and user.pseudo is None:
        raise field_error("pseudo", NEEDED)
    user.show_together = data.show_together
    session.commit()
    return PlayerSettingsOut(show_together=user.show_together, pseudo=user.pseudo)


def public_player(session: Session, pseudo: str) -> User:
    """Le joueur qui montre ses personnages sous ce pseudo, ou 404. Un pseudo inconnu, ou d'un
    joueur qui ne les montre pas (ou plus), répond pareil : on ne dit pas s'il existe."""
    user = session.scalars(
        select(User).where(User.pseudo_key == key_of(pseudo), User.show_together)
    ).one_or_none()
    if user is None or user.email_verified_at is None or user.suspended():
        raise HTTPException(status_code=404, detail=UNKNOWN)
    return user


@router.get("/players/{pseudo}")
def read_player(pseudo: str, session: SessionDep, viewer: OptionalUser) -> PlayerOut:
    """La page d'un joueur qui montre ses personnages ensemble."""
    user = public_player(session, pseudo)
    characters = session.scalars(
        select(Character)
        .where(
            Character.user_id == user.id,
            Character.public,
            Character.apart.is_(False),
            # Ignoré lui-même, on vient ici exprès : ses personnages restent affichés.
            not_ignored(viewer, by_player=False),
        )
        .options(selectinload(Character.server))
        .order_by(Character.position, Character.id)
    )
    return PlayerOut(
        pseudo=user.pseudo or pseudo,
        characters=[CharacterSummary.model_validate(c) for c in characters],
        followed=viewer is not None
        and session.get(FollowedPlayer, (viewer.id, user.id)) is not None,
        ignored=viewer is not None
        and session.get(IgnoredPlayer, (viewer.id, user.id)) is not None,
    )
