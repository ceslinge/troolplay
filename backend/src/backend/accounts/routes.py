from datetime import UTC, datetime, timedelta
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Cookie,
    HTTPException,
    Request,
    Response,
)
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from backend.accounts import emails
from backend.accounts.models import LoginFailure, User
from backend.accounts.retention import (
    erase_account,
    forget_old_traces,
    forget_unverified_accounts,
)
from backend.accounts.roles import capabilities
from backend.accounts.schemas import (
    AccountDeletionIn,
    EmailIn,
    LoginIn,
    MeOut,
    Message,
    PasswordChangeIn,
    PasswordResetIn,
    PasswordResetOut,
    SignupIn,
    TokenIn,
    VerifyPreview,
)
from backend.accounts.security import hash_password, verify_password
from backend.accounts.sessions import (
    COOKIE_NAME,
    NewcomerUser,
    SessionUser,
    close_all_sessions,
    close_session,
    open_session,
)
from backend.accounts.throttle import throttle
from backend.accounts.tokens import find_token, issue_token, use_token
from backend.characters.models import Character
from backend.config import settings
from backend.db import SessionDep
from backend.errors import field_error

PARIS = ZoneInfo("Europe/Paris")

router = APIRouter(tags=["accounts"])

FAILURE_WINDOW = timedelta(minutes=15)
MAX_FAILURES_PER_EMAIL = 5
MAX_FAILURES_PER_IP = 20
WRONG_CREDENTIALS = "Email ou mot de passe incorrect"


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "inconnue"


def find_user(session: Session, email: str) -> User | None:
    return session.scalars(
        select(User).where(func.lower(User.email) == email.lower())
    ).one_or_none()


@router.post("/session", status_code=204)
def log_in(
    credentials: LoginIn,
    request: Request,
    response: Response,
    session: SessionDep,
    background: BackgroundTasks,
) -> None:
    forget_old_traces(session)
    email = credentials.email.lower()
    ip = client_ip(request)
    since = datetime.now(UTC) - FAILURE_WINDOW

    by_email = func.count().filter(LoginFailure.email == email)
    by_ip = func.count().filter(LoginFailure.ip == ip)
    failures_by_email, failures_by_ip = session.execute(
        select(by_email, by_ip).where(
            LoginFailure.created_at > since,
            or_(LoginFailure.email == email, LoginFailure.ip == ip),
        )
    ).one()
    if (
        failures_by_email >= MAX_FAILURES_PER_EMAIL
        or failures_by_ip >= MAX_FAILURES_PER_IP
    ):
        raise HTTPException(
            status_code=429,
            detail="Trop d'essais. Réessaie dans un quart d'heure.",
            headers={"Retry-After": str(int(FAILURE_WINDOW.total_seconds()))},
        )

    user = session.scalars(
        select(User).where(func.lower(User.email) == email)
    ).one_or_none()
    if not verify_password(credentials.password, user.password_hash if user else None):
        session.add(LoginFailure(email=email, ip=ip))
        session.commit()
        raise HTTPException(status_code=401, detail=WRONG_CREDENTIALS)

    # Une adresse pas encore confirmée entre quand même (#200) : current_user lui ferme
    # tout ce qui n'est pas ses fiches et son compte. Un compte suspendu se connecte quand même, pour lire la décision et la contester
    # (#141) : current_user lui ferme toutes les autres routes.

    session.execute(delete(LoginFailure).where(LoginFailure.email == email))
    open_session(session, user, response)
    tidy_unverified(session, background)
    session.commit()


@router.delete("/session", status_code=204)
def log_out(
    response: Response,
    session: SessionDep,
    token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None,
) -> None:
    close_session(session, token, response)
    session.commit()


@router.get("/me")
def read_me(user: SessionUser) -> MeOut:
    suspended = user.suspended()
    return MeOut(
        email=user.email,
        role=user.role,
        created_at=user.created_at,
        # Pour que le site montre les bons boutons. Chaque route revérifie de son côté.
        capabilities=sorted(capabilities(user)),
        verified=user.email_verified_at is not None,
        suspended=suspended,
        suspended_until=user.banned_until if suspended else None,
        show_together=user.show_together,
        pseudo=user.pseudo,
    )


