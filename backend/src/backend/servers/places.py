"""« Qui traîne ici ? » : les lieux d'un serveur, ou de tous, et les personnages qui ont l'habitude d'y être."""

from collections import Counter, defaultdict
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.accounts.sessions import OptionalUser
from backend.characters.models import Character, CharacterHangout
from backend.characters.schemas import CharacterSummary, Period
from backend.db import SessionDep
from backend.ignores.filters import not_ignored
from backend.servers.models import GameServer
from backend.servers.schemas import ServerOut

router = APIRouter(tags=["servers"])


class Regular(BaseModel):
    character: CharacterSummary
    habits: str | None


class Place(BaseModel):
    # Une même taverne sur deux serveurs, ce sont deux lieux : on n'y croise pas les mêmes gens.
    server: ServerOut
    area: str
    x: int
    y: int
    label: str | None
    regulars: list[Regular]


class PlaceList(BaseModel):
    items: list[Place]


@router.get("/places")
def list_places(
    session: SessionDep,
    viewer: OptionalUser,
    # Sans serveur : tous, pour qu'un nouveau venu voie le panneau vivre.
    server_id: int | None = None,
    day: Annotated[int | None, Query(ge=1, le=7)] = None,
    period: Period | None = None,
) -> PlaceList:
    if server_id is not None and session.get(GameServer, server_id) is None:
        raise HTTPException(status_code=404, detail="Serveur introuvable")

    query = (
        select(CharacterHangout, Character)
        .join(Character, Character.id == CharacterHangout.character_id)
        .where(
            Character.public,
            Character.inactive_at.is_(None),
            not_ignored(viewer),
        )
        .options(selectinload(Character.server))
        .order_by(Character.name, Character.id)
    )
    if server_id is not None:
        query = query.where(Character.server_id == server_id)
    if day is not None:
        query = query.where(Character.play_days.contains([day]))
    if period is not None:
        query = query.where(Character.play_periods.contains([period]))

    # Un même lieu peut porter un nom un peu différent d'une fiche à l'autre :
    # on le reconnaît à son serveur, sa zone et ses coordonnées, et on garde le nom le plus donné.
    Key = tuple[int, str, int, int]
    regulars: dict[Key, list[Regular]] = defaultdict(list)
    labels: dict[Key, Counter[str]] = defaultdict(Counter)
    areas: dict[Key, str] = {}
    servers: dict[Key, GameServer] = {}
    for hangout, character in session.execute(query):
        # Sans serveur, une fiche n'a pas de lieu où la croiser.
        if character.server is None:
            continue
        key = (character.server.id, hangout.area.strip().lower(), hangout.x, hangout.y)
        areas.setdefault(key, hangout.area.strip())
        servers.setdefault(key, character.server)
        if hangout.label:
            labels[key][hangout.label.strip()] += 1
        regulars[key].append(
            Regular(
                character=CharacterSummary.model_validate(character),
                habits=hangout.habits,
            )
        )

    places = [
        Place(
            server=ServerOut.model_validate(servers[key]),
            area=areas[key],
            x=key[2],
            y=key[3],
            label=labels[key].most_common(1)[0][0] if labels[key] else None,
            regulars=people,
        )
        for key, people in regulars.items()
    ]
    # Les lieux les plus fréquentés d'abord.
    places.sort(key=lambda p: (-len(p.regulars), (p.label or p.area).lower()))
    return PlaceList(items=places)
