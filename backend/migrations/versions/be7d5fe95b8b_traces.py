"""traces (#198): a story can be a short trace, with no title

Revision ID: be7d5fe95b8b
Revises: d3d33f95f934
Create Date: 2026-12-16 10:04:36.211979

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "be7d5fe95b8b"
down_revision: str | Sequence[str] | None = "d3d33f95f934"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "stories",
        sa.Column("kind", sa.String(length=10), server_default="story", nullable=False),
    )
    op.alter_column(
        "stories", "title", existing_type=sa.VARCHAR(length=120), nullable=True
    )
    op.create_check_constraint("kind", "stories", "kind IN ('story', 'trace')")
    # Une histoire a un titre ; une trace n'en a pas, et tient en 500 caractères.
    op.drop_constraint(op.f("ck_stories_title_length"), "stories", type_="check")
    op.create_check_constraint(
        "title_length",
        "stories",
        "(kind = 'story' AND char_length(title) >= 1)"
        " OR (kind = 'trace' AND title IS NULL)",
    )
    op.create_check_constraint(
        "trace_length", "stories", "kind = 'story' OR char_length(body) <= 500"
    )


def downgrade() -> None:
    """Downgrade schema. Les traces partent : sans titre, elles ne tiendraient plus."""
    op.execute("DELETE FROM stories WHERE kind = 'trace'")
    op.drop_constraint(op.f("ck_stories_trace_length"), "stories", type_="check")
    op.drop_constraint(op.f("ck_stories_title_length"), "stories", type_="check")
    op.drop_constraint(op.f("ck_stories_kind"), "stories", type_="check")
    op.create_check_constraint("title_length", "stories", "char_length(title) >= 1")
    op.alter_column(
        "stories", "title", existing_type=sa.VARCHAR(length=120), nullable=False
    )
    op.drop_column("stories", "kind")
