"""Ouvrir, retrouver et fermer les sessions."""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from backend.accounts.models import User, UserSession
from backend.accounts.security import new_token, token_hash
from backend.config import settings
from backend.db import SessionDep

COOKIE_NAME = "session"
SESSION_LIFETIME = timedelta(days=30)
# On ne prolonge pas la session à chaque requête, seulement une fois par jour :
# ça évite une écriture en base à chaque page vue.
REFRESH_AFTER = timedelta(days=1)


def open_session(session: Session, user: User, response: Response) -> None:
    token = new_token()
    now = datetime.now(UTC)
    session.add(
        UserSession(
            user_id=user.id,
            token_hash=token_hash(token),
            last_seen_at=now,
            expires_at=now + SESSION_LIFETIME,
        )
    )
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=int(SESSION_LIFETIME.total_seconds()),
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def close_session(session: Session, token: str | None, response: Response) -> None:
    if token:
        session.execute(
            delete(UserSession).where(UserSession.token_hash == token_hash(token))
        )
    response.delete_cookie(
        COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def close_all_sessions(
    session: Session, user: User, keep_token: str | None = None
) -> None:
    """Déconnecte le compte partout, sauf de la session qu'on garde."""
    query = delete(UserSession).where(UserSession.user_id == user.id)
    if keep_token:
        query = query.where(UserSession.token_hash != token_hash(keep_token))
    session.execute(query)


def find_user(session: Session, token: str | None) -> User:
    """Le compte de cette session, suspendu ou non, ou 401."""
    if not token:
        raise HTTPException(status_code=401, detail="Il faut être connecté")
    now = datetime.now(UTC)
    found = session.execute(
        select(UserSession, User)
        .join(User, User.id == UserSession.user_id)
        .where(
            UserSession.token_hash == token_hash(token), UserSession.expires_at > now
        )
    ).one_or_none()
    if found is None:
        raise HTTPException(status_code=401, detail="Il faut être connecté")
    user_session, user = found
    if now - user_session.last_seen_at > REFRESH_AFTER:
        user_session.last_seen_at = now
        user_session.expires_at = now + SESSION_LIFETIME
        session.commit()
    return user


UNVERIFIED = "Confirme d'abord ton adresse : le lien est dans ta boîte mail"


def newcomer_user(
    session: SessionDep,
    token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None,
) -> User:
    """La personne connectée, même si elle n'a pas encore confirmé son adresse (#200).

    Réservé à ce qu'un nouveau venu peut faire avant : ses fiches, que lui seul voit, et
    son compte. tests/test_unverified.py tient la liste. Un compte suspendu reste dehors.
    """
    user = find_user(session, token)
    if user.suspended():
        raise HTTPException(status_code=401, detail="Il faut être connecté")
    return user


def current_user(
    session: SessionDep,
    token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None,
) -> User:
    """La personne connectée, adresse confirmée, ou 401 (403 si l'adresse attend encore).

    À utiliser dans toute route qui l'exige. Un compte suspendu n'est pas connecté ici :
    toutes les routes lui restent fermées.
    """
    user = newcomer_user(session, token)
    if user.email_verified_at is None:
        raise HTTPException(status_code=403, detail=UNVERIFIED)
    return user


def session_user(
    session: SessionDep,
    token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None,
) -> User:
    """La personne connectée, même suspendue (#141).

    Réservé à ce qu'un compte suspendu doit pouvoir faire : se voir, se déconnecter,
    lire les décisions qui le visent, les contester, et récupérer ses données. tests/test_suspended.py tient la liste.
    """
    return find_user(session, token)


CurrentUser = Annotated[User, Depends(current_user)]
NewcomerUser = Annotated[User, Depends(newcomer_user)]
SessionUser = Annotated[User, Depends(session_user)]


def optional_user(
    session: SessionDep,
    token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None,
) -> User | None:
    """La personne connectée, ou None pour un visiteur. Ne refuse jamais.

    Un nouveau venu y est reconnu : il voit ses propres fiches, que personne d'autre ne voit.
    """
    if not token:
        return None
    try:
        return newcomer_user(session, token)
    except HTTPException:
        return None


OptionalUser = Annotated[User | None, Depends(optional_user)]
