from datetime import UTC, datetime
from typing import Literal

from sqlalchemy import ColumnElement, and_, false, or_, select
from sqlalchemy.orm import Session

from backend.accounts.models import User
from backend.characters.models import Character
from backend.follows.models import FollowedCharacter, FollowedPlayer
from backend.ignores.filters import not_ignored
from backend.ignores.models import IgnoredCharacter


def showing_players():
    """Les joueurs qui montrent leurs personnages ensemble en ce moment (#201) : les seuls
    qu'un suivi de joueur atteint. Un joueur qui ne les montre plus, ou suspendu, endort ce
    suivi sans que rien ne le dise."""
    return and_(
        User.show_together,
        User.pseudo.is_not(None),
        User.email_verified_at.is_not(None),
        User.active(datetime.now(UTC)),
    )


def followed_players(viewer: User):
    """Les comptes des joueurs que cette personne suit, et qui se montrent."""
    return (
        select(FollowedPlayer.player_id)
        .join(User, User.id == FollowedPlayer.player_id)
        .where(FollowedPlayer.user_id == viewer.id, showing_players())
    )


def followed_by(viewer: User | None) -> ColumnElement[bool]:
    """Pour une requête : les personnages que cette personne suit, un par un ou par leur
    joueur. Jamais ceux qu'un joueur garde à part, ni ceux qu'elle ignore : suivre un joueur
    n'en ramène pas un qu'on a écarté. Un visiteur ne suit personne."""
    if viewer is None:
        return false()
    return and_(
        not_ignored(viewer),
        or_(
            Character.id.in_(
                select(FollowedCharacter.character_id).where(
                    FollowedCharacter.user_id == viewer.id
                )
            ),
            and_(
                Character.apart.is_(False),
                Character.user_id.in_(followed_players(viewer)),
            ),
        ),
    )


def how_followed(
    session: Session, viewer: User | None, character: Character
) -> Literal["character", "player"] | None:
    """Comment cette personne suit ce personnage : lui-même, par son joueur, ou pas. Ignoré,
    il n'est pas suivi : sa fiche ne dit pas « Suivi avec … » sous le bandeau qui le dit écarté."""
    if viewer is None or session.get(IgnoredCharacter, (viewer.id, character.id)):
        return None
    if session.get(FollowedCharacter, (viewer.id, character.id)):
        return "character"
    if (
        not character.apart
        and character.user_id is not None
        and session.scalar(
            followed_players(viewer).where(
                FollowedPlayer.player_id == character.user_id
            )
        )
    ):
        return "player"
    return None
