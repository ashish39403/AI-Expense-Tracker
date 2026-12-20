"""Add editable profile fields to users.

Revision ID: e71cf22c41b9
Revises: d4a2c912e713
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "e71cf22c41b9"
down_revision: Union[str, Sequence[str], None] = "d4a2c912e713"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("display_name", sa.String(length=80), nullable=True))
    op.add_column("users", sa.Column("avatar_url", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "avatar_url")
    op.drop_column("users", "display_name")
