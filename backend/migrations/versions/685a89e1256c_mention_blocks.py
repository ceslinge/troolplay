"""mention blocks: take back every link from one character

Revision ID: 685a89e1256c
Revises: 1f7a7643adff
Create Date: 2026-12-16 14:48:26.779761

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "685a89e1256c"
down_revision: str | Sequence[str] | None = "1f7a7643adff"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "mention_blocks",
        sa.Column("character_id", sa.Integer(), nullable=False),
        sa.Column("author_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["author_id"],
            ["characters.id"],
            name=op.f("fk_mention_blocks_author_id_characters"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["character_id"],
            ["characters.id"],
            name=op.f("fk_mention_blocks_character_id_characters"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint(
            "character_id", "author_id", name=op.f("pk_mention_blocks")
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table("mention_blocks")
