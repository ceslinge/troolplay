"""mention links can be taken back

Revision ID: d3d33f95f934
Revises: db2ecda1a044
Create Date: 2026-12-15 18:02:45.305521

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d3d33f95f934"
down_revision: str | Sequence[str] | None = "db2ecda1a044"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "story_mentions",
        sa.Column("refused_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("story_mentions", "refused_at")
