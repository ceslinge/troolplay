from sqlalchemy import CheckConstraint, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from backend.db import Base, MemberChoice


class FollowedCharacter(MemberChoice, Base):
    """Un personnage qu'un membre suit (#136) : ce qu'il fait passe en premier pour lui.

    Privé, comme l'ignorance : personne, pas même son joueur, ne sait qui le suit, ni
    combien le suivent.
    """

    __tablename__ = "followed_characters"

    character_id: Mapped[int] = mapped_column(
        ForeignKey("characters.id", ondelete="CASCADE"), primary_key=True, index=True
    )


class FollowedPlayer(MemberChoice, Base):
    """Un joueur qu'un membre suit, par sa page (#136) : tous les personnages qu'il montre
    ensemble, ceux d'aujourd'hui et ceux à venir, jamais ceux qu'il garde à part.

    S'il cesse de les montrer, le suivi s'endort sans rien révéler ; il revient s'il les
    montre de nouveau.
    """

    __tablename__ = "followed_players"
    __table_args__ = (CheckConstraint("user_id <> player_id", name="not_self"),)

    player_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )


class KeptStory(MemberChoice, Base):
    """Une histoire gardée (#136) : un marque-page privé, pas un « j'aime »."""

    __tablename__ = "kept_stories"

    story_id: Mapped[int] = mapped_column(
        ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True, index=True
    )
