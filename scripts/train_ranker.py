#!/usr/bin/env python3
"""
Train a LightGBM ranker for shop-click prediction once enough events exist.

Minimum recommended: 500+ shop_click events with matching impressions.

Usage:
  pip install -r scripts/requirements.txt
  export SUPABASE_URL=https://xxx.supabase.co
  export SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
  python scripts/train_ranker.py --output scripts/ranker_weights.json
"""

from __future__ import annotations

import argparse
import json
import os
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import requests


def fetch_training_rows(supabase_url: str, service_key: str) -> pd.DataFrame:
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
    }

    impressions = requests.get(
        f"{supabase_url.rstrip('/')}/rest/v1/user_events",
        headers=headers,
        params={
            "select": "user_id,product_id,session_id,created_at",
            "event_type": "eq.impression",
            "order": "created_at.desc",
            "limit": "20000",
        },
        timeout=60,
    )
    impressions.raise_for_status()

    clicks = requests.get(
        f"{supabase_url.rstrip('/')}/rest/v1/user_events",
        headers=headers,
        params={
            "select": "user_id,product_id,session_id,created_at",
            "event_type": "eq.shop_click",
            "order": "created_at.desc",
            "limit": "10000",
        },
        timeout=60,
    )
    clicks.raise_for_status()

    imp_df = pd.DataFrame(impressions.json())
    click_df = pd.DataFrame(clicks.json())

    if imp_df.empty:
        return pd.DataFrame()

    click_keys = set(zip(click_df["user_id"], click_df["product_id"], click_df["session_id"]))

    rows = []
    for _, row in imp_df.iterrows():
        key = (row["user_id"], row["product_id"], row["session_id"])
        rows.append(
            {
                "user_id": row["user_id"],
                "product_id": row["product_id"],
                "label": 1 if key in click_keys else 0,
            }
        )

    return pd.DataFrame(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train shop-click ranker")
    parser.add_argument("--output", default="scripts/ranker_weights.json")
    parser.add_argument("--min-clicks", type=int, default=500)
    args = parser.parse_args()

    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get("EXPO_PUBLIC_SUPABASE_URL")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_key:
        raise SystemExit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY")

    df = fetch_training_rows(supabase_url, service_key)
    if df.empty:
        raise SystemExit("No impression events found.")

    click_count = int(df["label"].sum())
    print(f"Training rows: {len(df)} | shop_clicks: {click_count}")

    if click_count < args.min_clicks:
        raise SystemExit(
            f"Need at least {args.min_clicks} shop_click labels, found {click_count}. "
            "Keep collecting events and retry later."
        )

    try:
        import lightgbm as lgb
        from sklearn.model_selection import train_test_split
        from sklearn.metrics import roc_auc_score
    except ImportError as exc:
        raise SystemExit("Install dependencies: pip install -r scripts/requirements.txt") from exc

    # Placeholder features until richer feature export is wired up.
    df["user_hash"] = df["user_id"].astype(str).apply(hash).astype(np.float64)
    df["product_hash"] = df["product_id"].astype(str).apply(hash).astype(np.float64)
    features = ["user_hash", "product_hash"]
    X = df[features]
    y = df["label"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    model = lgb.LGBMClassifier(
        n_estimators=200,
        learning_rate=0.05,
        num_leaves=31,
        subsample=0.9,
        colsample_bytree=0.9,
    )
    model.fit(X_train, y_train)

    preds = model.predict_proba(X_test)[:, 1]
    auc = roc_auc_score(y_test, preds)
    print(f"Validation AUC: {auc:.4f}")

    payload = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "click_count": click_count,
        "validation_auc": auc,
        "features": features,
        "feature_importance": dict(zip(features, model.feature_importances_.tolist())),
        "note": "Replace placeholder features with visual_sim, tag_match, brand_match, price_fit, global_ctr before production use.",
    }

    with open(args.output, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)

    print(f"Saved ranker summary to {args.output}")


if __name__ == "__main__":
    main()
