"""Restore only the classroom scenario and clear its test receipts."""

import psycopg

from .catalog import DSN, ROOT, replace

if __name__ == "__main__":
    with psycopg.connect(DSN) as conn:
        replace(conn, "demo", ROOT / "data/demo.json")
        conn.execute("DELETE FROM corrections WHERE dataset='demo'")
