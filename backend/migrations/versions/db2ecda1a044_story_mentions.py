"""story mentions (#130), and the link a cited owner can take back

Revision ID: db2ecda1a044
Revises: c373367efd28
Create Date: 2026-12-15 17:39:48.905293

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "db2ecda1a044"
down_revision: str | Sequence[str] | None = "c373367efd28"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "story_mentions",
        sa.Column("story_id", sa.Integer(), nullable=False),
        sa.Column("character_id", sa.Integer(), nullable=False),
        sa.Column("refused_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["character_id"],
            ["characters.id"],
            name=op.f("fk_story_mentions_character_id_characters"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["story_id"],
            ["stories.id"],
            name=op.f("fk_story_mentions_story_id_stories"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint(
            "story_id", "character_id", name=op.f("pk_story_mentions")
        ),
    )
    op.create_index(
        op.f("ix_story_mentions_character_id"),
        "story_mentions",
        ["character_id"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_story_mentions_character_id"), table_name="story_mentions")
    op.drop_table("story_mentions")
