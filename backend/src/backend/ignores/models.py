from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from backend.db import Base, MemberChoice


class IgnoredCharacter(MemberChoice, Base):
    """Un personnage qu'un membre ne veut plus croiser dans ses listes (#112).

    Privé : seul ce membre le sait. On ignore un personnage, jamais un joueur, pour ne
    rien révéler de qui joue quoi (décision 6).
    """

    __tablename__ = "ignored_characters"

    character_id: Mapped[int] = mapped_column(
        ForeignKey("characters.id", ondelete="CASCADE"), primary_key=True, index=True
    )
