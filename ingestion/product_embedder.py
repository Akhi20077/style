"""Fashion-CLIP-compatible product embeddings for the recommendation feed."""

from __future__ import annotations

import io
from typing import Any

import numpy as np
import open_clip
import requests
import torch
from PIL import Image
from supabase import Client

MODEL_VERSION = "fashion-clip-v1"
EMBEDDING_DIM = 512
MAX_IMAGE_EDGE = 768


def primary_image_url(product: dict[str, Any]) -> str | None:
    images = product.get("images") or []
    if images:
        sorted_images = sorted(images, key=lambda img: img.get("position", 0))
        src = sorted_images[0].get("src")
        if src:
            return src
    return product.get("image_url")


def build_embed_text(product: dict[str, Any], brand_name: str) -> str:
    category = product.get("category") or ""
    tags = ", ".join(product.get("tags") or [])
    title = product.get("title") or ""
    return f"{title}. brand: {brand_name}. category: {category}. tags: {tags}"


def normalize(vec: np.ndarray) -> np.ndarray:
    norm = np.linalg.norm(vec)
    if norm == 0:
        return vec
    return vec / norm


class ProductEmbedder:
    def __init__(self) -> None:
        self._model = None
        self._preprocess = None
        self._tokenizer = None
        self._device: str | None = None

    def load(self) -> None:
        if self._model is not None:
            return

        model, _, preprocess = open_clip.create_model_and_transforms(
            "ViT-B-32",
            pretrained="laion2b_s34b_b79k",
        )
        device = "cuda" if torch.cuda.is_available() else "cpu"
        self._model = model.to(device)
        self._model.eval()
        self._preprocess = preprocess
        self._tokenizer = open_clip.get_tokenizer("ViT-B-32")
        self._device = device

    def _download_image(self, url: str) -> Image.Image:
        response = requests.get(url, timeout=30)
        response.raise_for_status()
        image = Image.open(io.BytesIO(response.content)).convert("RGB")
        image.thumbnail((MAX_IMAGE_EDGE, MAX_IMAGE_EDGE), Image.Resampling.LANCZOS)
        return image

    def embed_product(self, product: dict[str, Any], brand_name: str) -> list[float]:
        self.load()
        assert self._model is not None
        assert self._preprocess is not None
        assert self._tokenizer is not None
        assert self._device is not None

        image_url = primary_image_url(product)
        if not image_url:
            raise ValueError("product has no image")

        image = self._download_image(image_url)
        text = build_embed_text(product, brand_name)
        image_tensor = self._preprocess(image).unsqueeze(0).to(self._device)
        text_tokens = self._tokenizer([text]).to(self._device)

        with torch.no_grad():
            image_vec = self._model.encode_image(image_tensor).cpu().numpy()[0].astype(np.float32)
            text_vec = self._model.encode_text(text_tokens).cpu().numpy()[0].astype(np.float32)

        combined = normalize(0.75 * normalize(image_vec) + 0.25 * normalize(text_vec))
        if np.isnan(combined).any():
            raise ValueError("embedding contains NaN")

        return combined.tolist()

    def upsert_embedding(self, client: Client, product_id: str, embedding: list[float]) -> None:
        client.table("product_embeddings").upsert(
            {
                "product_id": product_id,
                "embedding": embedding,
                "model_version": MODEL_VERSION,
            }
        ).execute()


def embed_products(
    client: Client,
    products: list[dict[str, Any]],
    brand_name: str,
    *,
    dry_run: bool = False,
) -> tuple[int, int]:
    """Embed and upsert vectors for Supabase product rows. Returns (success, failed)."""
    if not products:
        return 0, 0

    embedder = ProductEmbedder()
    success = 0
    failed = 0

    for index, product in enumerate(products, start=1):
        product_id = product["id"]
        try:
            embedding = embedder.embed_product(product, brand_name)
            if len(embedding) != EMBEDDING_DIM:
                raise ValueError(f"unexpected dim {len(embedding)}")

            if dry_run:
                print(f"[{index}] dry-run {product_id} -> {embedding[:4]}...")
            else:
                embedder.upsert_embedding(client, product_id, embedding)

            success += 1
            if index % 25 == 0 or index == len(products):
                print(f"[{index}/{len(products)}] embedded")
        except Exception as exc:  # noqa: BLE001
            failed += 1
            print(f"[{index}] failed {product_id}: {exc}")

    return success, failed
