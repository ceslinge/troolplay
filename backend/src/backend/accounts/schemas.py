from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

# La règle d'un nouveau mot de passe, partagée par l'inscription et les changements.
NewPassword = Annotated[str, Field(min_length=10, max_length=128)]


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class MeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    email: str
    role: str
    created_at: datetime
    capabilities: list[str]
    # Pas encore confirmée : le site invite à le faire, et sait ce qui reste fermé (#200).
    verified: bool
    # Suspendu : le site ne montre que la décision et de quoi la contester (#141).
    suspended: bool = False
    # Sans date de fin, la suspension est définitive.
    suspended_until: datetime | None = None
    # « Montrer mes personnages ensemble » et le pseudo qui va avec (#201).
    show_together: bool = False
    pseudo: str | None = None


class SignupIn(BaseModel):
    email: EmailStr
    password: NewPassword
    accept_rules: Literal[True]
    age_confirmed: Literal[True]


class TokenIn(BaseModel):
    token: str = Field(max_length=100)


class EmailIn(BaseModel):
    email: EmailStr


class Message(BaseModel):
    detail: str


class VerifyPreview(BaseModel):
    """Ce qu'un lien de confirmation confirme : de quoi reconnaître son compte, ou pas."""

    email: str
    created_at: datetime
    # Les fiches déjà épinglées sur ce compte : quelqu'un d'autre a pu le créer avec cette adresse.
    characters: list[str]


class PasswordResetOut(BaseModel):
    """Une adresse jamais confirmée, reprise par le mot de passe oublié : les fiches qui
    étaient déjà là, à vérifier. Vide pour un compte déjà confirmé."""

    earlier_characters: list[str]


class PasswordResetIn(BaseModel):
    token: str = Field(max_length=100)
    password: NewPassword


class PasswordChangeIn(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: NewPassword


class AccountDeletionIn(BaseModel):
    password: str = Field(max_length=128)
