#!/usr/bin/env python3
"""Sanity checks for the vector feed RPC and embedding table."""

from __future__ import annotations

import os
import sys

import requests


def main() -> int:
    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get("EXPO_PUBLIC_SUPABASE_URL")
    anon_key = os.environ.get("EXPO_PUBLIC_SUPABASE_ANON_KEY")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

    if not supabase_url or not anon_key:
        print("Missing SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY")
        return 1

    headers = {
        "apikey": anon_key,
        "Authorization": f"Bearer {anon_key}",
        "Content-Type": "application/json",
    }

    feed = requests.post(
        f"{supabase_url.rstrip('/')}/rest/v1/rpc/get_personalized_feed",
        headers=headers,
        json={
            "p_user_id": None,
            "p_session_id": "verify-feed-script",
            "p_limit": 60,
            "p_board_size": 8,
        },
        timeout=30,
    )
    feed.raise_for_status()
    rows = feed.json()
    print(f"RPC returned {len(rows)} products (expected 60 for logged-out)")
    if len(rows) < 8:
        print("FAIL: fewer than 8 products for moodboard pool")
        return 1

    ids = [row["product_id"] for row in rows]
    if len(ids) != len(set(ids)):
        print("FAIL: duplicate product IDs in feed")
        return 1

    # Client-side saved filter simulation
    fake_saved = {ids[0], ids[1]}
    filtered = [pid for pid in ids if pid not in fake_saved]
    print(f"Saved filter removes {len(ids) - len(filtered)} items from pool")
    if len(filtered) < 8:
        print("WARN: pool smaller than 8 after saved filter (edge case)")

    if service_key:
        svc_headers = {
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Prefer": "count=exact",
        }
        emb = requests.head(
            f"{supabase_url.rstrip('/')}/rest/v1/product_embeddings?select=product_id",
            headers=svc_headers,
            timeout=30,
        )
        count_hdr = emb.headers.get("content-range", "*/0")
        emb_count = count_hdr.split("/")[-1]
        print(f"product_embeddings rows: {emb_count}")

    print("OK: feed RPC and saved-filter simulation passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
