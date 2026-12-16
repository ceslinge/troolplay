from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.characters.models import Character
from backend.db import Base, Timestamps, sql_list

# Une histoire, ou une trace (#198) : un mot rapide après une scène, sans titre ni brouillon.
KINDS = ("story", "trace")
TRACE_MAX = 500

# Ce qui attend le lecteur : il choisit avant de lire (docs/api.md, « Les histoires »).
CONTENT_WARNINGS = (
    "violence",
    "death",
    "torture",
    "sexual_themes",
    "abuse",
    "self_harm",
    "addiction",
    "phobia",
)


class Story(Timestamps, Base):
    """Une histoire : le compte la possède, un de ses personnages la signe.

    Elle part avec le compte, mais survit à son personnage : elle perd alors sa signature.
    Une trace (#198) en est une courte : sans titre, publiée tout de suite. Elle partage
    tout le reste, la signature, les mentions, la modération, l'export.
    """

    __tablename__ = "stories"
    __table_args__ = (
        CheckConstraint(f"kind IN ({sql_list(KINDS)})", name="kind"),
        # Une histoire a un titre ; une trace n'en a pas, et tient en quelques lignes.
        CheckConstraint(
            "(kind = 'story' AND char_length(title) >= 1)"
            " OR (kind = 'trace' AND title IS NULL)",
            name="title_length",
        ),
        CheckConstraint(
            f"kind = 'story' OR char_length(body) <= {TRACE_MAX}", name="trace_length"
        ),
        CheckConstraint(
            f"content_warnings <@ ARRAY[{sql_list(CONTENT_WARNINGS)}]::varchar[]",
            name="content_warnings",
        ),
        # Les listes de la communauté : publiées, les plus récentes d'abord.
        Index("ix_stories_published", "published_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    character_id: Mapped[int | None] = mapped_column(
        ForeignKey("characters.id", ondelete="SET NULL"), index=True
    )
    kind: Mapped[str] = mapped_column(String(10), server_default="story")
    title: Mapped[str | None] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(Text, server_default="")
    content_warnings: Mapped[list[str]] = mapped_column(
        ARRAY(String(20)), server_default=text("'{}'")
    )
    content_note: Mapped[str | None] = mapped_column(String(200))
    # Le mot de l'auteur, hors RP : affiché à part, le texte de l'histoire reste tout entier en jeu.
    author_note: Mapped[str | None] = mapped_column(String(1000))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    hidden_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    character: Mapped[Character | None] = relationship()

    @property
    def label(self) -> str:
        """Son nom dans un mail ou pour l'équipe : son titre, ou le début d'une trace."""
        if self.title is not None:
            return self.title
        words = " ".join(self.body.split())
        return words if len(words) <= 40 else words[:40].rsplit(" ", 1)[0] + "…"

    @property
    def yours(self) -> str:
        """« Ton histoire », « Ta trace » : pour parler à son auteur."""
        return "Ta trace" if self.kind == "trace" else "Ton histoire"

    # Les personnages cités dans le texte (#130), relevés à chaque enregistrement.
    citations: Mapped[list["StoryMention"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin"
    )


class StoryMention(Base):
    """Un personnage cité dans une histoire : de quoi montrer « Cité dans » sur sa fiche.

    Le texte garde le nom écrit ; le lien, lui, suit la fiche. Une fiche supprimée emporte
    le lien, et la mention retombe en texte simple. Le propriétaire du personnage cité peut
    aussi retirer le lien (refused_at), et le rétablir : le refus survit aux réécritures.
    """

    __tablename__ = "story_mentions"

    story_id: Mapped[int] = mapped_column(
        ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True
    )
    character_id: Mapped[int] = mapped_column(
        ForeignKey("characters.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    refused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class MentionBlock(Base):
    """« Retirer tous les liens de ce personnage » : le propriétaire de character_id ne veut
    plus de lien depuis ce que signe author_id. Les citations présentes et à venir perdent
    leur lien ; l'auteur n'en sait rien. Supprimer la ligne rétablit tout."""

    __tablename__ = "mention_blocks"

    character_id: Mapped[int] = mapped_column(
        ForeignKey("characters.id", ondelete="CASCADE"), primary_key=True
    )
    author_id: Mapped[int] = mapped_column(
        ForeignKey("characters.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
