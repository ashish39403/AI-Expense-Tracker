"""Persist pending AI expense actions for confirmation.

Revision ID: f31a9c2d4b70
Revises: e71cf22c41b9
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "f31a9c2d4b70"
down_revision: Union[str, Sequence[str], None] = "e71cf22c41b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("ai_messages", sa.Column("action_data", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("ai_messages", "action_data")
