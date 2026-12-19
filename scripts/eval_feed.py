#!/usr/bin/env python3
"""Offline evaluation of the Discover feed (leave-one-out on saves).

For each user with enough saves, hide one save, build their feed from
everything else, and check whether the hidden save (or something that looks
like it) comes back. This calls the real get_personalized_feed SQL and copies
the app's board building (lib/recommendations.ts, lib/boardAssembly.ts), so it
measures what the user would actually see.

Nothing is changed: every test runs in a transaction that is rolled back.

Compare a candidate feed before deploying it by passing a migration with
--with. It is loaded inside the same rolled-back transaction:

    DATABASE_URL=postgresql://... python3 scripts/eval_feed.py
    DATABASE_URL=postgresql://... python3 scripts/eval_feed.py \\
        --with supabase/migrations/003_feed_slots_and_hides.sql

DATABASE_URL: Supabase Dashboard -> Connect -> Session pooler connection string.
Requires: pip install psycopg2-binary
"""

from __future__ import annotations

import argparse
import os
import re
import statistics
import sys
from dataclasses import dataclass, field

# Mirrors of app constants -------------------------------------------------
BOARD_SIZE = 8  # useMoodboard BOARD_SIZE
RPC_LIMIT = 60  # recommendations.ts DISCOVER_PRODUCT_LIMIT (first load, nothing seen yet)
MMR_POOL_SIZE = 80  # recommendations.ts MMR_POOL_SIZE
MIN_POOL_AFTER_SEEN = 24  # recommendations.ts MIN_POOL_AFTER_SEEN
MAX_PER_BRAND = 3  # boardAssembly.ts
MAX_PER_CATEGORY = 2  # boardAssembly.ts
BOARDS_SIMULATED = 3  # first load + 2 refreshes


@dataclass
class Product:
    id: str
    brand: str
    category: str
    valid: bool


@dataclass
class Result:
    hit_board: list[float] = field(default_factory=list)
    hit_3_boards: list[float] = field(default_factory=list)
    hit_pool: list[float] = field(default_factory=list)
    closest_board: list[float] = field(default_factory=list)
    closest_board_anon: list[float] = field(default_factory=list)
    on_taste_board: list[float] = field(default_factory=list)
    near_hidden_board: list[float] = field(default_factory=list)
    fallbacks: int = 0


# Board building (ported from the app) --------------------------------------


def assemble_board(pool: list[Product], exclude: set[str]) -> list[Product]:
    """lib/boardAssembly.ts assembleDiverseBoard; pool is already sorted by score."""
    eligible = [p for p in pool if p.id not in exclude]
    picked: list[Product] = []
    brands: dict[str, int] = {}
    cats: dict[str, int] = {}
    for p in eligible:
        if len(picked) >= BOARD_SIZE:
            break
        if brands.get(p.brand, 0) >= MAX_PER_BRAND:
            continue
        if cats.get(p.category, 0) >= MAX_PER_CATEGORY:
            continue
        picked.append(p)
        brands[p.brand] = brands.get(p.brand, 0) + 1
        cats[p.category] = cats.get(p.category, 0) + 1
    if len(picked) < BOARD_SIZE:
        picked_ids = {p.id for p in picked}
        for p in eligible:
            if len(picked) >= BOARD_SIZE:
                break
            if p.id in picked_ids or brands.get(p.brand, 0) >= MAX_PER_BRAND:
                continue
            picked.append(p)
            picked_ids.add(p.id)
            brands[p.brand] = brands.get(p.brand, 0) + 1
    return picked


def load_products(cur, ids: list[str]) -> dict[str, Product]:
    if not ids:
        return {}
    cur.execute(
        """
        SELECT p.id::text, p.is_active, p.image_url, p.images, p.tags, p.category, b.name
        FROM public.products p
        LEFT JOIN public.brands b ON b.id = p.brand_id
        WHERE p.id = ANY(%s::uuid[])
        """,
        (ids,),
    )
    out: dict[str, Product] = {}
    for pid, active, image_url, images, tags, category, brand in cur.fetchall():
        has_image = bool(image_url and str(image_url).strip()) or any(
            isinstance(img, dict) and str(img.get("src") or "").strip() for img in (images or [])
        )
        tag_list = tags if tags else ([category.lower()] if category else [])
        primary = (tag_list[0] if tag_list else "").lower().strip() or "other"
        out[pid] = Product(pid, brand or "Unknown", primary, bool(active) and has_image)
    return out


