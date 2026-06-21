"""Fetch products from Shopify stores via the public /products.json endpoint."""

from __future__ import annotations

import time
from urllib.parse import urlparse

import httpx

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
)
PAGE_LIMIT = 250
REQUEST_TIMEOUT = 30.0
PAGE_DELAY_SECONDS = 1.0
MAX_RETRIES = 3


def parse_shop_domain(url_or_domain: str) -> str:
    raw = url_or_domain.strip()
    if not raw:
        raise ValueError("URL or domain cannot be empty")

    if "://" not in raw:
        raw = f"https://{raw}"

    parsed = urlparse(raw)
    host = parsed.netloc or parsed.path.split("/")[0]
    host = host.lower().removeprefix("www.")
    if not host or "." not in host:
        raise ValueError(f"Could not parse shop domain from: {url_or_domain!r}")

    return host


def canonical_website_url(domain: str) -> str:
    return f"https://{domain}/"


def fetch_products_page(client: httpx.Client, domain: str, page: int) -> list[dict]:
    url = f"https://{domain}/products.json"
    params = {"limit": PAGE_LIMIT, "page": page}

    last_error: Exception | None = None
    for attempt in range(MAX_RETRIES):
        try:
            response = client.get(url, params=params)
            if response.status_code in (429, 500, 502, 503, 504):
                time.sleep(2**attempt)
                continue
            response.raise_for_status()
            data = response.json()
            if not isinstance(data, dict) or "products" not in data:
                raise ValueError(
                    f"{domain} did not return a Shopify products.json response."
                )
            products = data["products"]
            if not isinstance(products, list):
                raise ValueError(f"Unexpected products payload from {domain}")
            return products
        except (httpx.HTTPError, ValueError) as exc:
            last_error = exc
            if attempt < MAX_RETRIES - 1:
                time.sleep(2**attempt)

    raise RuntimeError(f"Failed to fetch page {page} from {domain}") from last_error


def fetch_all_products(
    url_or_domain: str,
    max_pages: int | None = None,
) -> tuple[str, list[dict]]:
    domain = parse_shop_domain(url_or_domain)
    seen_ids: set[str | int] = set()
    all_products: list[dict] = []
    page = 1

    with httpx.Client(
        headers={"User-Agent": USER_AGENT},
        timeout=REQUEST_TIMEOUT,
        follow_redirects=True,
    ) as client:
        while True:
            if max_pages is not None and page > max_pages:
                break

            products = fetch_products_page(client, domain, page)
            if not products:
                break

            for product in products:
                product_id = product.get("id")
                if product_id is None or product_id in seen_ids:
                    continue
                seen_ids.add(product_id)
                all_products.append(product)

            print(f"  Page {page}: {len(products)} products ({len(all_products)} total)")

            if len(products) < PAGE_LIMIT:
                break

            page += 1
            time.sleep(PAGE_DELAY_SECONDS)

    if not all_products and page == 1:
        raise ValueError(f"No products found at https://{domain}/products.json")

    return domain, all_products
