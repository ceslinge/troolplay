from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    func,
    select,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, aliased, column_property, mapped_column, relationship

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
        # Une histoire ne se répond pas à elle-même (#107).
        CheckConstraint("reply_to_id <> id", name="not_own_reply"),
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
    # Répondre par une histoire (#107) : celle à laquelle elle répond, sur un seul niveau.
    # Supprimée, l'histoire d'origine laisse la réponse en ligne, sans le lien.
    reply_to_id: Mapped[int | None] = mapped_column(
        ForeignKey("stories.id", ondelete="SET NULL"), index=True
    )
    # Ouverte aux réponses, d'office ; fermer n'empêche que les nouvelles.
    open_to_replies: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))

    character: Mapped[Character | None] = relationship()
    reply_to: Mapped["Story | None"] = relationship(remote_side=[id], lazy="selectin")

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

    @property
    def shown_reply_to(self) -> "Story | None":
        """L'histoire à laquelle elle répond, telle qu'on peut la montrer : publiée, pas
        masquée, signée d'un personnage visible, et sans que son auteur ait détaché la réponse."""
        target = self.reply_to
        if (
            target is None
            or self.reply_detached
            or target.published_at is None
            or target.hidden_at is not None
            or (target.character is not None and not target.character.public)
        ):
            return None
        return target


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


class DetachedReply(Base):
    """Une réponse que l'auteur de l'histoire d'origine a détachée (#107) : elle reste en ligne,
    sur la fiche de qui l'a écrite, mais ne s'affiche plus sous la sienne. Une ligne à part : le
    détachement tient même si l'autre retire son lien puis le remet. Supprimer la ligne la
    rattache."""

    __tablename__ = "detached_replies"

    origin_id: Mapped[int] = mapped_column(
        ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True
    )
    reply_id: Mapped[int] = mapped_column(
        ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


def attached_to(story):
    """La réponse (story) n'a pas été détachée de l'histoire à laquelle elle répond."""
    # Corrélée à la main : une requête qui joint déjà ces tables ne doit pas la vider.
    return ~(
        select(DetachedReply.reply_id)
        .where(
            DetachedReply.reply_id == story.id,
            DetachedReply.origin_id == story.reply_to_id,
        )
        .correlate_except(DetachedReply)
        .exists()
    )


def shown_reply(reply, origin_id):
    """Une réponse qu'une liste peut montrer : une histoire publiée, pas masquée, attachée,
    signée d'un personnage visible."""
    return (
        reply.reply_to_id == origin_id,
        reply.kind == "story",
        reply.published_at.is_not(None),
        reply.hidden_at.is_(None),
        attached_to(reply),
        select(Character.id)
        .where(Character.id == reply.character_id, Character.public)
        .correlate_except(Character)
        .exists(),
    )


Story.reply_detached = column_property(~attached_to(Story))

_reply = aliased(Story)
# Combien lui répondent (#107), pour les cartes : seulement ce que tout le monde peut lire.
Story.reply_count = column_property(
    select(func.count(_reply.id))
    .where(*shown_reply(_reply, Story.id))
    .correlate_except(_reply)
    .scalar_subquery()
)
