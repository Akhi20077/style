#!/usr/bin/env python3
"""
Backfill or refresh product_embeddings for all active products.

Usage:
  cd ingestion
  pip install -r requirements.txt
  python embed_products.py
  python embed_products.py --limit 100 --skip-existing
"""

from __future__ import annotations

import argparse
import os
import sys

from dotenv import load_dotenv

from product_embedder import MODEL_VERSION, embed_products
from shopify_normalize import BATCH_SIZE, get_supabase_client


def fetch_all_active_products(client, limit: int | None) -> list[dict]:
    products: list[dict] = []
    offset = 0
    page_size = 500

    while True:
        end = offset + page_size - 1
        query = (
            client.table("products")
            .select("id, title, category, tags, image_url, images, brands(name)")
            .eq("is_active", True)
            .order("id")
            .range(offset, end)
        )
        resp = query.execute()
        batch = resp.data or []
        if not batch:
            break

        for row in batch:
            brand = row.pop("brands", None) or {}
            row["brand_name"] = brand.get("name") or "Unknown"
            products.append(row)

        if limit is not None and len(products) >= limit:
            return products[:limit]
        if len(batch) < page_size:
            break
        offset += page_size

    return products


def fetch_existing_ids(client) -> set[str]:
    existing: set[str] = set()
    offset = 0

    while True:
        resp = (
            client.table("product_embeddings")
            .select("product_id")
            .eq("model_version", MODEL_VERSION)
            .range(offset, offset + 999)
            .execute()
        )
        rows = resp.data or []
        if not rows:
            break
        existing.update(row["product_id"] for row in rows)
        if len(rows) < 1000:
            break
        offset += 1000

    return existing


def main() -> int:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Backfill product embeddings")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--skip-existing", action="store_true", default=True)
    parser.add_argument("--no-skip-existing", action="store_false", dest="skip_existing")
    args = parser.parse_args()

    client = get_supabase_client()
    products = fetch_all_active_products(client, args.limit)
    if not products:
        print("No active products found.")
        return 0

    if args.skip_existing:
        existing = fetch_existing_ids(client)
        before = len(products)
        products = [p for p in products if p["id"] not in existing]
        print(f"Skipping {before - len(products)} products with existing embeddings.")

    if not products:
        print("All products already embedded.")
        return 0

    print(f"Embedding {len(products)} products...")
    grouped: dict[str, list[dict]] = {}
    for product in products:
        brand_name = product.pop("brand_name", "Unknown")
        grouped.setdefault(brand_name, []).append(product)

    total_success = 0
    total_failed = 0
    for brand_name, brand_products in grouped.items():
        print(f"Brand: {brand_name} ({len(brand_products)} products)")
        success, failed = embed_products(
            client,
            brand_products,
            brand_name,
            dry_run=args.dry_run,
        )
        total_success += success
        total_failed += failed

    print(f"Done. Embedded {total_success}/{total_success + total_failed} products.")
    return 0 if total_failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
