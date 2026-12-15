"""Ne pas garder plus longtemps que nécessaire les traces laissées en se servant du site.

Connexions ratées (adresse tapée et IP), compteurs anti-abus (IP à l'inscription, adresse
pour « mot de passe oublié »…) : 30 jours, comme les journaux du serveur (page de
confidentialité). Les sessions expirées ne servent plus à rien : effacées aussi.

Un compte qui n'a jamais confirmé son adresse (#200) est rappelé au bout de 5 jours,
puis effacé à 7, avec ses fiches : personne d'autre ne les a jamais vues.

Effacé au passage, à chaque connexion et à chaque action limitée : pas de tâche planifiée.
"""

from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from backend.accounts.models import LoginFailure, ThrottleEvent, User, UserSession

# Bien au-delà de la plus longue fenêtre d'une limite (un jour) : rien d'utile ne se perd.
KEEP_TRACES = timedelta(days=30)


def forget_old_traces(session: Session) -> None:
    now = datetime.now(UTC)
    cutoff = now - KEEP_TRACES
    session.execute(delete(ThrottleEvent).where(ThrottleEvent.created_at < cutoff))
    session.execute(delete(LoginFailure).where(LoginFailure.created_at < cutoff))
    session.execute(delete(UserSession).where(UserSession.expires_at < now))


def erase_account(session: Session, user: User) -> None:
    """Un compte, et tout ce qui le désigne encore."""
    email = user.email.lower()
    user_id = user.id
    # La base supprime en cascade ses personnages, leurs lieux, ses sessions et ses liens.
    session.delete(user)
    # L'adresse reste aussi dans les traces des limites : on les efface avec le compte.
    session.execute(delete(LoginFailure).where(LoginFailure.email == email))
    session.execute(delete(ThrottleEvent).where(ThrottleEvent.key == email))
    # Les limites comptées par compte (histoires, signalements) partent avec lui.
    session.execute(delete(ThrottleEvent).where(ThrottleEvent.key == str(user_id)))


REMIND_UNVERIFIED = timedelta(days=5)
KEEP_UNVERIFIED = timedelta(days=7)


def forget_unverified_accounts(session: Session) -> list[User]:
    """Efface les comptes jamais confirmés depuis 7 jours. Renvoie ceux à rappeler une fois :
    5 jours passés, pas encore rappelés. Ils sont notés comme rappelés."""
    now = datetime.now(UTC)
    unconfirmed = User.email_verified_at.is_(None)
    for user in session.scalars(
        select(User).where(unconfirmed, User.created_at < now - KEEP_UNVERIFIED)
    ):
        erase_account(session, user)
    to_remind = list(
        session.scalars(
            select(User).where(
                unconfirmed,
                User.created_at < now - REMIND_UNVERIFIED,
                User.verify_reminded_at.is_(None),
            )
        )
    )
    for user in to_remind:
        user.verify_reminded_at = now
    return to_remind