def app_pool(cur, ranked: list[tuple[str, float]], user_id: str) -> tuple[list[Product], bool]:
    """lib/recommendations.ts fetchPersonalizedProducts on a first load."""
    if len(ranked) < MIN_POOL_AFTER_SEEN:
        # fetchCatalogFallback: newest products, unsaved.
        cur.execute(
            """
            SELECT p.id::text FROM public.products p
            WHERE p.is_active AND NOT EXISTS (
              SELECT 1 FROM public.saved_items si WHERE si.user_id = %s AND si.product_id = p.id)
            ORDER BY p.created_at DESC LIMIT 200
            """,
            (user_id,),
        )
        ids = [r[0] for r in cur.fetchall()]
        products = load_products(cur, ids)
        return [products[i] for i in ids if i in products and products[i].valid][:RPC_LIMIT], True

    top = [pid for pid, _ in ranked[:MMR_POOL_SIZE]]
    scores = dict(ranked)
    products = load_products(cur, top)
    pool = [products[i] for i in top if i in products and products[i].valid]
    pool.sort(key=lambda p: scores.get(p.id, 0), reverse=True)
    return pool[:RPC_LIMIT], False


# Database helpers -----------------------------------------------------------


def run_feed(cur, user_id: str | None, seed: float) -> list[tuple[str, float]]:
    cur.execute("SAVEPOINT feed")
    try:
        cur.execute("SELECT setseed(%s)", (seed,))
        cur.execute(
            "SELECT product_id::text, score FROM public.get_personalized_feed(%s, NULL, %s, %s)",
            (user_id, RPC_LIMIT, BOARD_SIZE),
        )
        return [(pid, float(score)) for pid, score in cur.fetchall()]
    finally:
        # The feed creates ON COMMIT DROP temp tables; undo them so it can run again.
        cur.execute("ROLLBACK TO SAVEPOINT feed")


def closest_similarity(cur, target: str, ids: list[str]) -> float | None:
    if not ids:
        return None
    cur.execute(
        """
        SELECT MAX(1 - (a.embedding <=> t.embedding))
        FROM public.product_embeddings a, public.product_embeddings t
        WHERE t.product_id = %s AND a.product_id = ANY(%s::uuid[])
        """,
        (target, ids),
    )
    value = cur.fetchone()[0]
    return float(value) if value is not None else None


def per_item_max_similarity(cur, ids: list[str], refs: list[str]) -> list[float]:
    if not ids or not refs:
        return []
    cur.execute(
        """
        SELECT MAX(1 - (a.embedding <=> r.embedding))
        FROM public.product_embeddings a
        JOIN public.product_embeddings r ON r.product_id = ANY(%s::uuid[])
        WHERE a.product_id = ANY(%s::uuid[])
        GROUP BY a.product_id
        """,
        (refs, ids),
    )
    return [float(r[0]) for r in cur.fetchall()]


def load_variant(path: str) -> str:
    sql = open(path, encoding="utf-8").read()
    # Migrations wrap themselves in BEGIN/COMMIT; drop those lines so the SQL runs
    # inside our transaction. Anything else that could end it would make the test
    # deletes permanent, so refuse.
    sql = re.sub(r"^\s*(BEGIN|COMMIT)\s*;\s*$", "", sql, flags=re.M | re.I)
    outside_bodies = re.sub(r"\$\$.*?\$\$", "", sql, flags=re.S)
    outside_bodies = re.sub(r"--[^\n]*", "", outside_bodies)
    if re.search(r"\b(COMMIT|ROLLBACK|END|BEGIN)\b", outside_bodies, flags=re.I):
        raise SystemExit(f"{path} has transaction control outside a function body; refusing to run it.")
    return sql


# Evaluation -------------------------------------------------------------------


def eval_holdout(cur, user_id: str, holdout: str, variant_sql: str | None, seed: float, hide_sim: float, res: Result):
    cur.execute("SET LOCAL statement_timeout = '120s'")
    if variant_sql:
        cur.execute(variant_sql)

    # Pretend the user never saved or interacted with the held-out product.
    cur.execute("DELETE FROM public.saved_items WHERE user_id = %s AND product_id = %s", (user_id, holdout))
    cur.execute("DELETE FROM public.user_events WHERE user_id = %s AND product_id = %s", (user_id, holdout))
    cur.execute("SELECT public.rebuild_user_taste_embedding(%s)", (user_id,))

    ranked = run_feed(cur, user_id, seed)
    pool, fell_back = app_pool(cur, ranked, user_id)
    res.fallbacks += int(fell_back)

    boards: list[list[Product]] = []
    shown: set[str] = set()
    for _ in range(BOARDS_SIMULATED):
        board = assemble_board(pool, shown)
        if not board:
            break
        boards.append(board)
        shown.update(p.id for p in board)
    first = [p.id for p in boards[0]] if boards else []

    res.hit_board.append(float(holdout in first))
    res.hit_3_boards.append(float(holdout in shown))
    res.hit_pool.append(float(holdout in {p.id for p in pool}))

    closest = closest_similarity(cur, holdout, first)
    if closest is not None:
        res.closest_board.append(closest)

    anon_pool, _ = app_pool(cur, run_feed(cur, None, seed), user_id)
    anon_first = [p.id for p in assemble_board(anon_pool, set())]
    closest_anon = closest_similarity(cur, holdout, anon_first)
    if closest_anon is not None:
        res.closest_board_anon.append(closest_anon)

    cur.execute("SELECT product_id::text FROM public.saved_items WHERE user_id = %s", (user_id,))
    saves = [r[0] for r in cur.fetchall()]
    on_taste = per_item_max_similarity(cur, first, saves)
    if on_taste:
        res.on_taste_board.append(statistics.mean(on_taste))

    cur.execute(
        """
        SELECT DISTINCT product_id::text FROM public.user_events
        WHERE user_id = %s AND event_type = 'hide' AND created_at > now() - interval '90 days'
        """,
        (user_id,),
    )
    hides = [r[0] for r in cur.fetchall()]
    near = per_item_max_similarity(cur, first, hides)
    if near:
        res.near_hidden_board.append(sum(s >= hide_sim for s in near) / len(near))


