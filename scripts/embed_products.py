#!/usr/bin/env python3
"""
Batch-embed Style products with Fashion-CLIP-compatible vectors and upsert into Supabase.

Uses open_clip ViT-B/32 (laion2b) — the same architecture/base as FashionCLIP 2.0.
The patrickjohncyh/fashion-clip HF weights currently produce NaN on recent torch builds.

Usage:
  pip install -r scripts/requirements.txt
  export SUPABASE_URL=https://xxx.supabase.co
  export SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
  python scripts/embed_products.py

Optional:
  python scripts/embed_products.py --limit 100 --dry-run
"""

from __future__ import annotations

import argparse
import io
import os
import sys
import time
from typing import Any

# Line-buffer stdout so background backfills show progress immediately.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

import numpy as np
import open_clip
import requests
import torch
from PIL import Image

MODEL_VERSION = "fashion-clip-v1"
EMBEDDING_DIM = 512
PAGE_SIZE = 500
MAX_IMAGE_EDGE = 768


def load_model():
    model, _, preprocess = open_clip.create_model_and_transforms(
        "ViT-B-32",
        pretrained="laion2b_s34b_b79k",
    )
    tokenizer = open_clip.get_tokenizer("ViT-B-32")
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = model.to(device)
    model.eval()
    return model, preprocess, tokenizer, device


def fetch_products_page(
    supabase_url: str,
    service_key: str,
    offset: int,
    limit: int,
) -> list[dict[str, Any]]:
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Range-Unit": "items",
        "Range": f"{offset}-{offset + limit - 1}",
    }
    params = {
        "select": "id,title,category,tags,image_url,images,brands(name)",
        "is_active": "eq.true",
        "order": "id.asc",
    }

    response = requests.get(
        f"{supabase_url.rstrip('/')}/rest/v1/products",
        headers=headers,
        params=params,
        timeout=120,
    )
    response.raise_for_status()
    return response.json()


def fetch_existing_product_ids(
    supabase_url: str,
    service_key: str,
    model_version: str,
) -> set[str]:
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
    }
    existing: set[str] = set()
    offset = 0
    page_size = 1000

    while True:
        response = requests.get(
            f"{supabase_url.rstrip('/')}/rest/v1/product_embeddings",
            headers={
                **headers,
                "Range-Unit": "items",
                "Range": f"{offset}-{offset + page_size - 1}",
            },
            params={
                "select": "product_id",
                "model_version": f"eq.{model_version}",
            },
            timeout=120,
        )
        response.raise_for_status()
        rows = response.json()
        if not rows:
            break

        existing.update(row["product_id"] for row in rows)
        if len(rows) < page_size:
            break
        offset += page_size

    return existing


def fetch_all_products(
    supabase_url: str,
    service_key: str,
    max_products: int | None,
) -> list[dict[str, Any]]:
    products: list[dict[str, Any]] = []
    offset = 0

    while True:
        page_limit = PAGE_SIZE
        if max_products is not None:
            remaining = max_products - len(products)
            if remaining <= 0:
                break
            page_limit = min(page_limit, remaining)

        page = fetch_products_page(supabase_url, service_key, offset, page_limit)
        if not page:
            break

        products.extend(page)
        if len(page) < page_limit:
            break

        offset += page_limit

    return products


def primary_image_url(product: dict[str, Any]) -> str | None:
    images = product.get("images") or []
    if images:
        sorted_images = sorted(images, key=lambda img: img.get("position", 0))
        src = sorted_images[0].get("src")
        if src:
            return src
    return product.get("image_url")


def build_text(product: dict[str, Any]) -> str:
    brand = (product.get("brands") or {}).get("name") or "Unknown"
    category = product.get("category") or ""
    tags = ", ".join(product.get("tags") or [])
    title = product.get("title") or ""
    return f"{title}. brand: {brand}. category: {category}. tags: {tags}"


def download_image(url: str) -> Image.Image:
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    image = Image.open(io.BytesIO(response.content)).convert("RGB")
    image.thumbnail((MAX_IMAGE_EDGE, MAX_IMAGE_EDGE), Image.Resampling.LANCZOS)
    return image


def normalize(vec: np.ndarray) -> np.ndarray:
    norm = np.linalg.norm(vec)
    if norm == 0:
        return vec
    return vec / norm


def embed_product(model, preprocess, tokenizer, device, image: Image.Image, text: str) -> list[float]:
    image_tensor = preprocess(image).unsqueeze(0).to(device)
    text_tokens = tokenizer([text]).to(device)

    with torch.no_grad():
        image_vec = model.encode_image(image_tensor).cpu().numpy()[0].astype(np.float32)
        text_vec = model.encode_text(text_tokens).cpu().numpy()[0].astype(np.float32)

    combined = normalize(0.75 * normalize(image_vec) + 0.25 * normalize(text_vec))
    if np.isnan(combined).any():
        raise ValueError("embedding contains NaN")

    return combined.tolist()


def upsert_embedding(
    supabase_url: str,
    service_key: str,
    product_id: str,
    embedding: list[float],
) -> None:
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates",
    }
    payload = {
        "product_id": product_id,
        "embedding": embedding,
        "model_version": MODEL_VERSION,
    }
    response = requests.post(
        f"{supabase_url.rstrip('/')}/rest/v1/product_embeddings",
        headers=headers,
        json=payload,
        timeout=30,
    )
    response.raise_for_status()


def main() -> None:
    parser = argparse.ArgumentParser(description="Embed products with Fashion-CLIP-compatible vectors")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--skip-existing", action="store_true", default=True)
    parser.add_argument("--no-skip-existing", action="store_false", dest="skip_existing")
    args = parser.parse_args()

    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get("EXPO_PUBLIC_SUPABASE_URL")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_key:
        raise SystemExit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY")

    products = fetch_all_products(supabase_url, service_key, args.limit)
    if not products:
        print("No products found.")
        return

    if args.skip_existing:
        existing = fetch_existing_product_ids(supabase_url, service_key, MODEL_VERSION)
        before = len(products)
        products = [product for product in products if product["id"] not in existing]
        print(f"Skipping {before - len(products)} products with existing embeddings.")

    if not products:
        print("All products already embedded.")
        return

    print(f"Embedding {len(products)} products...")
    model, preprocess, tokenizer, device = load_model()
    print(f"Using device: {device}")

    success = 0
    failed = 0
    started = time.time()

    for index, product in enumerate(products, start=1):
        product_id = product["id"]
        image_url = primary_image_url(product)
        if not image_url:
            print(f"[{index}] skip {product_id}: no image")
            failed += 1
            continue

        try:
            image = download_image(image_url)
            text = build_text(product)
            embedding = embed_product(model, preprocess, tokenizer, device, image, text)

            if len(embedding) != EMBEDDING_DIM:
                print(f"[{index}] warning {product_id}: dim={len(embedding)}")

            if args.dry_run:
                print(f"[{index}] dry-run {product_id} -> {embedding[:4]}...")
            else:
                upsert_embedding(supabase_url, service_key, product_id, embedding)

            success += 1
            if index % 25 == 0 or index == len(products):
                elapsed = time.time() - started
                rate = index / max(elapsed, 1)
                print(f"[{index}/{len(products)}] embedded ({rate:.1f}/s)")
        except Exception as exc:  # noqa: BLE001
            failed += 1
            print(f"[{index}] failed {product_id}: {exc}", file=sys.stderr)

    print(f"Done. Embedded {success}/{len(products)} products ({failed} failed).")


if __name__ == "__main__":
    main()
