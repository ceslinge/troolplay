from typing import Literal

from sqlalchemy import ColumnElement, select, true, union
from sqlalchemy.orm import Session

from backend.accounts.models import User
from backend.characters.models import Character
from backend.ignores.models import IgnoredCharacter, IgnoredPlayer
from backend.players.filters import showing_players, through_player


def ignored_players(viewer: User):
    """Les comptes des joueurs que cette personne ignore, et qui se montrent (#241)."""
    return (
        select(IgnoredPlayer.player_id)
        .join(User, User.id == IgnoredPlayer.player_id)
        .where(IgnoredPlayer.user_id == viewer.id, showing_players())
    )


def ignored_characters(viewer: User, by_player: bool = True):
    """Les personnages que cette personne ignore : un par un, et ceux que montre un joueur
    qu'elle ignore. Jamais ceux qu'il garde à part : ce serait dire qu'ils sont à lui."""
    one_by_one = select(IgnoredCharacter.character_id).where(
        IgnoredCharacter.user_id == viewer.id
    )
    if not by_player:
        return one_by_one
    return union(
        one_by_one,
        select(Character.id).where(
            Character.apart.is_(False), Character.user_id.in_(ignored_players(viewer))
        ),
    )


def not_ignored(
    viewer: User | None, column=Character.id, by_player: bool = True
) -> ColumnElement[bool]:
    """Pour une requête : les personnages que cette personne n'ignore pas. Un visiteur voit tout."""
    if viewer is None:
        return true()
    return column.not_in(ignored_characters(viewer, by_player))


def how_ignored(
    session: Session, viewer: User | None, character: Character
) -> Literal["character", "player"] | None:
    """Comment cette personne ignore ce personnage : lui-même, par son joueur, ou pas."""
    if viewer is None:
        return None
    if session.get(IgnoredCharacter, (viewer.id, character.id)):
        return "character"
    if through_player(session, ignored_players(viewer), character):
        return "player"
    return None
