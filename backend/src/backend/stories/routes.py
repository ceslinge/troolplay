from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import and_, delete, func, select, update
from sqlalchemy.orm import Session, selectinload

from backend.accounts.models import User
from backend.accounts.roles import Capability, can
from backend.accounts.sessions import CurrentUser
from backend.accounts.throttle import throttle
from backend.characters.models import Character
from backend.db import SessionDep
from backend.errors import field_error
from backend.follows.filters import followed_by
from backend.follows.models import KeptStory
from backend.ignores.filters import not_ignored
from backend.stories.mentions import (
    blocked_authors,
    citation_flags,
    record_mentions,
    visible_mentions,
)
from backend.stories.models import (
    DetachedReply,
    MentionBlock,
    Story,
    StoryMention,
    shown_reply,
)
from backend.stories.schemas import (
    MyStories,
    MyStorySummary,
    StoryCreate,
    StoryList,
    StoryOut,
    StoryOwnedOut,
    StorySummary,
    StoryUpdate,
)

router = APIRouter(prefix="/stories", tags=["stories"])
me_router = APIRouter(prefix="/me", tags=["stories"])

# Écrire beaucoup n'est pas un tort : la limite ne vise que le spam (décision 28).
PUBLISH_LIMIT = 10
PUBLISH_WINDOW = timedelta(days=1)
# Assez pour plusieurs histoires en chantier, pas pour remplir le disque à coups de script.
MAX_DRAFTS = 30
CREATE_LIMIT = 30
CREATE_WINDOW = timedelta(hours=1)

WITH_CHARACTER = selectinload(Story.character).selectinload(Character.server)


def load_story(session: Session, story_id: int, viewer: User) -> Story:
    """Une histoire que cette personne peut lire, ou 404. Un brouillon n'existe que pour son
    auteur, une histoire masquée que pour son auteur et la modération."""
    story = session.scalars(
        select(Story).where(Story.id == story_id).options(WITH_CHARACTER)
    ).one_or_none()
    if story is None:
        raise HTTPException(status_code=404, detail="Histoire introuvable")
    mine = story.user_id == viewer.id
    if story.published_at is None and not mine:
        raise HTTPException(status_code=404, detail="Histoire introuvable")
    if story.hidden_at is not None and not (mine or can(viewer, Capability.SEE_HIDDEN)):
        raise HTTPException(status_code=404, detail="Histoire introuvable")
    return story


def load_mine(
    session: Session, story_id: int, user: User, kind: str = "story"
) -> Story:
    """Une de mes histoires, ou une de mes traces : chacune se modifie par ses routes."""
    story = load_story(session, story_id, user)
    if story.kind != kind:
        raise HTTPException(status_code=404, detail="Histoire introuvable")
    if story.user_id != user.id:
        raise HTTPException(
            status_code=403, detail=f"Ce n'est pas {story.yours.lower()}"
        )
    return story


def replies_to(session: Session, story: Story, viewer: User) -> dict[str, list]:
    """Les réponses qu'on montre sous une histoire (#107), sans celles des personnages que ce
    lecteur ignore ; pour son auteur, aussi celles qu'il a détachées."""
    shown = session.scalars(
        select(Story)
        .where(*shown_reply(Story, story.id), not_ignored(viewer, Story.character_id))
        .options(WITH_CHARACTER)
        .order_by(Story.published_at, Story.id)
    )
    found: dict[str, list] = {
        "replies": [StorySummary.model_validate(s) for s in shown]
    }
    if story.user_id == viewer.id:
        detached = session.scalars(
            select(Story)
            .join(DetachedReply, DetachedReply.reply_id == Story.id)
            .where(
                DetachedReply.origin_id == story.id,
                Story.reply_to_id == story.id,
                Story.published_at.is_not(None),
                Story.hidden_at.is_(None),
            )
            .options(WITH_CHARACTER)
            .order_by(DetachedReply.created_at.desc())
        )
        found["detached_replies"] = [StorySummary.model_validate(s) for s in detached]
    return found


def present(session: Session, story: Story, viewer: User) -> StoryOwnedOut | StoryOut:
    mine = story.user_id == viewer.id
    extra = {
        "mentions": visible_mentions(session, story, viewer),
        **replies_to(session, story, viewer),
    }
    if mine or can(viewer, Capability.SEE_HIDDEN):
        return StoryOwnedOut.model_validate(story).model_copy(
            update={"is_mine": mine, **extra}
        )
    return StoryOut.model_validate(story).model_copy(update=extra)


