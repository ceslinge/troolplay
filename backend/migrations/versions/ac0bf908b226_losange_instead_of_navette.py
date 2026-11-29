"""losange instead of navette

La forme en navette se distinguait mal de la ronde en petit : le losange la remplace (#171).
Les sceaux en navette passent en losange ; personne ne perd le sien.

Revision ID: ac0bf908b226
Revises: 26f004dd1517
Create Date: 2026-11-30 00:47:56.430723

"""

from collections.abc import Sequence

from alembic import op

revision: str = "ac0bf908b226"
down_revision: str | Sequence[str] | None = "26f004dd1517"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def replace(old: str, new: str) -> None:
    op.drop_constraint(op.f("ck_characters_seal_form"), "characters", type_="check")
    op.execute(f"UPDATE characters SET seal_form = '{new}' WHERE seal_form = '{old}'")
    op.create_check_constraint(
        op.f("ck_characters_seal_form"),
        "characters",
        f"seal_form IN ('ronde', '{new}', 'ecu')",
    )


def upgrade() -> None:
    replace("navette", "losange")


def downgrade() -> None:
    replace("losange", "navette")
