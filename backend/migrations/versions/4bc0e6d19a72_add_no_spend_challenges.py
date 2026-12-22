"""Add user-scoped no-spend challenges and daily check-ins.

Revision ID: 4bc0e6d19a72
Revises: f31a9c2d4b70
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "4bc0e6d19a72"
down_revision: Union[str, Sequence[str], None] = "f31a9c2d4b70"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "no_spend_challenges",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("duration_days", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("duration_days IN (3, 7, 14)", name="ck_no_spend_challenge_duration"),
        sa.CheckConstraint("status IN ('active', 'completed', 'cancelled')", name="ck_no_spend_challenge_status"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_no_spend_challenges_status"), "no_spend_challenges", ["status"], unique=False)
    op.create_index(op.f("ix_no_spend_challenges_user_id"), "no_spend_challenges", ["user_id"], unique=False)

    op.create_table(
        "no_spend_check_ins",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("challenge_id", sa.Integer(), nullable=False),
        sa.Column("checkin_date", sa.Date(), nullable=False),
        sa.Column("result", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("result IN ('no_spend', 'spent')", name="ck_no_spend_checkin_result"),
        sa.ForeignKeyConstraint(["challenge_id"], ["no_spend_challenges.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("challenge_id", "checkin_date", name="uq_no_spend_checkin_day"),
    )
    op.create_index(op.f("ix_no_spend_check_ins_challenge_id"), "no_spend_check_ins", ["challenge_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_no_spend_check_ins_challenge_id"), table_name="no_spend_check_ins")
    op.drop_table("no_spend_check_ins")
    op.drop_index(op.f("ix_no_spend_challenges_user_id"), table_name="no_spend_challenges")
    op.drop_index(op.f("ix_no_spend_challenges_status"), table_name="no_spend_challenges")
    op.drop_table("no_spend_challenges")
