from sqlalchemy import CheckConstraint, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from backend.db import Base, MemberChoice


class IgnoredCharacter(MemberChoice, Base):
    """Un personnage qu'un membre ne veut plus croiser dans ses listes (#112).

    Privé : seul ce membre le sait. Un joueur entier ne s'ignore que s'il montre lui-même
    ses personnages ensemble (IgnoredPlayer), pour ne rien révéler de qui joue quoi
    (décision 6).
    """

    __tablename__ = "ignored_characters"

    character_id: Mapped[int] = mapped_column(
        ForeignKey("characters.id", ondelete="CASCADE"), primary_key=True, index=True
    )


class IgnoredPlayer(MemberChoice, Base):
    """Un joueur qu'un membre ignore, par sa page (#241) : tous les personnages qu'il montre
    ensemble, ceux d'aujourd'hui et ceux à venir, jamais ceux qu'il garde à part. Rien n'est
    révélé : c'est le joueur qui les montre ensemble (#201).

    Comme un suivi de joueur, elle s'endort s'il cesse de les montrer, et revient s'il les
    montre de nouveau.
    """

    __tablename__ = "ignored_players"
    __table_args__ = (CheckConstraint("user_id <> player_id", name="not_self"),)

    player_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
