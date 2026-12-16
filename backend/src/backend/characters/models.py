from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    ColumnElement,
    DateTime,
    ForeignKey,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    and_,
    exists,
    false,
    or_,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.accounts.models import User
from backend.characters.classes import CharacterClass
from backend.characters.seals import EMBLEMS, SealForm, SealWax
from backend.db import Base, Timestamps, sql_list
from backend.servers.models import GameServer


class Character(Timestamps, Base):
    __tablename__ = "characters"
    __table_args__ = (
        CheckConstraint(
            "(is_npc AND user_id IS NULL AND server_id IS NULL)"
            " OR (NOT is_npc AND user_id IS NOT NULL AND server_id IS NOT NULL)",
            name="npc_owner",
        ),
        CheckConstraint("char_length(name) >= 2", name="name_length"),
        CheckConstraint(
            "gender IN ('feminine', 'masculine', 'neutral')", name="gender"
        ),
        CheckConstraint("level >= 1", name="level"),
        CheckConstraint(f"class IN ({sql_list(CharacterClass)})", name="class"),
        CheckConstraint(f"seal_wax IN ({sql_list(SealWax)})", name="seal_wax"),
        CheckConstraint(f"seal_form IN ({sql_list(SealForm)})", name="seal_form"),
        CheckConstraint(f"seal_emblem IN ({sql_list(EMBLEMS)})", name="seal_emblem"),
        CheckConstraint(
            "play_days <@ ARRAY[1, 2, 3, 4, 5, 6, 7]::smallint[]", name="play_days"
        ),
        CheckConstraint(
            "play_periods <@ ARRAY['morning', 'afternoon', 'evening', 'night']::varchar[]",
            name="play_periods",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    server_id: Mapped[int | None] = mapped_column(
        ForeignKey("game_servers.id", ondelete="RESTRICT"), index=True
    )
    is_npc: Mapped[bool] = mapped_column(server_default=false())
    name: Mapped[str] = mapped_column(String(40))
    # « Ne pas le montrer avec mes autres personnages » (#201) : il reste à part, même quand
    # son joueur montre les autres ensemble. Seul son propriétaire le sait.
    apart: Mapped[bool] = mapped_column(server_default=false())
    # Son titre, en jeu ou dans son histoire : « la Lame d'Astrub » (#216).
    title: Mapped[str | None] = mapped_column(String(60))
    gender: Mapped[str] = mapped_column(String(10), server_default="neutral")
    ingame_name: Mapped[str | None] = mapped_column(String(40))
    class_: Mapped[str | None] = mapped_column("class", String(20))
    level: Mapped[int | None]
    avatar: Mapped[str | None] = mapped_column(String(40))
    # Vides, la cire et la forme sont tirées du nom (#93).
    seal_wax: Mapped[str | None] = mapped_column(String(10))
    seal_form: Mapped[str | None] = mapped_column(String(10))
    # Vide, le sceau porte l'initiale (#169).
    seal_emblem: Mapped[str | None] = mapped_column(String(20))
    hook: Mapped[str | None] = mapped_column(String(200))
    appearance: Mapped[str | None] = mapped_column(Text)
    personality: Mapped[str | None] = mapped_column(Text)
    backstory: Mapped[str | None] = mapped_column(Text)
    goals: Mapped[str | None] = mapped_column(Text)
    flaws: Mapped[str | None] = mapped_column(Text)
    rumors: Mapped[str | None] = mapped_column(Text)
    ooc_note: Mapped[str | None] = mapped_column(Text)
    play_days: Mapped[list[int]] = mapped_column(
        ARRAY(SmallInteger), server_default=text("'{}'")
    )
    play_periods: Mapped[list[str]] = mapped_column(
        ARRAY(String(10)), server_default=text("'{}'")
    )
    inactive_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    inactive_note: Mapped[str | None] = mapped_column(String(200))
    hidden_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # La place du personnage dans la barre de son joueur, choisie par lui.
    position: Mapped[int] = mapped_column(SmallInteger, server_default="0")

    server: Mapped[GameServer | None] = relationship()
    owner: Mapped[User | None] = relationship()
    hangouts: Mapped[list["CharacterHangout"]] = relationship(
        order_by="CharacterHangout.id", passive_deletes=True
    )

    @hybrid_property
    def public(self) -> bool:
        """Visible des autres : ni masquée par l'équipe, ni d'un compte qui n'a pas encore
        confirmé son adresse (#200). Son propriétaire, lui, la voit toujours."""
        return self.hidden_at is None and (
            self.owner is None or self.owner.email_verified_at is not None
        )

    @public.inplace.expression
    @classmethod
    def _public_expression(cls) -> ColumnElement[bool]:
        confirmed = exists().where(
            User.id == cls.user_id, User.email_verified_at.is_not(None)
        )
        return and_(cls.hidden_at.is_(None), or_(cls.user_id.is_(None), confirmed))


class CharacterHangout(Base):
    __tablename__ = "character_hangouts"
    __table_args__ = (UniqueConstraint("character_id", "area", "x", "y"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    character_id: Mapped[int] = mapped_column(
        ForeignKey("characters.id", ondelete="CASCADE"), index=True
    )
    area: Mapped[str] = mapped_column(String(40))
    x: Mapped[int]
    y: Mapped[int]
    label: Mapped[str | None] = mapped_column(String(60))
    habits: Mapped[str | None] = mapped_column(String(200))
