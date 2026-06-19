#!/usr/bin/env python3
"""
Batch-embed Style products with Fashion-CLIP and upsert into Supabase product_embeddings.

Usage:
  pip install -r scripts/requirements.txt
  export SUPABASE_URL=https://xxx.supabase.co
  export SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
  python scripts/embed_products.py

Optional:
  python scripts/embed_products.py --limit 50 --dry-run
"""

from __future__ import annotations

import argparse
import io
import os
import sys
from typing import Any

import numpy as np
import requests
from PIL import Image

MODEL_VERSION = "fashion-clip-v1"
EMBEDDING_DIM = 512


def load_model():
    try:
        import torch
        from fashion_clip.fashion_clip import FashionCLIP
    except ImportError as exc:
        raise SystemExit(
            "Install dependencies: pip install -r scripts/requirements.txt"
        ) from exc

    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = FashionCLIP("fashion-clip")
    return model, device


def fetch_products(supabase_url: str, service_key: str, limit: int | None) -> list[dict[str, Any]]:
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
    }
    params = {
        "select": "id,title,category,tags,image_url,images,brands(name)",
        "is_active": "eq.true",
    }
    if limit:
        params["limit"] = str(limit)

    response = requests.get(
        f"{supabase_url.rstrip('/')}/rest/v1/products",
        headers=headers,
        params=params,
        timeout=60,
    )
    response.raise_for_status()
    return response.json()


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
    return Image.open(io.BytesIO(response.content)).convert("RGB")


def normalize(vec: np.ndarray) -> np.ndarray:
    norm = np.linalg.norm(vec)
    if norm == 0:
        return vec
    return vec / norm


def embed_product(model, image: Image.Image, text: str) -> list[float]:
    image_vec = np.array(model.encode_images([image], batch_size=1)[0], dtype=np.float32)
    text_vec = np.array(model.encode_text([text], batch_size=1)[0], dtype=np.float32)
    combined = normalize(0.75 * normalize(image_vec) + 0.25 * normalize(text_vec))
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
    parser = argparse.ArgumentParser(description="Embed products with Fashion-CLIP")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get("EXPO_PUBLIC_SUPABASE_URL")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_key:
        raise SystemExit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY")

    products = fetch_products(supabase_url, service_key, args.limit)
    if not products:
        print("No products found.")
        return

    print(f"Embedding {len(products)} products...")
    model, device = load_model()
    print(f"Using device: {device}")

    success = 0
    for index, product in enumerate(products, start=1):
        product_id = product["id"]
        image_url = primary_image_url(product)
        if not image_url:
            print(f"[{index}] skip {product_id}: no image")
            continue

        try:
            image = download_image(image_url)
            text = build_text(product)
            embedding = embed_product(model, image, text)

            if len(embedding) != EMBEDDING_DIM:
                print(f"[{index}] warning {product_id}: dim={len(embedding)}")

            if args.dry_run:
                print(f"[{index}] dry-run {product_id} -> {embedding[:4]}...")
            else:
                upsert_embedding(supabase_url, service_key, product_id, embedding)
                print(f"[{index}] embedded {product_id}")
            success += 1
        except Exception as exc:  # noqa: BLE001
            print(f"[{index}] failed {product_id}: {exc}", file=sys.stderr)

    print(f"Done. Embedded {success}/{len(products)} products.")


if __name__ == "__main__":
    main()
