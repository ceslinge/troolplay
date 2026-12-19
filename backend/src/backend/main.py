import logging
import traceback
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from psycopg.errors import NumericValueOutOfRange
from sqlalchemy import text
from sqlalchemy.exc import DataError, SQLAlchemyError

from backend.accounts.export import router as export_router
from backend.accounts.routes import router as accounts_router
from backend.characters.routes import me_router as my_characters_router
from backend.characters.routes import router as characters_router
from backend.config import settings
from backend.db import SessionLocal
from backend.follows.routes import router as follows_router
from backend.home.routes import router as home_router
from backend.ignores.routes import router as ignores_router
from backend.moderation.contests import me_router as my_decisions_router
from backend.moderation.contests import router as contests_router
from backend.moderation.routes import router as reports_router
from backend.moderation.team import router as moderation_router
from backend.players.routes import router as players_router
from backend.previews.routes import router as previews_router
from backend.servers.places import router as places_router
from backend.servers.routes import router as servers_router
from backend.servers.team import router as server_team_router
from backend.stories.routes import blocks_router as mention_blocks_router
from backend.stories.routes import me_router as my_stories_router
from backend.stories.routes import router as stories_router
from backend.stories.traces import router as traces_router
from backend.support.routes import me_router as my_conversations_router
from backend.support.routes import router as conversations_router

app = FastAPI(
    docs_url="/docs" if settings.api_docs else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.api_docs else None,
)

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
# Un enfant du journal du serveur web : mêmes sorties, même format.
logger = logging.getLogger("uvicorn.error.troolplay")
SERVER_ERROR = "Une erreur est survenue de notre côté. Réessaie dans un moment."


OUT_OF_RANGE = "Ce nombre est trop grand."
# Le plus grand entier d'une colonne integer.
INT_MAX = 2**31 - 1


@app.exception_handler(DataError)
async def out_of_range(request: Request, exc: DataError) -> JSONResponse:
    """Un nombre que la base ne peut pas contenir (au-delà de 2 147 483 647) : jamais une panne.
    Dans l'adresse, rien ne porte ce numéro : 404. Dans ce qu'on envoie : une erreur de saisie.
    Le reste remonte comme une vraie erreur serveur."""
    if not isinstance(exc.orig, NumericValueOutOfRange):
        raise exc
    if any(
        str(value).isdigit() and int(value) > INT_MAX
        for value in request.path_params.values()
    ):
        return JSONResponse({"detail": "Introuvable"}, status_code=404)
    return JSONResponse({"detail": OUT_OF_RANGE}, status_code=422)


@app.middleware("http")
async def check_origin(request: Request, call_next):
    """Contre le CSRF : une requête qui modifie doit venir du site lui-même.

    Un navigateur envoie toujours l'en-tête Origin sur ces requêtes. Sans lui,
    ce n'est pas un navigateur (un test, curl…), et il n'a pas de cookie à voler.
    """
    origin = request.headers.get("origin")
    if (
        request.method in UNSAFE_METHODS
        and origin is not None
        and origin not in settings.allowed_origins
    ):
        return JSONResponse({"detail": "Origine refusée"}, status_code=403)
    return await call_next(request)


def where(exc: BaseException) -> str:
    """Où l'erreur s'est produite : les fichiers, lignes et fonctions, du plus profond au plus
    haut. Pas le message : il peut citer une adresse, un texte, une valeur de la requête."""
    frames = traceback.extract_tb(exc.__traceback__)[-8:]
    return " < ".join(
        f"{Path(f.filename).name}:{f.lineno} {f.name}" for f in reversed(frames)
    )


@app.middleware("http")
async def log_server_errors(request: Request, call_next):
    """Une erreur imprévue (#61) : la personne reçoit une réponse claire, et le journal dit
    quoi et où, sans aucune donnée personnelle. Ni le message de l'erreur, ni la requête : seuls
    la méthode, le chemin de la route, le type d'erreur et ses lignes."""
    try:
        return await call_next(request)
    # Le dernier filet : tout ce qu'aucune route n'a prévu, par définition.
    except Exception as exc:  # noqa: BLE001
        route = getattr(request.scope.get("route"), "path", request.url.path)
        logger.error(
            "Erreur serveur %s %s : %s (%s)",
            request.method,
            route,
            type(exc).__name__,
            where(exc),
        )
        return JSONResponse({"detail": SERVER_ERROR}, status_code=500)


app.include_router(accounts_router)
app.include_router(home_router)
app.include_router(characters_router)
app.include_router(my_characters_router)
app.include_router(servers_router)
app.include_router(places_router)
app.include_router(stories_router)
app.include_router(my_stories_router)
app.include_router(traces_router)
app.include_router(mention_blocks_router)
app.include_router(players_router)
app.include_router(reports_router)
app.include_router(moderation_router)
app.include_router(server_team_router)
app.include_router(my_decisions_router)
app.include_router(contests_router)
app.include_router(my_conversations_router)
app.include_router(export_router)
app.include_router(previews_router)
app.include_router(conversations_router)
app.include_router(ignores_router)
app.include_router(follows_router)


@app.get("/health")
def health() -> JSONResponse:
    """Pour la surveillance extérieure (#61) : le site répond, et sa base aussi."""
    try:
        with SessionLocal() as session:
            session.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError) as exc:
        logger.error("Base injoignable : %s (%s)", type(exc).__name__, where(exc))
        return JSONResponse({"status": "base injoignable"}, status_code=503)
    return JSONResponse({"status": "ok"})
