"""report a pseudo, and the team takes it back (#201)

Revision ID: c7e0e8138a5b
Revises: f104ff77e23f
Create Date: 2026-12-16 15:45:57.601842

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

OLD_ACTIONS = (
    "decide",
    "hide",
    "unhide",
    "suspend",
    "reinstate",
    "revoke_reporting",
    "restore_reporting",
    "set_role",
    "auto_hide",
    "add_server",
    "rename_server",
    "close_server",
    "reopen_server",
    "answer_contest",
)
NEW_ACTIONS = OLD_ACTIONS + ("clear_pseudo", "restore_pseudo")


def in_list(actions: tuple[str, ...]) -> str:
    return "action IN (" + ", ".join(f"'{a}'" for a in actions) + ")"


# revision identifiers, used by Alembic.
revision: str = "c7e0e8138a5b"
down_revision: str | Sequence[str] | None = "f104ff77e23f"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("reports", sa.Column("target_user_id", sa.Integer(), nullable=True))
    op.create_index(
        op.f("ix_reports_target_user_id"), "reports", ["target_user_id"], unique=False
    )
    op.create_foreign_key(
        op.f("fk_reports_target_user_id_users"),
        "reports",
        "users",
        ["target_user_id"],
        ["id"],
        ondelete="SET NULL",
    )
    # Une cible au plus : un personnage, une histoire, ou un joueur.
    op.drop_constraint(op.f("ck_reports_one_target"), "reports", type_="check")
    op.create_check_constraint(
        "one_target",
        "reports",
        "num_nonnulls(target_character_id, target_story_id, target_user_id) <= 1",
    )
    op.drop_constraint(
        op.f("ck_moderation_actions_action"), "moderation_actions", type_="check"
    )
    op.create_check_constraint("action", "moderation_actions", in_list(NEW_ACTIONS))


def downgrade() -> None:
    """Downgrade schema. Les signalements de pseudo et leurs lignes au journal partent."""
    op.execute("DELETE FROM reports WHERE target_user_id IS NOT NULL")
    op.execute(
        "DELETE FROM moderation_actions WHERE action IN ('clear_pseudo', 'restore_pseudo')"
    )
    op.drop_constraint(
        op.f("ck_moderation_actions_action"), "moderation_actions", type_="check"
    )
    op.create_check_constraint("action", "moderation_actions", in_list(OLD_ACTIONS))
    op.drop_constraint(op.f("ck_reports_one_target"), "reports", type_="check")
    op.create_check_constraint(
        "one_target",
        "reports",
        "target_character_id IS NULL OR target_story_id IS NULL",
    )
    op.drop_constraint(
        op.f("fk_reports_target_user_id_users"), "reports", type_="foreignkey"
    )
    op.drop_index(op.f("ix_reports_target_user_id"), table_name="reports")
    op.drop_column("reports", "target_user_id")