RESEND_SENT = (
    "Si cette adresse attend sa vérification, un nouveau lien vient de partir."
)
ALREADY_TAKEN = (
    "Cette adresse a déjà un compte : connecte-toi, ou retrouve ton mot de passe."
)


def verify_link(token: str) -> str:
    return f"{settings.site_url}/verifier?jeton={token}"


def verification_email(token: str) -> tuple[str, str]:
    return (
        "Bienvenue sur le panneau : confirme ton adresse",
        (
            "Ton compte est prêt. Pour que tes fiches apparaissent sur le panneau, "
            f"confirme ton adresse en ouvrant ce lien dans les 24 heures :\n\n{verify_link(token)}\n\n"
            "Si tu n'as rien demandé, ignore ce message : le compte s'effacera de lui-même."
        ),
    )


def reminder_email(token: str) -> tuple[str, str]:
    return (
        "Ton compte attend toujours ta confirmation",
        (
            "Tu as créé un compte sur le panneau il y a cinq jours, mais ton adresse n'est "
            "pas encore confirmée. Sans confirmation, le compte et ses fiches seront effacés "
            "dans deux jours.\n\n"
            f"Pour les garder, ouvre ce lien dans les 24 heures :\n\n{verify_link(token)}\n\n"
            "Si tu ne veux plus de ce compte, ne fais rien."
        ),
    )


def tidy_unverified(session: Session, background: BackgroundTasks) -> None:
    """Au passage, les comptes jamais confirmés : rappelés, puis effacés.

    Seulement sur une réponse réussie : une route qui échoue n'exécute pas ses tâches de
    fond, et le rappel, noté comme envoyé, ne partirait jamais.
    """
    for user in forget_unverified_accounts(session):
        token = issue_token(session, user, "verify")
        background.add_task(emails.send_email, user.email, *reminder_email(token))


@router.post("/accounts", status_code=201)
def sign_up(
    data: SignupIn,
    request: Request,
    response: Response,
    session: SessionDep,
    background: BackgroundTasks,
) -> None:
    """Un compte, connecté tout de suite (#200). L'adresse se confirme ensuite : d'ici là,
    on ne fait que ses fiches, que personne d'autre ne voit.

    On dit si l'adresse est déjà prise : c'est le prix d'un compte prêt sans attendre le
    mail (docs/security.md, risques acceptés). La limite par IP freine qui voudrait tester
    des adresses en série.
    """
    throttle(session, "signup", client_ip(request), limit=5, window=timedelta(hours=1))
    if find_user(session, data.email) is not None:
        # La tentative compte dans la limite, même refusée.
        session.commit()
        raise field_error("email", ALREADY_TAKEN)
    user = User(email=data.email.lower(), password_hash=hash_password(data.password))
    session.add(user)
    session.flush()
    token = issue_token(session, user, "verify")
    open_session(session, user, response)
    tidy_unverified(session, background)
    session.commit()
    background.add_task(emails.send_email, user.email, *verification_email(token))


def own_characters(session: Session, user: User) -> list[str]:
    return list(
        session.scalars(
            select(Character.name)
            .where(Character.user_id == user.id)
            .order_by(Character.created_at, Character.id)
        )
    )


@router.post("/accounts/verify/check")
def check_verification(data: TokenIn, session: SessionDep) -> VerifyPreview:
    """Ce que le lien confirme, sans rien confirmer encore : quelqu'un a pu s'inscrire avec
    cette adresse, et la personne qui reçoit le mail doit pouvoir le reconnaître."""
    found = find_token(session, data.token, "verify")
    user = session.get(User, found.user_id) if found else None
    if user is None:
        raise HTTPException(status_code=400, detail="Ce lien n'est plus valable")
    return VerifyPreview(
        email=user.email,
        created_at=user.created_at,
        characters=own_characters(session, user),
    )


