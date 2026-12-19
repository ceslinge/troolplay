"""Suivre un personnage ou un joueur, garder une histoire (#136).

Tout est privé : personne ne sait qui suit qui, ni combien le suivent ; une histoire gardée
est un marque-page, pas un « j'aime ». Seul celui qui suit voit ses suivis.
"""

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, selectinload

from backend.accounts.models import User
from backend.accounts.sessions import CurrentUser
from backend.characters.models import Character
from backend.characters.routes import load_character
from backend.characters.schemas import CharacterSummary
from backend.db import Base, SessionDep
from backend.errors import field_error
from backend.follows.filters import followed_by
from backend.follows.models import FollowedCharacter, FollowedPlayer, KeptStory
from backend.ignores.filters import how_ignored, not_ignored
from backend.ignores.models import IgnoredCharacter, IgnoredPlayer
from backend.players.filters import showing_players
from backend.players.routes import key_of, public_player
from backend.stories.models import Story
from backend.stories.routes import WITH_CHARACTER, load_story
from backend.stories.schemas import StorySummary

router = APIRouter(prefix="/me", tags=["follows"])

# Large : personne ne suit 500 personnages pour lire, seulement pour abuser.
MAX_EACH = 500
FEED_STORIES = 3
FEED_CHARACTERS = 12


class FollowedPlayerOut(BaseModel):
    pseudo: str
    # Combien de ses personnages on suit par lui, ceux qu'il montre aujourd'hui.
    characters: int


class FollowedOut(BaseModel):
    characters: list[CharacterSummary]
    players: list[FollowedPlayerOut]


class KeptOut(BaseModel):
    items: list[StorySummary]


class Marks(BaseModel):
    """De quoi marquer les cartes d'une liste : les personnages suivis, d'une façon ou d'une
    autre, et les histoires gardées."""

    characters: list[int]
    stories: list[int]


class Feed(BaseModel):
    """Le bloc « Ceux que tu suis » de l'accueil."""

    characters: list[CharacterSummary]
    stories: list[StorySummary]


def check_room(session: Session, model: type[Base], user: User, what: str) -> None:
    count = session.scalar(
        select(func.count()).select_from(model).where(model.user_id == user.id)
    )
    if (count or 0) >= MAX_EACH:
        raise field_error(
            "id", f"{MAX_EACH} {what} au plus : retires-en un pour faire de la place."
        )


def add(session: Session, model: type[Base], user: User, what: str, **key: int) -> None:
    """Ajouter un suivi ou un marque-page. Le refaire ne change rien, même au plafond."""
    if session.get(model, (user.id, *key.values())) is None:
        check_room(session, model, user, what)
        session.execute(
            insert(model).values(user_id=user.id, **key).on_conflict_do_nothing()
        )


def visible_stories():
    """Les histoires qu'une liste peut montrer : publiées, pas masquées, et signées d'un
    personnage visible (ou de personne, si le personnage a été supprimé depuis)."""
    return (
        Story.kind == "story",
        Story.published_at.is_not(None),
        Story.hidden_at.is_(None),
        or_(Story.character_id.is_(None), Character.public),
    )


@router.put("/followed/characters/{character_id}", status_code=204)
def follow_character(
    character_id: int, user: CurrentUser, session: SessionDep
) -> Response:
    """Suivre un personnage. Il quitte alors les ignorés : on ne suit pas ce qu'on fuit."""
    character = load_character(session, character_id, user)
    if character.user_id == user.id:
        raise field_error("id", "On ne suit pas ses propres personnages")
    if how_ignored(session, user, character) == "player":
        raise field_error("id", "Tu ignores son joueur : ne plus l'ignorer d'abord")
    add(
        session,
        FollowedCharacter,
        user,
        "personnages suivis",
        character_id=character.id,
    )
    session.execute(
        delete(IgnoredCharacter).where(
            IgnoredCharacter.user_id == user.id,
            IgnoredCharacter.character_id == character.id,
        )
    )
    session.commit()
    return Response(status_code=204)


@router.delete("/followed/characters/{character_id}", status_code=204)
def unfollow_character(
    character_id: int, user: CurrentUser, session: SessionDep
) -> Response:
    session.execute(
        delete(FollowedCharacter).where(
            FollowedCharacter.user_id == user.id,
            FollowedCharacter.character_id == character_id,
        )
    )
    session.commit()
    return Response(status_code=204)


@router.put("/followed/players/{pseudo}", status_code=204)
def follow_player(pseudo: str, user: CurrentUser, session: SessionDep) -> Response:
    """Suivre un joueur qui montre ses personnages ensemble : tous, et ceux à venir."""
    player = public_player(session, pseudo)
    if player.id == user.id:
        raise field_error("id", "On ne se suit pas soi-même")
    add(session, FollowedPlayer, user, "joueurs suivis", player_id=player.id)
    # On ne suit pas ce qu'on fuit : il quitte les ignorés (#241).
    session.execute(
        delete(IgnoredPlayer).where(
            IgnoredPlayer.user_id == user.id, IgnoredPlayer.player_id == player.id
        )
    )
    session.commit()
    return Response(status_code=204)


