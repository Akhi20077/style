"""Shared Shopify product normalization and Supabase write helpers."""

from __future__ import annotations

import os
import sys

from supabase import Client, create_client

SOURCE_TYPE = "shopify"
BATCH_SIZE = 100
UPSERT_CONFLICT_COLUMNS = "brand_id,external_product_id,source_type"


def get_supabase_client() -> Client:
    url = os.environ.get("SUPABASE_URL")
    key = (
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        or os.environ.get("SUPABASE_KEY")
    )

    if not url or not key:
        print(
            "Error: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY) in .env",
            file=sys.stderr,
        )
        sys.exit(1)

    return create_client(url, key)


def is_shopify_product_active(product: dict) -> bool:
    return is_product_active(product.get("variants") or [])


def filter_active_products(shopify_products: list[dict]) -> tuple[list[dict], int]:
    active = [product for product in shopify_products if is_shopify_product_active(product)]
    skipped = len(shopify_products) - len(active)
    return active, skipped


def parse_shopify_tags(tags: list | str | None) -> list[str] | None:
    if tags is None:
        return None
    if isinstance(tags, list):
        parsed = [str(tag).strip() for tag in tags if str(tag).strip()]
        return parsed or None
    if isinstance(tags, str):
        parsed = [part.strip() for part in tags.split(",") if part.strip()]
        return parsed or None
    return None


def parse_optional_float(value: object) -> float | None:
    if value is None or value == "":
        return None
    return float(value)


def parse_timestamp(value: str | None) -> str | None:
    if not value:
        return None
    return value


def normalize_variant(variant: dict) -> dict:
    featured_image = variant.get("featured_image")
    return {
        "id": str(variant["id"]),
        "title": variant.get("title"),
        "sku": variant.get("sku"),
        "option1": variant.get("option1"),
        "option2": variant.get("option2"),
        "option3": variant.get("option3"),
        "price": parse_optional_float(variant.get("price")),
        "compare_at_price": parse_optional_float(variant.get("compare_at_price")),
        "available": bool(variant.get("available")),
        "featured_image": featured_image if isinstance(featured_image, dict) else None,
        "grams": variant.get("grams"),
        "requires_shipping": variant.get("requires_shipping"),
        "taxable": variant.get("taxable"),
        "position": variant.get("position"),
        "created_at": parse_timestamp(variant.get("created_at")),
        "updated_at": parse_timestamp(variant.get("updated_at")),
    }


def normalize_image(image: dict) -> dict:
    return {
        "id": str(image["id"]),
        "src": image["src"],
        "position": image.get("position"),
        "width": image.get("width"),
        "height": image.get("height"),
        "variant_ids": [str(variant_id) for variant_id in (image.get("variant_ids") or [])],
        "created_at": parse_timestamp(image.get("created_at")),
        "updated_at": parse_timestamp(image.get("updated_at")),
    }


def normalize_option(option: dict) -> dict:
    return {
        "name": option.get("name"),
        "position": option.get("position"),
        "values": option.get("values") or [],
    }


def min_variant_price(variants: list[dict]) -> float | None:
    prices: list[float] = []
    for variant in variants:
        price = parse_optional_float(variant.get("price"))
        if price is not None:
            prices.append(price)
    return min(prices) if prices else None


def compare_at_for_min_price_variant(variants: list[dict]) -> float | None:
    min_price = min_variant_price(variants)
    if min_price is None:
        return None

    for variant in variants:
        price = parse_optional_float(variant.get("price"))
        if price != min_price:
            continue
        compare_at = parse_optional_float(variant.get("compare_at_price"))
        if compare_at is not None:
            return compare_at

    return None


def is_product_active(variants: list[dict]) -> bool:
    if not variants:
        return False
    return any(variant.get("available") is True for variant in variants)


