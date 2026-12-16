"""player page: show your characters together, by choice (#201)

Revision ID: f104ff77e23f
Revises: 685a89e1256c
Create Date: 2026-12-16 15:22:08.884722

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f104ff77e23f"
down_revision: str | Sequence[str] | None = "685a89e1256c"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "characters",
        sa.Column(
            "apart", sa.Boolean(), server_default=sa.text("false"), nullable=False
        ),
    )
    op.add_column("users", sa.Column("pseudo", sa.String(length=30), nullable=True))
    op.add_column("users", sa.Column("pseudo_key", sa.String(length=30), nullable=True))
    op.add_column(
        "users",
        sa.Column(
            "show_together",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.create_index("uq_users_pseudo_key", "users", ["pseudo_key"], unique=True)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("uq_users_pseudo_key", table_name="users")
    op.drop_column("users", "show_together")
    op.drop_column("users", "pseudo_key")
    op.drop_column("users", "pseudo")
    op.drop_column("characters", "apart")
