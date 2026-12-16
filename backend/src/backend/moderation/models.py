from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    String,
    Text,
    false,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from backend.db import Base, sql_list

# Les motifs suivent la charte de modération (docs/legal/moderation.md).
REASONS = (
    "off_topic",
    "disrespect",
    "hate",
    "explicit",
    "personal_info",
    "impersonation",
    "spam",
    "illegal",
    "other",
)


class Report(Base):
    """Un signalement. Il survit à tout : à son auteur, au contenu visé, à son propriétaire.

    La copie du contenu (snapshot) garde ce qui a été signalé, même s'il change ou disparaît
    ensuite. Elle est effacée une fois le signalement traité (page de confidentialité).
    """

    __tablename__ = "reports"
    __table_args__ = (
        # Une cible au plus : un personnage, une histoire, ou un joueur pour son pseudo (#201).
        # Elle peut avoir disparu depuis.
        CheckConstraint(
            "num_nonnulls(target_character_id, target_story_id, target_user_id) <= 1",
            name="one_target",
        ),
        CheckConstraint(f"reason IN ({sql_list(REASONS)})", name="reason"),
        CheckConstraint(
            "decision IS NULL OR decision IN ('founded', 'no_action', 'abusive')",
            name="decision",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    reporter_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    # Le propriétaire du contenu au moment du signalement : pour voir ce qui se répète.
    reported_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    target_character_id: Mapped[int | None] = mapped_column(
        ForeignKey("characters.id", ondelete="SET NULL"), index=True
    )
    target_story_id: Mapped[int | None] = mapped_column(
        ForeignKey("stories.id", ondelete="SET NULL"), index=True
    )
    # Un joueur signalé pour son pseudo (#201) : on le désigne par son pseudo, jamais par ce numéro.
    target_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    reason: Mapped[str] = mapped_column(String(20))
    details: Mapped[str | None] = mapped_column(Text)
    # Ouvert par le site lui-même (un doublon de nom en jeu, #122), pas par un membre.
    automatic: Mapped[bool] = mapped_column(Boolean, server_default=false())
    snapshot: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    # Remplis par la modération (#51).
    decision: Mapped[str | None] = mapped_column(String(20))
    handled_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    handled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


# Ce que l'équipe peut faire : chaque action laisse une ligne au journal (#82).
ACTIONS = (
    "decide",
    "hide",
    "unhide",
    "suspend",
    "reinstate",
    "revoke_reporting",
    "restore_reporting",
    "set_role",
    "auto_hide",
    "add_server",
    "rename_server",
    "close_server",
    "reopen_server",
    "answer_contest",
    # Un pseudo de joueur retiré par l'équipe, et rendu si une contestation est levée (#201).
    "clear_pseudo",
    "restore_pseudo",
)
# Ce qu'une personne peut contester : les décisions qui la visent et dont le mail le propose.
CONTESTABLE = ("hide", "auto_hide", "suspend", "revoke_reporting", "clear_pseudo")
OUTCOMES = ("upheld", "lifted")
DECISIONS = ("founded", "no_action", "abusive")


class ModerationAction(Base):
    """Une ligne du journal de modération : qui, quoi, sur quoi, quand, pourquoi.

    Le site ne la modifie ni ne l'efface jamais. Elle survit à son auteur et à sa cible.
    """

    __tablename__ = "moderation_actions"
    __table_args__ = (
        CheckConstraint(f"action IN ({sql_list(ACTIONS)})", name="action"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    action: Mapped[str] = mapped_column(String(20), index=True)
    target_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    target_character_id: Mapped[int | None] = mapped_column(
        ForeignKey("characters.id", ondelete="SET NULL")
    )
    target_story_id: Mapped[int | None] = mapped_column(
        ForeignKey("stories.id", ondelete="SET NULL")
    )
    target_server_id: Mapped[int | None] = mapped_column(
        ForeignKey("game_servers.id", ondelete="SET NULL")
    )
    # Une décision, une durée de suspension, l'ancien nom d'un serveur : ce que l'action a choisi.
    detail: Mapped[str | None] = mapped_column(String(40))
    reason: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )


class Contest(Base):
    """La contestation d'une décision (#141) : un seul message par décision, gardé avec elle.

    L'unicité de action_id le garantit en base. La réponse de l'équipe tient dans la même
    ligne : maintenue (upheld) ou levée (lifted), avec son mot.
    """

    __tablename__ = "contests"
    __table_args__ = (
        CheckConstraint(
            f"outcome IS NULL OR outcome IN ({sql_list(OUTCOMES)})",
            name="outcome",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # Le journal n'est jamais effacé : la décision contestée non plus.
    action_id: Mapped[int] = mapped_column(
        ForeignKey("moderation_actions.id"), unique=True
    )
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    answer: Mapped[str | None] = mapped_column(Text)
    outcome: Mapped[str | None] = mapped_column(String(10))
    answered_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
