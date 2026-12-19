import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
)

from backend.characters.classes import CharacterClass
from backend.characters.schemas import CharacterSummary, no_duplicates
from backend.characters.seals import SealEmblem, SealForm, SealWax
from backend.fields import filled
from backend.servers.schemas import ServerOut
from backend.stories.mentions import plain

Warning = Literal[
    "violence",
    "death",
    "torture",
    "sexual_themes",
    "abuse",
    "self_harm",
    "addiction",
    "phobia",
]

# Les règles des champs, écrites une fois (docs/api.md, « Champs et limites »).
Title = filled(1, 120)
Body = Annotated[str, Field(max_length=50_000)]
Warnings = Annotated[list[Warning], AfterValidator(no_duplicates)]
Note = Annotated[str | None, Field(max_length=200)]
AuthorNote = Annotated[str | None, Field(max_length=1000)]

EXCERPT_LENGTH = 200
# La mise en forme du site (*italique*, **gras**), retirée des extraits : coupé à 200 caractères,
# un « **gras » pourrait perdre sa fermeture.
FORMATTING = re.compile(r"\*\*(?=\S)(.+?)(?<=\S)\*\*|\*(?=\S)(.+?)(?<=\S)\*")
# Une lecture tranquille, à peu près.
WORDS_PER_MINUTE = 230


class StoryCharacter(BaseModel):
    """Le personnage qui signe, tel qu'une histoire le présente."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    gender: str
    class_: CharacterClass | None = Field(serialization_alias="class")
    avatar: str | None
    seal_wax: SealWax | None
    seal_form: SealForm | None
    seal_emblem: SealEmblem | None
    server: ServerOut | None


class ReplyTarget(BaseModel):
    """L'histoire à laquelle une autre répond (#107) : de quoi la nommer et y mener."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    character: StoryCharacter | None


class StoryFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title | None = None
    body: Body | None = None
    content_warnings: Warnings | None = None
    content_note: Note = None
    author_note: AuthorNote = None
    # Répondre par une histoire (#107) : celle à laquelle on répond, ou null pour retirer le lien.
    reply_to_id: int | None = None
    open_to_replies: bool | None = None


class StoryCreate(StoryFields):
    character_id: int
    title: Title
    body: Body = ""
    content_warnings: Warnings = []
    open_to_replies: bool = True


class StoryUpdate(StoryFields):
    character_id: int | None = None


class StorySummary(BaseModel):
    """Ce qu'une liste montre d'une histoire."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    character: StoryCharacter | None
    content_warnings: list[str]
    content_note: str | None
    published_at: datetime | None
    body: str = Field(exclude=True)
    # Dans « Cité dans », pour le seul propriétaire du personnage : il a retiré ce lien, ou
    # tous ceux de celui qui signe (#198, revue de sécurité du 16 décembre).
    link_removed: bool = False
    author_blocked: bool = False
    # Répondre par une histoire (#107) : à quoi elle répond, et combien lui répondent.
    reply_to: ReplyTarget | None = Field(None, validation_alias="shown_reply_to")
    replies: int = Field(0, validation_alias="reply_count")

    @computed_field
    def reading_minutes(self) -> int:
        return max(1, round(len(self.body.split()) / WORDS_PER_MINUTE))

    @computed_field
    def excerpt(self) -> str | None:
        # Une histoire avertie ne se dévoile pas avant qu'on choisisse de la lire.
        if self.content_warnings:
            return None
        text = " ".join(plain(self.body).split())
        text = FORMATTING.sub(lambda m: m.group(1) or m.group(2), text)
        text = FORMATTING.sub(
            lambda m: m.group(1) or m.group(2), text
        )  # le gras qui contenait de l'italique
        if len(text) <= EXCERPT_LENGTH:
            return text
        return text[:EXCERPT_LENGTH].rsplit(" ", 1)[0] + "…"


class StoryList(BaseModel):
    items: list[StorySummary]
    total: int


class MyStorySummary(StorySummary):
    """Le résumé, tel que son auteur le voit : brouillons et masquage compris."""

    updated_at: datetime
    hidden_at: datetime | None = Field(exclude=True)

    @computed_field
    def published(self) -> bool:
        return self.published_at is not None

    @computed_field
    def hidden(self) -> bool:
        return self.hidden_at is not None


class MyStories(BaseModel):
    items: list[MyStorySummary]


class StoryOut(BaseModel):
    """L'histoire complète. Une trace se lit aussi ainsi : sans titre."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    kind: str
    title: str | None
    body: str
    character: StoryCharacter | None
    content_warnings: list[str]
    content_note: str | None
    author_note: str | None
    published_at: datetime | None
    updated_at: datetime
    is_mine: bool = False
    # Gardée par ce lecteur, et lui seul le sait (#136).
    kept: bool = False
    # Les personnages cités que ce lecteur peut voir (#130) : les autres restent du texte.
    mentions: list[CharacterSummary] = []
    # Répondre par une histoire (#107).
    reply_to: ReplyTarget | None = Field(None, validation_alias="shown_reply_to")
    open_to_replies: bool = True
    replies: list[StorySummary] = []
    # Pour son seul auteur : les réponses qu'il a détachées, pour les rattacher.
    detached_replies: list[StorySummary] = []

    @computed_field
    def published(self) -> bool:
        return self.published_at is not None


class StoryOwnedOut(StoryOut):
    """Pour son auteur et la modération : on sait aussi si elle est masquée."""

    hidden_at: datetime | None = Field(exclude=True)

    @computed_field
    def hidden(self) -> bool:
        return self.hidden_at is not None
