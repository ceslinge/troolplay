"""Citer un personnage dans une histoire (#130).

Dans le texte, une mention s'écrit @[Nérée](42) : le nom tel qu'il était à l'écriture, et le
numéro de la fiche. C'est le numéro qui compte : un changement de nom suit, et une fiche
masquée, supprimée ou ignorée retombe sur le nom écrit, en texte simple. Rien n'y révèle à
qui appartient un personnage.
"""

import re
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.accounts.models import User
from backend.characters.models import Character
from backend.characters.schemas import CharacterSummary
from backend.ignores.filters import not_ignored
from backend.stories.models import MentionBlock, Story, StoryMention

MENTION = re.compile(r"@\[([^\[\]\n]{1,60})\]\((\d{1,9})\)")
# Assez pour une scène de groupe, pas pour transformer une histoire en annuaire.
MAX_MENTIONS = 50


def mentioned_ids(body: str) -> list[int]:
    """Les fiches citées, dans l'ordre du texte, chacune une fois."""
    ids = dict.fromkeys(int(m.group(2)) for m in MENTION.finditer(body))
    return list(ids)[:MAX_MENTIONS]


def plain(body: str) -> str:
    """Le texte sans le balisage des mentions : seulement les noms, pour un extrait."""
    return MENTION.sub(lambda m: m.group(1), body)


def record_mentions(session: Session, story: Story) -> None:
    """Relève les fiches citées. Un numéro qui ne mène à aucune fiche, ou à une fiche d'un
    autre serveur que celui qui signe (on ne croise en jeu que les siens), est laissé au texte.

    Un lien retiré par le propriétaire du personnage reste retenu, même si la mention
    disparaît du texte puis revient : réécrire ne le rétablit pas.
    """
    ids = mentioned_ids(story.body)
    signer_server = (
        session.scalar(
            select(Character.server_id).where(Character.id == story.character_id)
        )
        if story.character_id is not None
        else None
    )
    existing = (
        set(
            session.scalars(
                select(Character.id).where(
                    Character.id.in_(ids), Character.server_id == signer_server
                )
            )
        )
        if ids and signer_server is not None
        else set()
    )
    # Ceux dont le propriétaire a retiré d'office les liens de celui qui signe.
    blocked = (
        set(
            session.scalars(
                select(MentionBlock.character_id).where(
                    MentionBlock.author_id == story.character_id,
                    MentionBlock.character_id.in_(ids),
                )
            )
        )
        if ids and story.character_id is not None
        else set()
    )
    kept = {m.character_id: m for m in story.citations}
    now = datetime.now(UTC)
    cited = [
        kept.get(i)
        or StoryMention(character_id=i, refused_at=now if i in blocked else None)
        for i in ids
        if i in existing
    ]
    refused = [m for m in kept.values() if m.refused_at and m.character_id not in ids]
    story.citations = cited + refused


def visible_mentions(
    session: Session, story: Story, viewer: User
) -> list[CharacterSummary]:
    """Les personnages cités que ce lecteur peut voir : publics, pas ignorés, et dont le
    propriétaire n'a pas retiré le lien."""
    ids = [m.character_id for m in story.citations if m.refused_at is None]
    if not ids:
        return []
    characters = session.scalars(
        select(Character)
        .where(Character.id.in_(ids), Character.public, not_ignored(viewer))
        .options(selectinload(Character.server))
    )
    return [CharacterSummary.model_validate(c) for c in characters]


def blocked_authors(session: Session, character_id: int) -> set[int]:
    """Les personnages dont ce personnage a retiré d'office tous les liens."""
    return set(
        session.scalars(
            select(MentionBlock.author_id).where(
                MentionBlock.character_id == character_id
            )
        )
    )


def citation_flags(
    story: Story, character_id: int, blocked: set[int]
) -> dict[str, bool]:
    """Pour le propriétaire d'un personnage cité : a-t-il retiré ce lien, ou tous ceux de
    celui qui signe ?"""
    return {
        "link_removed": any(
            m.character_id == character_id and m.refused_at is not None
            for m in story.citations
        ),
        "author_blocked": story.character_id in blocked,
    }
