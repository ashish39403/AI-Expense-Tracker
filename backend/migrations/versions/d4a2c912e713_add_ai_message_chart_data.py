"""Store expense chart data with assistant messages.

Revision ID: d4a2c912e713
Revises: b72e82154ac1
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "d4a2c912e713"
down_revision: Union[str, Sequence[str], None] = "b72e82154ac1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("ai_messages", sa.Column("chart_data", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("ai_messages", "chart_data")
