from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.fields import filled

Reason = Literal[
    "off_topic",
    "disrespect",
    "hate",
    "explicit",
    "personal_info",
    "impersonation",
    "spam",
    "illegal",
    "other",
]
# Un joueur se signale pour son pseudo (#201), désigné par ce pseudo côté public.
Target = Literal["character", "story", "player"]
Decision = Literal["founded", "no_action", "abusive"]
Duration = Literal["day", "week", "month", "forever"]

# Une raison écrite, toujours : la charte le promet à la personne concernée.
Why = filled(3, 1000)


class ReportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target: Target
    # Une fiche ou une histoire, par son numéro ; un joueur, par son pseudo.
    target_id: int | None = None
    target_pseudo: Annotated[str | None, Field(max_length=60)] = None
    reason: Reason
    details: Annotated[str | None, Field(max_length=1000)] = None

    @model_validator(mode="after")
    def one_way_to_name_it(self) -> "ReportIn":
        if self.target == "player" and not (self.target_pseudo or "").strip():
            raise ValueError("Indique le pseudo du joueur")
        if self.target != "player" and self.target_id is None:
            raise ValueError("Indique le numéro du contenu")
        return self

    @model_validator(mode="after")
    def explain_other(self) -> "ReportIn":
        # « Autre » ne dit rien à l'équipe : il faut quelques mots.
        if self.reason == "other" and not (self.details or "").strip():
            raise ValueError("Dis en quelques mots ce qui pose problème")
        return self


# Ce que l'équipe envoie.


class WhyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: Why


class DecideIn(WhyIn):
    decision: Decision


class SuspendIn(WhyIn):
    duration: Duration


class ReportingIn(WhyIn):
    allowed: bool


class RoleIn(WhyIn):
    role: Literal["user", "moderator", "admin"]


class LookupIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: filled(3, 254)


class AccountRef(BaseModel):
    id: int


# Ce que l'équipe lit. Jamais d'adresse email : un compte s'y désigne par son numéro.


class ReporterOut(BaseModel):
    """Qui signale, et comment ses signalements ont été jugés jusqu'ici."""

    id: int | None
    reports_sent: int
    founded: int
    abusive: int
    reporting_revoked: bool


class ReportOut(BaseModel):
    id: int
    reason: str
    details: str | None
    created_at: datetime
    decision: str | None
    handled_at: datetime | None
    reporter: ReporterOut
    # Ouvert par le site (un doublon de nom en jeu), pas par un membre.
    automatic: bool = False
    # Le contenu tel qu'on le lisait au moment du signalement, effacé une fois tranché.
    snapshot: dict | None


class CaseSummary(BaseModel):
    """Un dossier : tous les signalements d'un même contenu."""

    target: Target
    target_id: int
    label: str
    exists: bool
    hidden: bool
    # Caché par le masquage automatique, en attendant qu'un modérateur regarde.
    auto_hidden: bool = False
    open_reports: int
    total_reports: int
    reasons: dict[str, int]
    last_reported_at: datetime


class CaseList(BaseModel):
    items: list[CaseSummary]
    total: int


class TeamCharacter(BaseModel):
    id: int
    name: str
    server: str | None
    hidden: bool


class TeamAccount(BaseModel):
    """Un compte vu par l'équipe : le seul endroit où l'on voit qui joue quoi."""

    id: int
    role: str
    created_at: datetime
    verified: bool
    suspended: bool
    banned_until: datetime | None
    reporting_revoked: bool
    characters: list[TeamCharacter]
    reports_received: int
    reports_sent: int
    # Son pseudo de joueur (#201), s'il en a un : l'équipe peut le retirer.
    pseudo: str | None = None


class TeamContent(BaseModel):
    """Une fiche ou une histoire vue par l'équipe, depuis sa page : à qui elle est, où elle en est."""

    target: Target
    target_id: int
    hidden: bool
    owner: TeamAccount | None
    open_reports: int


class TeamMember(BaseModel):
    """Un membre de l'équipe, pour la page des rôles."""

    id: int
    role: str
    characters: list[str]
    suspended: bool


class TeamList(BaseModel):
    items: list[TeamMember]


class CaseDetail(CaseSummary):
    owner: TeamAccount | None
    reports: list[ReportOut]


class JournalEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_id: int | None
    action: str
    target_user_id: int | None
    target_character_id: int | None
    target_story_id: int | None
    target_server_id: int | None
    # Son nom actuel : un id ne parle à personne.
    target_server_name: str | None = None
    detail: str | None
    reason: str
    created_at: datetime


class Journal(BaseModel):
    items: list[JournalEntry]
    total: int


# Les contestations (#141).


class ContestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: filled(10, 2000)


class ContestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    body: str
    created_at: datetime
    answer: str | None
    outcome: Literal["upheld", "lifted"] | None
    answered_at: datetime | None


class MyDecision(BaseModel):
    """Une décision qui me vise, telle que je la vois : sans le nom de qui l'a prise."""

    id: int
    action: str
    detail: str | None
    reason: str
    created_at: datetime
    target_character_id: int | None
    target_story_id: int | None
    # Le nom de la fiche ou le titre de l'histoire, s'ils existent encore.
    target_name: str | None
    contest: ContestOut | None


class MyDecisions(BaseModel):
    items: list[MyDecision]


class AnswerIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: filled(3, 2000)
    outcome: Literal["upheld", "lifted"]


class TeamContest(ContestOut):
    id: int
    contester_id: int | None
    decision: JournalEntry
    target_name: str | None
    # Pour qu'une autre personne relise, si possible (affiché, pas imposé).
    decided_by_me: bool


class TeamContests(BaseModel):
    items: list[TeamContest]
    total: int
