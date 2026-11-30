"""ivoire instead of encre

Des cires plus vives, pour que l'emblème pressé se lise. L'Encre, où un creux noir se perdait
dans la cire noire, devient l'Ivoire : le noir est réservé au sceau de l'équipe (#171).
Les sceaux à l'Encre passent à l'Ivoire.

Revision ID: 8e64049ca373
Revises: ac0bf908b226
Create Date: 2026-11-30 11:27:22.603403

"""

from collections.abc import Sequence

from alembic import op

revision: str = "8e64049ca373"
down_revision: str | Sequence[str] | None = "ac0bf908b226"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OTHERS = (
    "sang", "mousse", "nuit", "prune", "miel", "ardoise",
    "rouille", "lagon", "or", "grenat", "jade",
)  # fmt: skip


def replace(old: str, new: str) -> None:
    values = ", ".join(f"'{w}'" for w in (*OTHERS, new))
    op.drop_constraint(op.f("ck_characters_seal_wax"), "characters", type_="check")
    op.execute(f"UPDATE characters SET seal_wax = '{new}' WHERE seal_wax = '{old}'")
    op.create_check_constraint(
        op.f("ck_characters_seal_wax"), "characters", f"seal_wax IN ({values})"
    )


def upgrade() -> None:
    replace("encre", "ivoire")


def downgrade() -> None:
    replace("ivoire", "encre")
