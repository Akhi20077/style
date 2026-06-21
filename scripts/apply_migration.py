#!/usr/bin/env python3
"""Apply a Supabase SQL migration file when DATABASE_URL is available."""

from __future__ import annotations

import os
import sys


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: DATABASE_URL=postgresql://... python scripts/apply_migration.py <sql-file>")
        return 1

    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        print("Set DATABASE_URL to your Supabase Postgres connection string.")
        return 1

    sql_path = sys.argv[1]
    with open(sql_path, encoding="utf-8") as handle:
        sql = handle.read()

    try:
        import psycopg2
    except ImportError as exc:
        raise SystemExit("Install psycopg2-binary: pip install psycopg2-binary") from exc

    conn = psycopg2.connect(database_url)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute(sql)
    finally:
        conn.close()

    print(f"Applied {sql_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