@router.delete("/followed/players/{pseudo}", status_code=204)
def unfollow_player(pseudo: str, user: CurrentUser, session: SessionDep) -> Response:
    """Ne plus suivre ce joueur. Même s'il ne se montre plus : ce n'est pas lui qui décide
    qu'on cesse de le suivre, mais on ne dit pas s'il existe."""
    session.execute(
        delete(FollowedPlayer).where(
            FollowedPlayer.user_id == user.id,
            FollowedPlayer.player_id.in_(
                select(User.id).where(User.pseudo_key == key_of(pseudo))
            ),
        )
    )
    session.commit()
    return Response(status_code=204)


@router.get("/followed")
def list_followed(user: CurrentUser, session: SessionDep) -> FollowedOut:
    """Ceux que je suis, les derniers suivis d'abord. Un joueur qui ne se montre plus n'y est
    pas : rien ne dit ce qu'il est devenu."""
    characters = session.scalars(
        select(Character)
        .join(FollowedCharacter, FollowedCharacter.character_id == Character.id)
        .where(FollowedCharacter.user_id == user.id, Character.public)
        .options(selectinload(Character.server))
        .order_by(FollowedCharacter.created_at.desc(), Character.id)
    )
    shown = select(func.count(Character.id)).where(
        Character.user_id == User.id,
        Character.public,
        Character.apart.is_(False),
        not_ignored(user),
    )
    players = session.execute(
        select(User.pseudo, shown.scalar_subquery())
        .join(FollowedPlayer, FollowedPlayer.player_id == User.id)
        .where(FollowedPlayer.user_id == user.id, showing_players())
        .order_by(FollowedPlayer.created_at.desc(), User.id)
    )
    return FollowedOut(
        characters=[CharacterSummary.model_validate(c) for c in characters],
        players=[
            FollowedPlayerOut(pseudo=pseudo, characters=count)
            for pseudo, count in players
        ],
    )


@router.put("/kept/{story_id}", status_code=204)
def keep_story(story_id: int, user: CurrentUser, session: SessionDep) -> Response:
    """Garder une histoire publiée, pour la relire. Pas un brouillon, ni une trace."""
    story = load_story(session, story_id, user)
    if story.kind != "story" or story.published_at is None:
        raise HTTPException(status_code=404, detail="Histoire introuvable")
    add(session, KeptStory, user, "histoires gardées", story_id=story.id)
    session.commit()
    return Response(status_code=204)


@router.delete("/kept/{story_id}", status_code=204)
def unkeep_story(story_id: int, user: CurrentUser, session: SessionDep) -> Response:
    session.execute(
        delete(KeptStory).where(
            KeptStory.user_id == user.id, KeptStory.story_id == story_id
        )
    )
    session.commit()
    return Response(status_code=204)


@router.get("/kept")
def list_kept(user: CurrentUser, session: SessionDep) -> KeptOut:
    """Mes histoires gardées, la dernière gardée d'abord. Une histoire retirée ou masquée
    depuis n'y est plus ; elle revient si elle revient."""
    stories = session.scalars(
        select(Story)
        .join(KeptStory, KeptStory.story_id == Story.id)
        .outerjoin(Character, Character.id == Story.character_id)
        .where(KeptStory.user_id == user.id, *visible_stories())
        .options(WITH_CHARACTER)
        .order_by(KeptStory.created_at.desc(), Story.id)
    )
    return KeptOut(items=[StorySummary.model_validate(s) for s in stories])


@router.get("/marks")
def marks(user: CurrentUser, session: SessionDep) -> Marks:
    followed = session.scalars(
        select(Character.id).where(followed_by(user), Character.public)
    )
    kept = session.scalars(
        select(KeptStory.story_id).where(KeptStory.user_id == user.id)
    )
    return Marks(characters=sorted(followed), stories=sorted(kept))


@router.get("/feed")
def feed(user: CurrentUser, session: SessionDep) -> Feed:
    """Ceux que je suis, du plus récemment actif au moins, et leurs dernières histoires."""
    visible = (followed_by(user), Character.public)
    latest = (
        select(func.max(Story.published_at))
        .where(
            Story.character_id == Character.id,
            Story.kind == "story",
            Story.published_at.is_not(None),
            Story.hidden_at.is_(None),
        )
        .scalar_subquery()
    )
    characters = session.scalars(
        select(Character)
        .where(*visible)
        .options(selectinload(Character.server))
        .order_by(func.coalesce(latest, Character.updated_at).desc(), Character.id)
        .limit(FEED_CHARACTERS)
    )
    stories = session.scalars(
        select(Story)
        .join(Character, Character.id == Story.character_id)
        .where(*visible, *visible_stories())
        .options(WITH_CHARACTER)
        .order_by(Story.published_at.desc(), Story.id.desc())
        .limit(FEED_STORIES)
    )
    return Feed(
        characters=[CharacterSummary.model_validate(c) for c in characters],
        stories=[StorySummary.model_validate(s) for s in stories],
    )
