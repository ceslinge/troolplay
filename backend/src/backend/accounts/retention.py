"""Ne pas garder plus longtemps que nécessaire les traces laissées en se servant du site.

Connexions ratées (adresse tapée et IP), compteurs anti-abus (IP à l'inscription, adresse
pour « mot de passe oublié »…) : 30 jours, comme les journaux du serveur (page de
confidentialité). Les sessions expirées ne servent plus à rien : effacées aussi.

Effacé au passage, à chaque connexion et à chaque action limitée : pas de tâche planifiée.
"""

from datetime import UTC, datetime, timedelta

from sqlalchemy import delete
from sqlalchemy.orm import Session

from backend.accounts.models import LoginFailure, ThrottleEvent, UserSession

# Bien au-delà de la plus longue fenêtre d'une limite (un jour) : rien d'utile ne se perd.
KEEP_TRACES = timedelta(days=30)


def forget_old_traces(session: Session) -> None:
    now = datetime.now(UTC)
    cutoff = now - KEEP_TRACES
    session.execute(delete(ThrottleEvent).where(ThrottleEvent.created_at < cutoff))
    session.execute(delete(LoginFailure).where(LoginFailure.created_at < cutoff))
    session.execute(delete(UserSession).where(UserSession.expires_at < now))