@router.post("/accounts/verify/refuse", status_code=204)
def refuse_verification(data: TokenIn, session: SessionDep) -> None:
    """« Ce n'est pas moi » : le compte créé avec cette adresse s'efface, ses fiches avec.
    Un compte déjà confirmé ne s'efface pas par un lien : le mot de passe oublié le rend."""
    user = use_token(session, data.token, "verify")
    if user is None:
        raise HTTPException(status_code=400, detail="Ce lien n'est plus valable")
    if user.email_verified_at is not None:
        raise HTTPException(
            status_code=409,
            detail="Ce compte est déjà confirmé : pour le reprendre, passe par le mot de passe oublié.",
        )
    erase_account(session, user)
    session.commit()


@router.post("/accounts/verify", status_code=204)
def verify_email(data: TokenIn, session: SessionDep) -> None:
    user = use_token(session, data.token, "verify")
    if user is None:
        raise HTTPException(status_code=400, detail="Ce lien n'est plus valable")
    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(UTC)
    session.commit()


@router.post("/accounts/verify/resend", status_code=202)
def resend_verification(
    data: EmailIn, session: SessionDep, background: BackgroundTasks
) -> Message:
    email = data.email.lower()
    throttle(session, "resend", email, limit=3, window=timedelta(hours=1))
    # Et pas plus de 5 par jour : on ne fait pas d'une adresse la cible d'une pluie de mails.
    throttle(session, "resend-day", email, limit=5, window=timedelta(days=1))
    user = find_user(session, email)
    if user is not None and user.email_verified_at is None:
        token = issue_token(session, user, "verify")
        session.commit()
        background.add_task(emails.send_email, user.email, *verification_email(token))
    else:
        session.commit()
    return Message(detail=RESEND_SENT)


FORGOT_SENT = "Si cette adresse a un compte, un lien pour changer de mot de passe vient de partir."


@router.post("/password/forgot", status_code=202)
def forgot_password(
    data: EmailIn, session: SessionDep, background: BackgroundTasks
) -> Message:
    email = data.email.lower()
    throttle(session, "forgot", email, limit=3, window=timedelta(hours=1))
    user = find_user(session, email)
    if user is not None and not user.suspended():
        token = issue_token(session, user, "reset")
        session.commit()
        link = f"{settings.site_url}/mot-de-passe?jeton={token}"
        background.add_task(
            emails.send_email,
            user.email,
            "Changer ton mot de passe",
            "Pour choisir un nouveau mot de passe, ouvre ce lien dans l'heure :\n\n"
            f"{link}\n\n"
            "Si tu n'as rien demandé, ignore ce message : ton mot de passe ne change pas.",
        )
    else:
        session.commit()
    return Message(detail=FORGOT_SENT)


@router.post("/password/reset")
def reset_password(data: PasswordResetIn, session: SessionDep) -> PasswordResetOut:
    user = use_token(session, data.token, "reset")
    if user is None:
        raise HTTPException(status_code=400, detail="Ce lien n'est plus valable")
    user.password_hash = hash_password(data.password)
    # Le lien est arrivé dans sa boîte : l'adresse est donc bien la sienne. Mais quelqu'un
    # d'autre a pu créer le compte avec : les fiches déjà là sont à vérifier.
    earlier: list[str] = []
    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(UTC)
        earlier = own_characters(session, user)
    # Si quelqu'un d'autre était connecté, il ne l'est plus.
    close_all_sessions(session, user)
    session.commit()
    return PasswordResetOut(earlier_characters=earlier)


@router.patch("/me/password", status_code=204)
def change_password(
    data: PasswordChangeIn,
    user: NewcomerUser,
    session: SessionDep,
    token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None,
) -> None:
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status_code=403, detail="Mot de passe actuel incorrect")
    user.password_hash = hash_password(data.new_password)
    close_all_sessions(session, user, keep_token=token)
    session.commit()


@router.delete("/me", status_code=204)
def delete_account(
    data: AccountDeletionIn,
    user: NewcomerUser,
    response: Response,
    session: SessionDep,
    token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None,
) -> None:
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=403, detail="Mot de passe incorrect")
    erase_account(session, user)
    close_session(session, token, response)
    session.commit()
