"""Start existing and newly purchased companions at their original battle level."""
from alembic import op

revision = "005"
down_revision = "004"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        "ALTER TABLE trainer_collection ADD COLUMN level smallint NOT NULL "
        "DEFAULT 50 CHECK (level BETWEEN 50 AND 56)"
    )


def downgrade():
    op.execute("ALTER TABLE trainer_collection DROP COLUMN level")
