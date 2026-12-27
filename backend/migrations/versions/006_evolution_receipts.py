"""Include confirmed evolutions in the per-trainer receipt ledger."""
from alembic import op
from sqlalchemy import text

revision = "006"
down_revision = "005"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        """
        ALTER TABLE trainer_transactions
        DROP CONSTRAINT trainer_transactions_kind_check,
        ADD CONSTRAINT trainer_transactions_kind_check
        CHECK (kind IN ('checkout','sale','evolution'))
        """
    )


def downgrade():
    # Enforce the old rule for new writes without deleting historical receipts
    # or freeing their request IDs for reuse after a rollback.
    op.execute(
        """
        ALTER TABLE trainer_transactions
        DROP CONSTRAINT trainer_transactions_kind_check,
        ADD CONSTRAINT trainer_transactions_kind_check
        CHECK (kind IN ('checkout','sale')) NOT VALID
        """
    )
    if not op.get_bind().scalar(
        text("SELECT 1 FROM trainer_transactions WHERE kind='evolution' LIMIT 1")
    ):
        op.execute(
            "ALTER TABLE trainer_transactions VALIDATE CONSTRAINT trainer_transactions_kind_check"
        )