def normalize_product(product: dict, brand_id: str, shop_domain: str) -> dict:
    variants = product.get("variants") or []
    images = product.get("images") or []
    handle = product["handle"]

    normalized_variants = [normalize_variant(variant) for variant in variants]
    normalized_images = [normalize_image(image) for image in images]
    normalized_options = [normalize_option(option) for option in (product.get("options") or [])]

    return {
        "brand_id": brand_id,
        "external_product_id": str(product["id"]),
        "source_type": SOURCE_TYPE,
        "source_url": f"https://{shop_domain}/products/{handle}",
        "handle": handle,
        "title": product["title"],
        "description": product.get("body_html") or None,
        "vendor": product.get("vendor") or None,
        "category": product.get("product_type") or None,
        "tags": parse_shopify_tags(product.get("tags")),
        "price": min_variant_price(variants),
        "compare_at_price": compare_at_for_min_price_variant(variants),
        "currency": "USD",
        "image_url": images[0]["src"] if images else None,
        "images": normalized_images,
        "options": normalized_options,
        "variants": normalized_variants,
        "is_active": is_product_active(variants),
        "published_at": parse_timestamp(product.get("published_at")),
        "shopify_created_at": parse_timestamp(product.get("created_at")),
        "shopify_updated_at": parse_timestamp(product.get("updated_at")),
    }


def normalize_products(
    shopify_products: list[dict],
    brand_id: str,
    shop_domain: str,
) -> list[dict]:
    rows: list[dict] = []

    for product in shopify_products:
        if not product.get("id"):
            raise ValueError("Encountered product without an id")
        if not product.get("title"):
            raise ValueError(f"Product {product.get('id')} is missing a title")
        if not product.get("handle"):
            raise ValueError(f"Product {product.get('id')} is missing a handle")

        rows.append(normalize_product(product, brand_id, shop_domain))

    return rows


def get_product_columns(client: Client) -> set[str]:
    resp = client.table("products").select("*").limit(1).execute()
    if resp.data:
        return set(resp.data[0].keys())
    raise RuntimeError("Could not read products schema — table may be empty or inaccessible")


def filter_row_for_schema(row: dict, columns: set[str]) -> dict:
    return {key: value for key, value in row.items() if key in columns}


def write_products(client: Client, rows: list[dict], upsert: bool) -> None:
    columns = get_product_columns(client)
    skipped = {key for row in rows for key in row} - columns
    if skipped:
        print(
            "Note: skipping fields not yet in products table: "
            + ", ".join(sorted(skipped))
        )
        print("Run setup.sql in the Supabase SQL editor to add missing product columns.")

    filtered_rows = [filter_row_for_schema(row, columns) for row in rows]

    for start in range(0, len(filtered_rows), BATCH_SIZE):
        batch = filtered_rows[start : start + BATCH_SIZE]
        query = client.table("products")
        if upsert:
            query.upsert(batch, on_conflict=UPSERT_CONFLICT_COLUMNS).execute()
        else:
            query.insert(batch).execute()


def fetch_products_for_embedding(
    client: Client,
    brand_id: str,
    external_product_ids: list[str],
) -> list[dict]:
    """Load Supabase product rows (with UUIDs) for embedding after upsert."""
    products: list[dict] = []

    for start in range(0, len(external_product_ids), BATCH_SIZE):
        batch_ids = external_product_ids[start : start + BATCH_SIZE]
        resp = (
            client.table("products")
            .select("id, title, category, tags, image_url, images")
            .eq("brand_id", brand_id)
            .eq("source_type", SOURCE_TYPE)
            .in_("external_product_id", batch_ids)
            .eq("is_active", True)
            .execute()
        )
        products.extend(resp.data or [])

    return products


def remove_stale_products(
    client: Client,
    brand_id: str,
    keep_external_ids: set[str],
) -> int:
    resp = (
        client.table("products")
        .select("id,external_product_id")
        .eq("brand_id", brand_id)
        .eq("source_type", SOURCE_TYPE)
        .execute()
    )
    stale_ids = [
        row["id"]
        for row in (resp.data or [])
        if row["external_product_id"] not in keep_external_ids
    ]

    for start in range(0, len(stale_ids), BATCH_SIZE):
        batch = stale_ids[start : start + BATCH_SIZE]
        client.table("products").delete().in_("id", batch).execute()

    return len(stale_ids)


def handle_write_error(exc: Exception, upsert: bool) -> None:
    message = str(exc)
    if "column" in message and "does not exist" in message:
        print(
            "Error: products table is missing columns. Run setup.sql in the Supabase SQL editor.",
            file=sys.stderr,
        )
        sys.exit(1)
    if upsert and "no unique or exclusion constraint" in message:
        print(
            "Error: upsert requires a unique index. Run setup.sql first, or use --insert.",
            file=sys.stderr,
        )
        sys.exit(1)
    raise
