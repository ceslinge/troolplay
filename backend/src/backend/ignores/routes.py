from fastapi import APIRouter, Response
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import selectinload

from backend.accounts.models import User
from backend.accounts.sessions import CurrentUser
from backend.characters.models import Character
from backend.characters.routes import load_character
from backend.characters.schemas import CharacterSummary
from backend.db import SessionDep
from backend.errors import field_error
from backend.follows.models import FollowedCharacter, FollowedPlayer
from backend.ignores.models import IgnoredCharacter, IgnoredPlayer
from backend.players.filters import showing_players
from backend.players.routes import key_of, public_player

router = APIRouter(prefix="/me/ignored", tags=["ignores"])


class IgnoredPlayerOut(BaseModel):
    pseudo: str


class IgnoredList(BaseModel):
    characters: list[CharacterSummary]
    players: list[IgnoredPlayerOut]


@router.get("")
def list_ignored(user: CurrentUser, session: SessionDep) -> IgnoredList:
    """Mes personnages et mes joueurs ignorés, le dernier ignoré d'abord. Un joueur qui ne
    se montre plus n'y est pas : rien ne dit ce qu'il est devenu."""
    characters = session.scalars(
        select(Character)
        .join(IgnoredCharacter, IgnoredCharacter.character_id == Character.id)
        .where(IgnoredCharacter.user_id == user.id)
        .options(selectinload(Character.server))
        .order_by(IgnoredCharacter.created_at.desc(), Character.id)
    )
    players = session.scalars(
        select(User.pseudo)
        .join(IgnoredPlayer, IgnoredPlayer.player_id == User.id)
        .where(IgnoredPlayer.user_id == user.id, showing_players())
        .order_by(IgnoredPlayer.created_at.desc(), User.id)
    )
    return IgnoredList(
        characters=[CharacterSummary.model_validate(c) for c in characters],
        players=[IgnoredPlayerOut(pseudo=p) for p in players],
    )


@router.put("/characters/{character_id}", status_code=204)
def ignore(character_id: int, user: CurrentUser, session: SessionDep) -> Response:
    """Ignorer un personnage. Le refaire ne change rien. On cesse alors de le suivre (#136)."""
    character = load_character(session, character_id, user)
    if character.user_id == user.id:
        raise field_error("character_id", "On n'ignore pas ses propres personnages")
    session.execute(
        insert(IgnoredCharacter)
        .values(user_id=user.id, character_id=character.id)
        .on_conflict_do_nothing()
    )
    session.execute(
        delete(FollowedCharacter).where(
            FollowedCharacter.user_id == user.id,
            FollowedCharacter.character_id == character.id,
        )
    )
    session.commit()
    return Response(status_code=204)


@router.delete("/characters/{character_id}", status_code=204)
def unignore(character_id: int, user: CurrentUser, session: SessionDep) -> Response:
    session.execute(
        delete(IgnoredCharacter).where(
            IgnoredCharacter.user_id == user.id,
            IgnoredCharacter.character_id == character_id,
        )
    )
    session.commit()
    return Response(status_code=204)


@router.put("/players/{pseudo}", status_code=204)
def ignore_player(pseudo: str, user: CurrentUser, session: SessionDep) -> Response:
    """Ignorer un joueur qui montre ses personnages ensemble : tous, et ceux à venir. On cesse
    alors de le suivre, lui et ceux de ses personnages qu'on suivait un par un."""
    player = public_player(session, pseudo)
    if player.id == user.id:
        raise field_error("id", "On ne s'ignore pas soi-même")
    session.execute(
        insert(IgnoredPlayer)
        .values(user_id=user.id, player_id=player.id)
        .on_conflict_do_nothing()
    )
    session.execute(
        delete(FollowedPlayer).where(
            FollowedPlayer.user_id == user.id, FollowedPlayer.player_id == player.id
        )
    )
    session.execute(
        delete(FollowedCharacter).where(
            FollowedCharacter.user_id == user.id,
            FollowedCharacter.character_id.in_(
                select(Character.id).where(
                    Character.user_id == player.id, Character.apart.is_(False)
                )
            ),
        )
    )
    session.commit()
    return Response(status_code=204)


@router.delete("/players/{pseudo}", status_code=204)
def unignore_player(pseudo: str, user: CurrentUser, session: SessionDep) -> Response:
    """Ne plus ignorer ce joueur, même s'il ne se montre plus ; on ne dit pas s'il existe."""
    session.execute(
        delete(IgnoredPlayer).where(
            IgnoredPlayer.user_id == user.id,
            IgnoredPlayer.player_id.in_(
                select(User.id).where(User.pseudo_key == key_of(pseudo))
            ),
        )
    )
    session.commit()
    return Response(status_code=204)
