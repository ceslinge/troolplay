"""character title (#216)

Revision ID: 1f7a7643adff
Revises: be7d5fe95b8b
Create Date: 2026-12-16 12:24:20.125666

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "1f7a7643adff"
down_revision: str | Sequence[str] | None = "be7d5fe95b8b"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("characters", sa.Column("title", sa.String(length=60), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("characters", "title")
