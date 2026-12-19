from datetime import UTC, datetime

from sqlalchemy import Select, and_
from sqlalchemy.orm import Session

from backend.accounts.models import User
from backend.characters.models import Character


def showing_players():
    """Les joueurs qui montrent leurs personnages ensemble en ce moment (#201) : les seuls
    qu'un suivi ou une ignorance de joueur atteint. Un joueur qui ne les montre plus, ou
    suspendu, endort ce suivi ou cette ignorance sans que rien ne le dise."""
    return and_(
        User.show_together,
        User.pseudo.is_not(None),
        User.email_verified_at.is_not(None),
        User.active(datetime.now(UTC)),
    )


def through_player(session: Session, players: Select, character: Character) -> bool:
    """Ce personnage est-il atteint par l'un de ces joueurs (suivis, ignorés) ? Jamais s'il
    est gardé à part."""
    return bool(
        not character.apart
        and character.user_id is not None
        and session.scalar(
            players.where(players.selected_columns[0] == character.user_id)
        )
    )