def check_room_for_a_draft(session: Session, user: User) -> None:
    drafts = session.scalar(
        select(func.count()).where(
            Story.user_id == user.id, Story.published_at.is_(None)
        )
    )
    if drafts is not None and drafts >= MAX_DRAFTS:
        raise HTTPException(
            status_code=409,
            detail=f"Tu as déjà {MAX_DRAFTS} brouillons : publie ou supprime-en un d'abord.",
        )


def check_signature(session: Session, character_id: int, user: User) -> None:
    """On ne signe que de ses propres personnages, en retrait ou non."""
    character = session.get(Character, character_id)
    if character is None or character.user_id != user.id:
        raise field_error("character_id", "Choisis un de tes personnages")


def check_reply_target(
    session: Session, target_id: int, user: User, story: Story | None = None
) -> None:
    """On répond à une histoire publiée qu'on peut lire, ouverte aux réponses, et qui n'est pas
    elle-même une réponse : un seul niveau (#107). Une histoire qui a des réponses ne répond pas
    à son tour."""
    try:
        target = load_story(session, target_id, user)
    except HTTPException:
        raise field_error("reply_to_id", "Cette histoire est introuvable") from None
    if (
        target.kind != "story"
        or target.published_at is None
        or (story is not None and target.id == story.id)
    ):
        raise field_error("reply_to_id", "On ne répond qu'à une histoire publiée")
    if target.reply_to_id is not None:
        raise field_error(
            "reply_to_id", "Réponds à l'histoire d'origine : une réponse n'en prend pas"
        )
    if not target.open_to_replies:
        raise field_error("reply_to_id", "Cette histoire ne prend plus de réponses")
    if story is not None and session.scalar(
        select(Story.id).where(Story.reply_to_id == story.id).limit(1)
    ):
        raise field_error(
            "reply_to_id",
            "Ton histoire a déjà des réponses : elle ne peut pas répondre",
        )


@router.get("")
def list_stories(
    session: SessionDep,
    user: CurrentUser,
    server_id: int | None = None,
    character_id: int | None = None,
    # Les histoires qui citent ce personnage (#130) : « Cité dans », sur sa fiche.
    mentioning: int | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
    # Les plus anciennes d'abord : lire un personnage depuis le début de son histoire.
    order: Literal["newest", "oldest"] = "newest",
    # Celles des personnages que je suis (#136).
    followed: bool = False,
) -> StoryList:
    if sum(x is not None for x in (server_id, character_id, mentioning)) > 1:
        raise HTTPException(
            status_code=422,
            detail="Un serveur, un personnage ou une mention, pas plusieurs",
        )
    query = (
        select(Story)
        .join(Story.character)
        .where(
            # Les traces ont leur propre liste (#198).
            Story.kind == "story",
            Story.published_at.is_not(None),
            Story.hidden_at.is_(None),
            Character.public,
        )
    )
    owner = False
    if character_id is not None:
        query = query.where(Story.character_id == character_id)
    elif mentioning is not None:
        # Son propriétaire voit aussi les liens qu'il a retirés, pour pouvoir les rétablir.
        cited = StoryMention.character_id == mentioning
        owner = owns(session, mentioning, user)
        if not owner:
            cited = and_(cited, StoryMention.refused_at.is_(None))
        # Celles que signent des personnages qu'on ignore restent tues, comme dans les listes.
        query = query.where(Story.citations.any(cited), not_ignored(user))
    else:
        # Les listes (d'un serveur, ou de tous) taisent les personnages ignorés ; sur leur fiche, on les a ouverts exprès.
        query = query.where(not_ignored(user))
        if server_id is not None:
            query = query.where(Character.server_id == server_id)
        if followed:
            query = query.where(followed_by(user))

    total = session.scalar(select(func.count()).select_from(query.subquery())) or 0
    stories = session.scalars(
        query.options(WITH_CHARACTER)
        .order_by(
            *(
                (Story.published_at.desc(), Story.id.desc())
                if order == "newest"
                else (Story.published_at.asc(), Story.id.asc())
            )
        )
        .limit(limit)
        .offset(offset)
    )
    if not (owner and mentioning is not None):
        return StoryList(
            items=[StorySummary.model_validate(s) for s in stories], total=total
        )
    # Pour le propriétaire du personnage cité : les liens qu'il a retirés, un par un ou d'office.
    blocked = blocked_authors(session, mentioning)
    return StoryList(
        items=[
            StorySummary.model_validate(s).model_copy(
                update=citation_flags(s, mentioning, blocked)
            )
            for s in stories
        ],
        total=total,
    )


def owns(session: Session, character_id: int, user: User) -> bool:
    character = session.get(Character, character_id)
    return character is not None and character.user_id == user.id


