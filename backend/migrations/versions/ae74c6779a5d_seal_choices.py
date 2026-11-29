"""seal choices

Le sceau devient une cire et une forme choisies dans une liste (#93). L'ancien champ
`seal`, du texte libre que le site n'a jamais rempli, disparaît.

Revision ID: ae74c6779a5d
Revises: c879186098ef
Create Date: 2026-11-29 21:38:53.899190

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "ae74c6779a5d"
down_revision: str | Sequence[str] | None = "c879186098ef"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Recopiées ici : une migration ne doit pas changer si la liste du code change.
WAXES = (
    "sang", "mousse", "nuit", "prune", "miel", "ardoise",
    "rouille", "lagon", "or", "grenat", "jade", "encre",
)  # fmt: skip
FORMS = ("ronde", "navette", "ecu")


def one_of(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN (" + ", ".join(f"'{v}'" for v in values) + ")"


def upgrade() -> None:
    op.add_column(
        "characters", sa.Column("seal_wax", sa.String(length=10), nullable=True)
    )
    op.add_column(
        "characters", sa.Column("seal_form", sa.String(length=10), nullable=True)
    )
    op.create_check_constraint(
        op.f("ck_characters_seal_wax"), "characters", one_of("seal_wax", WAXES)
    )
    op.create_check_constraint(
        op.f("ck_characters_seal_form"), "characters", one_of("seal_form", FORMS)
    )
    op.drop_column("characters", "seal")


def downgrade() -> None:
    op.add_column(
        "characters",
        sa.Column("seal", sa.VARCHAR(length=40), autoincrement=False, nullable=True),
    )
    op.drop_column("characters", "seal_form")
    op.drop_column("characters", "seal_wax")
