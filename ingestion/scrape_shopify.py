#!/usr/bin/env python3
"""
Scrape a Shopify store, import products into Supabase, and embed vectors for recommendations.

Usage:
  python scrape_shopify.py --url https://thehundreds.com
  python scrape_shopify.py --url https://thehundreds.com --skip-embed
  python scrape_shopify.py --url https://thehundreds.com --dry-run
"""

from __future__ import annotations

import argparse
import json
import sys

from dotenv import load_dotenv
from supabase import Client

from product_embedder import embed_products
from shopify_fetcher import canonical_website_url, fetch_all_products, parse_shop_domain
from shopify_normalize import (
    fetch_products_for_embedding,
    filter_active_products,
    get_supabase_client,
    handle_write_error,
    normalize_products,
    remove_stale_products,
    write_products,
)

DEFAULT_AESTHETIC = "streetwear"


def normalize_website_for_match(url: str | None) -> str | None:
    if not url:
        return None
    domain = parse_shop_domain(url)
    return canonical_website_url(domain).lower().rstrip("/")


def fetch_all_brands(client: Client) -> list[dict]:
    rows: list[dict] = []
    offset = 0
    while True:
        resp = client.table("brands").select("*").range(offset, offset + 999).execute()
        batch = resp.data or []
        rows.extend(batch)
        if len(batch) < 1000:
            break
        offset += 1000
    return rows


def find_brand_by_domain(client: Client, domain: str) -> dict | None:
    target = normalize_website_for_match(canonical_website_url(domain))
    for brand in fetch_all_brands(client):
        if normalize_website_for_match(brand.get("website")) == target:
            return brand
    return None


def create_brand(client: Client, domain: str, brand_name: str | None) -> dict:
    name = brand_name or domain.split(".")[0].replace("-", " ").title()
    website = canonical_website_url(domain)
    payload = {
        "name": name,
        "website": website,
        "aesthetic": DEFAULT_AESTHETIC,
    }
    resp = client.table("brands").insert(payload).execute()
    if not resp.data:
        raise RuntimeError(f"Failed to create brand for {website}")
    return resp.data[0]


def resolve_brand_id(
    client: Client,
    domain: str,
    brand_id: str | None,
    brand_name: str | None,
    sample_vendor: str | None,
) -> tuple[str, str, str]:
    if brand_id:
        resp = client.table("brands").select("name").eq("id", brand_id).single().execute()
        return brand_id, resp.data["name"], "forced via --brand-id"

    existing = find_brand_by_domain(client, domain)
    if existing:
        return existing["id"], existing["name"], f"matched existing brand '{existing['name']}'"

    name = brand_name or sample_vendor
    created = create_brand(client, domain, name)
    return created["id"], created["name"], f"created new brand '{created['name']}'"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Scrape a Shopify store and import active products into Supabase.",
    )
    parser.add_argument("--url", required=True, help="Shopify store URL or domain")
    parser.add_argument("--brand-id", default=None, help="Force a specific brands.id UUID")
    parser.add_argument("--brand-name", default=None, help="Override brand name when creating")
    parser.add_argument("--max-pages", type=int, default=None, help="Limit pagination for testing")
    parser.add_argument("--dry-run", action="store_true", help="Fetch and normalize only")
    parser.add_argument("--insert", action="store_true", help="Insert only (not recommended)")
    parser.add_argument(
        "--skip-embed",
        action="store_true",
        help="Skip Fashion-CLIP vector embedding after import",
    )
    return parser.parse_args()


def main() -> None:
    load_dotenv()
    args = parse_args()

    print(f"Fetching products from {args.url} ...")
    domain, shopify_products = fetch_all_products(args.url, max_pages=args.max_pages)
    print(f"Fetched {len(shopify_products)} products from {domain}")

    active_products, skipped = filter_active_products(shopify_products)
    print(f"Active (in stock): {len(active_products)} — skipped {skipped} unavailable")

    if not active_products:
        print("No active products to import.", file=sys.stderr)
        sys.exit(1)

    sample_vendor = next(
        (p.get("vendor") for p in active_products if p.get("vendor")),
        None,
    )

    if args.dry_run:
        preview_brand = args.brand_name or sample_vendor or domain
        rows = normalize_products(active_products, "00000000-0000-0000-0000-000000000000", domain)
        print(f"\nDry run — would import {len(rows)} active products for brand '{preview_brand}'")
        print(json.dumps(rows[0], indent=2))
        return

    client = get_supabase_client()
    brand_id, brand_name, brand_action = resolve_brand_id(
        client,
        domain,
        args.brand_id,
        args.brand_name,
        sample_vendor,
    )
    print(f"Brand: {brand_action}")

    rows = normalize_products(active_products, brand_id, domain)
    upsert = not args.insert
    external_ids = [row["external_product_id"] for row in rows]

    try:
        write_products(client, rows, upsert=upsert)
        if upsert:
            keep_ids = {row["external_product_id"] for row in rows}
            removed = remove_stale_products(client, brand_id, keep_ids)
            if removed:
                print(f"Removed {removed} previously imported inactive products")
    except Exception as exc:
        handle_write_error(exc, upsert=upsert)

    action = "Upserted" if upsert else "Inserted"
    print(f"{action} {len(rows)} active products to Supabase")

    if args.skip_embed:
        print("Skipped embedding (--skip-embed)")
        return

    print(f"Embedding vectors for {len(external_ids)} products...")
    db_products = fetch_products_for_embedding(client, brand_id, external_ids)
    success, failed = embed_products(client, db_products, brand_name)
    print(f"Embedded {success}/{len(db_products)} products ({failed} failed)")


if __name__ == "__main__":
    main()