def pick_holdouts(cur, min_saves: int, per_user: int, max_users: int) -> list[tuple[str, list[str]]]:
    cur.execute(
        """
        SELECT si.user_id::text, si.product_id::text
        FROM public.saved_items si
        JOIN public.product_embeddings pe ON pe.product_id = si.product_id
        ORDER BY si.user_id, si.created_at DESC
        """
    )
    by_user: dict[str, list[str]] = {}
    for uid, pid in cur.fetchall():
        by_user.setdefault(uid, []).append(pid)
    eligible = [(u, p[:per_user]) for u, p in by_user.items() if len(p) >= min_saves]
    return eligible[:max_users]


def mean(values: list[float]) -> str:
    return f"{statistics.mean(values):.3f}" if values else "  -  "


def pct(values: list[float]) -> str:
    return f"{100 * statistics.mean(values):5.1f}%" if values else "   -  "


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--with", dest="variants", action="append", default=[], help="migration SQL to evaluate (repeatable)")
    parser.add_argument("--min-saves", type=int, default=3, help="only users with at least this many saves")
    parser.add_argument("--per-user", type=int, default=10, help="held-out saves per user (most recent first)")
    parser.add_argument("--max-users", type=int, default=200)
    parser.add_argument("--hide-sim", type=float, default=0.85, help="similarity that counts as 'like a hidden item'")
    parser.add_argument("--seed", type=float, default=0.42, help="random seed for the explore bucket (-1..1)")
    args = parser.parse_args()

    url = os.environ.get("DATABASE_URL")
    if not url:
        print("Set DATABASE_URL (Supabase Dashboard -> Connect -> Session pooler).")
        return 1
    try:
        import psycopg2
    except ImportError:
        print("Install psycopg2: pip install psycopg2-binary")
        return 1

    variants: list[tuple[str, str | None]] = [("current (live)", None)]
    variants += [(os.path.basename(p), load_variant(p)) for p in args.variants]

    conn = psycopg2.connect(url)
    conn.autocommit = False
    cur = conn.cursor()
    try:
        holdouts = pick_holdouts(cur, args.min_saves, args.per_user, args.max_users)
        conn.rollback()
        n_tests = sum(len(h) for _, h in holdouts)
        if not n_tests:
            print(f"No users with at least {args.min_saves} saves that have embeddings. Nothing to evaluate.")
            return 1
        print(f"{len(holdouts)} users, {n_tests} held-out saves per variant\n")

        results: dict[str, Result] = {}
        for name, sql in variants:
            res = Result()
            done = 0
            for user_id, products in holdouts:
                for i, holdout in enumerate(products):
                    try:
                        eval_holdout(cur, user_id, holdout, sql, args.seed, args.hide_sim, res)
                    finally:
                        conn.rollback()  # always: nothing is ever written
                    done += 1
                    print(f"\r{name}: {done}/{n_tests}", end="", flush=True)
            print()
            results[name] = res
    finally:
        conn.rollback()
        conn.close()

    rows = [
        ("Held-out save in first board (8)", lambda r: pct(r.hit_board), "higher"),
        ("Held-out save in first 3 boards", lambda r: pct(r.hit_3_boards), "higher"),
        ("Held-out save in fetched pool (60)", lambda r: pct(r.hit_pool), "higher"),
        ("Closest item to it, first board", lambda r: mean(r.closest_board), "higher"),
        ("  same, no personalization", lambda r: mean(r.closest_board_anon), "baseline"),
        ("Board similarity to user's saves", lambda r: mean(r.on_taste_board), "higher"),
        (f"Board items like a hidden item (>= {args.hide_sim})", lambda r: pct(r.near_hidden_board), "lower"),
        ("Tests that fell back to newest catalog", lambda r: str(r.fallbacks), "lower"),
    ]
    width = max(len(n) for n, _ in variants)
    print()
    print(f"{'metric':44} " + " ".join(f"{n:>{max(width, 14)}}" for n, _ in variants) + "  better")
    for label, fmt, better in rows:
        print(f"{label:44} " + " ".join(f"{fmt(results[n]):>{max(width, 14)}}" for n, _ in variants) + f"  {better}")
    print(
        "\nSimilarities are cosine similarities of Fashion-CLIP embeddings. With few users"
        " these numbers are noisy; treat small differences as ties."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
