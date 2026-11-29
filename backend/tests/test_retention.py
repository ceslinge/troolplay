"""Les traces laissées en se servant du site ne restent pas plus de 30 jours (confidentialité)."""

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.accounts.models import LoginFailure, ThrottleEvent, User, UserSession
from backend.accounts.security import token_hash

LONG_AGO = datetime.now(UTC) - timedelta(days=31)
RECENTLY = datetime.now(UTC) - timedelta(days=2)


def count(session: Session, model, **where) -> int:
    query = select(func.count()).select_from(model)
    for column, value in where.items():
        query = query.where(getattr(model, column) == value)
    return session.scalar(query)


def leave_traces(session: Session, member: User) -> None:
    for when, tag in ((LONG_AGO, "vieille"), (RECENTLY, "récente")):
        session.add(
            LoginFailure(email=f"{tag}@example.com", ip="203.0.113.7", created_at=when)
        )
        session.add(ThrottleEvent(action="signup", key=f"{tag}-ip", created_at=when))
    session.add(
        UserSession(
            user_id=member.id,
            token_hash=token_hash("expirée"),
            created_at=LONG_AGO,
            last_seen_at=LONG_AGO,
            expires_at=LONG_AGO + timedelta(days=30) - timedelta(days=2),
        )
    )
    session.flush()


def test_a_login_forgets_old_traces(
    session: Session, client: TestClient, member: User, member_password: str
) -> None:
    leave_traces(session, member)

    client.post("/session", json={"email": member.email, "password": member_password})

    assert count(session, LoginFailure, email="vieille@example.com") == 0
    assert count(session, ThrottleEvent, key="vieille-ip") == 0
    assert count(session, UserSession, token_hash=token_hash("expirée")) == 0
    # Ce qui sert encore reste.
    assert count(session, LoginFailure, email="récente@example.com") == 1
    assert count(session, ThrottleEvent, key="récente-ip") == 1


def test_a_limited_action_forgets_them_too(
    session: Session, client: TestClient, member: User
) -> None:
    leave_traces(session, member)

    client.post("/password/forgot", json={"email": "quelquun@example.com"})

    assert count(session, ThrottleEvent, key="vieille-ip") == 0
    assert count(session, ThrottleEvent, key="récente-ip") == 1
