"""seal emblem

Ce qui est gravé dans le sceau (#169) : un emblème (classes, nations et symboles,
éléments, créatures), ou NULL pour l'initiale.

Revision ID: 26f004dd1517
Revises: ae74c6779a5d
Create Date: 2026-11-29 23:09:18.744605

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "26f004dd1517"
down_revision: str | Sequence[str] | None = "ae74c6779a5d"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Recopiées ici : une migration ne doit pas changer si la liste du code change.
EMBLEMS = (
    "feca", "osamodas", "enutrof", "sram", "xelor", "ecaflip", "eniripsa", "iop",
    "cra", "sadida", "sacrieur", "pandawa", "roublard", "zobal", "steamer",
    "eliotrope", "huppermage", "ouginak", "forgelance", "bellaphone",
    "amakna", "bonta", "brakmar", "sufokia", "kama", "dofus",
    "eau", "feu", "air", "terre",
    "trool", "tofu", "arakne", "dragoeuf",
)  # fmt: skip


def upgrade() -> None:
    op.add_column(
        "characters", sa.Column("seal_emblem", sa.String(length=20), nullable=True)
    )
    values = ", ".join(f"'{e}'" for e in EMBLEMS)
    op.create_check_constraint(
        op.f("ck_characters_seal_emblem"), "characters", f"seal_emblem IN ({values})"
    )


def downgrade() -> None:
    op.drop_column("characters", "seal_emblem")
