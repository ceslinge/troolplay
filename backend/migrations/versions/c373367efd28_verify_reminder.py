"""verify reminder

Un compte jamais confirmé est rappelé une fois avant d'être effacé (#200).

Revision ID: c373367efd28
Revises: 8e64049ca373
Create Date: 2026-12-15 15:03:34.758099

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c373367efd28"
down_revision: str | Sequence[str] | None = "8e64049ca373"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("verify_reminded_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "verify_reminded_at")
