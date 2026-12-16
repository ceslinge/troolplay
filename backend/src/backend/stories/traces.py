"""Les traces (#198) : un mot rapide après une scène, signé d'un personnage.

« Croisé @[Nérée](42) à la bibliothèque, elle m'a menti. » Une trace est une histoire courte :
sans titre, 500 caractères au plus, publiée d'un clic, sans brouillon. Elle se corrige et se
supprime ensuite, et partage tout le reste avec les histoires : la signature, les mentions,
la modération, l'export. Comme les histoires, elle se lit entre membres.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from backend.accounts.models import User
from backend.accounts.sessions import CurrentUser
from backend.accounts.throttle import throttle
from backend.characters.models import Character
from backend.characters.schemas import CharacterSummary
from backend.db import SessionDep
from backend.fields import filled
from backend.ignores.filters import not_ignored
from backend.stories.mentions import (
    blocked_authors,
    citation_flags,
    record_mentions,
    visible_mentions,
)
from backend.stories.models import TRACE_MAX, Story, StoryMention
from backend.stories.routes import WITH_CHARACTER, check_signature, load_mine, owns
from backend.stories.schemas import StoryCharacter

router = APIRouter(prefix="/traces", tags=["stories"])

# Une soirée de jeu bien remplie, pas un fil inondé à coups de script.
TRACE_LIMIT = 30
TRACE_WINDOW = timedelta(days=1)

TraceBody = filled(1, TRACE_MAX)


class TraceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    character_id: int
    body: TraceBody


class TraceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: TraceBody


class TraceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    body: str
    character: StoryCharacter | None
    published_at: datetime | None
    updated_at: datetime
    is_mine: bool = False
    # Les personnages cités que ce lecteur peut voir : les autres restent du texte.
    mentions: list[CharacterSummary] = []
    # Sur la fiche d'un de mes personnages cité : j'ai retiré ce lien, ou tous ceux de l'auteur.
    link_removed: bool = False
    author_blocked: bool = False


class TraceList(BaseModel):
    items: list[TraceOut]
    total: int


def present(session: Session, trace: Story, user: User) -> TraceOut:
    return TraceOut.model_validate(trace).model_copy(
        update={
            "is_mine": trace.user_id == user.id,
            "mentions": visible_mentions(session, trace, user),
        }
    )


@router.get("")
def list_traces(
    session: SessionDep,
    user: CurrentUser,
    # Sur une fiche : celles qu'il signe, et celles qui le citent (« Croisés en jeu »).
    character_id: int | None = None,
    server_id: int | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TraceList:
    query = (
        select(Story)
        .join(Story.character)
        .where(
            Story.kind == "trace",
            Story.published_at.is_not(None),
            Story.hidden_at.is_(None),
            Character.public,
        )
    )
    owner = character_id is not None and owns(session, character_id, user)
    if character_id is not None:
        # Son propriétaire voit aussi les liens qu'il a retirés, pour pouvoir les rétablir.
        mentioned = StoryMention.character_id == character_id
        cited = Story.citations.any(
            mentioned if owner else and_(mentioned, StoryMention.refused_at.is_(None))
        )
        # Sur sa fiche, les siennes même d'un personnage qu'on ignore : on l'a ouverte exprès.
        query = query.where(
            or_(
                Story.character_id == character_id,
                and_(cited, not_ignored(user)),
            )
        )
    else:
        query = query.where(not_ignored(user))
        if server_id is not None:
            query = query.where(Character.server_id == server_id)

    total = session.scalar(select(func.count()).select_from(query.subquery())) or 0
    traces = session.scalars(
        query.options(WITH_CHARACTER)
        .order_by(Story.published_at.desc(), Story.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    items = [present(session, t, user) for t in traces]
    if owner and character_id is not None:
        blocked = blocked_authors(session, character_id)
        items = [
            item.model_copy(update=citation_flags(trace, character_id, blocked))
            for item, trace in zip(items, traces, strict=True)
        ]
    return TraceList(items=items, total=total)


@router.post("", status_code=201)
def create_trace(data: TraceCreate, user: CurrentUser, session: SessionDep) -> TraceOut:
    check_signature(session, data.character_id, user)
    throttle(session, "trace", str(user.id), limit=TRACE_LIMIT, window=TRACE_WINDOW)
    trace = Story(
        user_id=user.id,
        kind="trace",
        character_id=data.character_id,
        body=data.body,
        published_at=datetime.now(UTC),
    )
    session.add(trace)
    record_mentions(session, trace)
    session.commit()
    return present(session, trace, user)


@router.patch("/{trace_id}")
def update_trace(
    trace_id: int, data: TraceUpdate, user: CurrentUser, session: SessionDep
) -> TraceOut:
    trace = load_mine(session, trace_id, user, kind="trace")
    trace.body = data.body
    record_mentions(session, trace)
    session.commit()
    return present(session, trace, user)