def own_citation(
    session: Session, story_id: int, character_id: int, user: User
) -> StoryMention:
    """La citation d'un de mes personnages, dans une histoire que je peux lire, ou 404."""
    load_story(session, story_id, user)
    mention = session.get(StoryMention, (story_id, character_id))
    if mention is None or not owns(session, character_id, user):
        raise HTTPException(status_code=404, detail="Citation introuvable")
    return mention


@router.delete("/{story_id}/mentions/{character_id}", status_code=204)
def remove_mention_link(
    story_id: int, character_id: int, user: CurrentUser, session: SessionDep
) -> None:
    """Le propriétaire du personnage cité retire le lien : le nom reste, en texte simple.
    L'auteur n'en est pas prévenu."""
    mention = own_citation(session, story_id, character_id, user)
    mention.refused_at = mention.refused_at or datetime.now(UTC)
    session.commit()


@router.put("/{story_id}/mentions/{character_id}", status_code=204)
def restore_mention_link(
    story_id: int, character_id: int, user: CurrentUser, session: SessionDep
) -> None:
    """Retiré par erreur : le lien revient."""
    own_citation(session, story_id, character_id, user).refused_at = None
    session.commit()


@router.get("/{story_id}")
def read_story(
    story_id: int, session: SessionDep, user: CurrentUser
) -> StoryOwnedOut | StoryOut:
    shown = present(session, load_story(session, story_id, user), user)
    if session.get(KeptStory, (user.id, story_id)):
        shown = shown.model_copy(update={"kept": True})
    return shown


@router.post("", status_code=201)
def create_story(
    data: StoryCreate, user: CurrentUser, session: SessionDep
) -> StoryOwnedOut | StoryOut:
    check_signature(session, data.character_id, user)
    if data.reply_to_id is not None:
        check_reply_target(session, data.reply_to_id, user)
    check_room_for_a_draft(session, user)
    throttle(session, "story", str(user.id), limit=CREATE_LIMIT, window=CREATE_WINDOW)
    story = Story(user_id=user.id, **data.model_dump())
    session.add(story)
    record_mentions(session, story)
    session.commit()
    return present(session, load_story(session, story.id, user), user)


@router.patch("/{story_id}")
def update_story(
    story_id: int, data: StoryUpdate, user: CurrentUser, session: SessionDep
) -> StoryOwnedOut | StoryOut:
    story = load_mine(session, story_id, user)
    changes = data.model_dump(exclude_unset=True)
    # Seule la précision peut s'effacer : le reste se remplace, sans jamais rester vide.
    for field in (
        "title",
        "body",
        "content_warnings",
        "character_id",
        "open_to_replies",
    ):
        if field in changes and changes[field] is None:
            raise field_error(field, "Ce champ ne peut pas être vide")
    if "character_id" in changes:
        check_signature(session, changes["character_id"], user)
    # Le même lien se renvoie sans rien vérifier : fermer n'empêche que les nouvelles réponses.
    target = changes.get("reply_to_id")
    if target is not None and target != story.reply_to_id:
        check_reply_target(session, target, user, story)
    if story.published_at is not None and changes.get("body", story.body).strip() == "":
        raise field_error("body", "Une histoire publiée ne peut pas être vide")
    for field, value in changes.items():
        setattr(story, field, value)
    if "body" in changes:
        record_mentions(session, story)
    session.commit()
    return present(session, load_story(session, story.id, user), user)


@router.post("/{story_id}/publish")
def publish_story(
    story_id: int, user: CurrentUser, session: SessionDep
) -> StoryOwnedOut | StoryOut:
    story = load_mine(session, story_id, user)
    if story.published_at is None:
        if not story.body.strip():
            raise field_error("body", "Écris ton histoire avant de la publier")
        if story.character_id is None:
            raise field_error(
                "character_id", "Choisis un personnage pour signer cette histoire"
            )
        # Une réponse encore en brouillon est une nouvelle réponse : l'histoire doit être ouverte.
        if story.reply_to is not None and not story.reply_to.open_to_replies:
            raise field_error(
                "reply_to_id",
                "Cette histoire ne prend plus de réponses : retire le lien pour publier",
            )
        throttle(
            session, "publish", str(user.id), limit=PUBLISH_LIMIT, window=PUBLISH_WINDOW
        )
        story.published_at = datetime.now(UTC)
        session.commit()
    return present(session, load_story(session, story.id, user), user)


@router.post("/{story_id}/unpublish")
def unpublish_story(
    story_id: int, user: CurrentUser, session: SessionDep
) -> StoryOwnedOut | StoryOut:
    story = load_mine(session, story_id, user)
    if story.published_at is not None:
        check_room_for_a_draft(session, user)
    story.published_at = None
    session.commit()
    return present(session, load_story(session, story.id, user), user)


@router.delete("/{story_id}", status_code=204)
def delete_story(story_id: int, user: CurrentUser, session: SessionDep) -> None:
    story = load_story(session, story_id, user)
    if story.user_id != user.id and not can(user, Capability.DELETE_ANY):
        raise HTTPException(status_code=403, detail="Ce n'est pas ton histoire")
    session.delete(story)
    session.commit()


def own_reply(session: Session, story_id: int, reply_id: int, user: User) -> None:
    """Une réponse à une de mes histoires, ou 404."""
    load_mine(session, story_id, user)
    reply = session.get(Story, reply_id)
    if reply is None or reply.reply_to_id != story_id or reply.published_at is None:
        raise HTTPException(status_code=404, detail="Réponse introuvable")


@router.put("/{story_id}/replies/{reply_id}/detached", status_code=204)
def detach_reply(
    story_id: int, reply_id: int, user: CurrentUser, session: SessionDep
) -> None:
    """L'auteur détache une réponse de son histoire (#107) : elle reste en ligne, sur la fiche
    de qui l'a écrite. Personne n'efface le texte d'un autre ; l'autre n'en est pas prévenu."""
    own_reply(session, story_id, reply_id, user)
    if session.get(DetachedReply, (story_id, reply_id)) is None:
        session.add(DetachedReply(origin_id=story_id, reply_id=reply_id))
    session.commit()


@router.delete("/{story_id}/replies/{reply_id}/detached", status_code=204)
def reattach_reply(
    story_id: int, reply_id: int, user: CurrentUser, session: SessionDep
) -> None:
    """Détachée par erreur, ou on a changé d'avis : elle revient, même réponses fermées."""
    own_reply(session, story_id, reply_id, user)
    session.execute(
        delete(DetachedReply).where(
            DetachedReply.origin_id == story_id, DetachedReply.reply_id == reply_id
        )
    )
    session.commit()


@me_router.get("/stories")
def list_my_stories(user: CurrentUser, session: SessionDep) -> MyStories:
    stories = session.scalars(
        select(Story)
        .where(Story.user_id == user.id, Story.kind == "story")
        .options(WITH_CHARACTER)
        .order_by(Story.updated_at.desc(), Story.id.desc())
    )
    return MyStories(items=[MyStorySummary.model_validate(s) for s in stories])


# Retirer d'office tous les liens d'un personnage vers le sien : présents et à venir.
blocks_router = APIRouter(prefix="/characters", tags=["stories"])


def own_block(session: Session, character_id: int, author_id: int, user: User) -> None:
    """Mon personnage, et un autre personnage qui existe, ou 404."""
    if (
        not owns(session, character_id, user)
        or author_id == character_id
        or session.get(Character, author_id) is None
    ):
        raise HTTPException(status_code=404, detail="Personnage introuvable")


def citations_by(character_id: int, author_id: int):
    """Les citations de ce personnage dans ce que signe cet auteur."""
    return and_(
        StoryMention.character_id == character_id,
        StoryMention.story_id.in_(
            select(Story.id).where(Story.character_id == author_id)
        ),
    )


@blocks_router.put("/{character_id}/mention-blocks/{author_id}", status_code=204)
def block_mentions(
    character_id: int, author_id: int, user: CurrentUser, session: SessionDep
) -> None:
    """Plus aucun lien vers mon personnage depuis ce que signe cet auteur, ni maintenant ni
    plus tard. Il n'en est pas prévenu."""
    own_block(session, character_id, author_id, user)
    if session.get(MentionBlock, (character_id, author_id)) is None:
        session.add(MentionBlock(character_id=character_id, author_id=author_id))
    session.execute(
        update(StoryMention)
        .where(citations_by(character_id, author_id), StoryMention.refused_at.is_(None))
        .values(refused_at=datetime.now(UTC))
    )
    session.commit()


@blocks_router.delete("/{character_id}/mention-blocks/{author_id}", status_code=204)
def unblock_mentions(
    character_id: int, author_id: int, user: CurrentUser, session: SessionDep
) -> None:
    """Retiré par erreur : tous les liens de cet auteur reviennent."""
    own_block(session, character_id, author_id, user)
    session.execute(
        delete(MentionBlock).where(
            MentionBlock.character_id == character_id,
            MentionBlock.author_id == author_id,
        )
    )
    session.execute(
        update(StoryMention)
        .where(citations_by(character_id, author_id))
        .values(refused_at=None)
    )
    session.commit()
