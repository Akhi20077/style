# Style: product overview

*Last updated: December 19, 2026*

## What Style is

Style is a mobile app for discovering niche and emerging streetwear brands.
Users browse a personalized feed of products, save what they like, organize
saves into collections, and tap through to buy on the brand's own store.

The recommendation system is the core of the product: the feed should get
better at showing each person things they'll like, while still introducing
brands they haven't seen.

## Who it's for

People who want streetwear beyond the big labels and would rather discover
small brands than search for them.

## Current scope

The app was deliberately cut back to its core (December 2026). Social
features (outfit posts, likes, follows, other users' profiles, notifications)
were removed so work can focus on discovery and recommendations.

| Area | What it does |
|---|---|
| **Discover** | A collage of 8 products per board. Swipe for the next board. Search by text, "find similar" from any product, filter by brand and tag, mark "not interested". |
| **Saving** | Save any product. Saves are the main signal for personalization. |
| **Collections** | Group saved products into named collections. |
| **Profile** | Your saved items and collections, avatar, bio, style tags. |
| **Onboarding** | New users save 5 items before the feed unlocks, which seeds their taste profile. |
| **Shop** | Tapping through opens the product on the brand's store. Style doesn't handle checkout. |

**Catalog:** about 13,000 products from 20 brands. Product images and links
come from the brands' Shopify stores.

## How recommendations work

1. **Product understanding.** Every product image is turned into a
   Fashion-CLIP embedding: 512 numbers that describe how it looks. Similar-
   looking products have similar embeddings.
2. **Signals.** The app records saves, shop clicks, views, swipes and
   "not interested". Only **saves and shop clicks** shape taste. Views and
   swipes just mark products as seen so they aren't repeated.
3. **Taste.** Each user gets up to 5 *anchors*: saved or clicked items chosen
   to cover different parts of their style, so someone who likes both techwear
   and vintage denim is served both.
4. **Feed.** Each board of 8 has:
   - **7 taste slots:** products closest to the user's anchors.
   - **1 explore slot:** a random product, so users discover outside their
     current taste.

   Products that look like something the user marked "not interested" are
   pushed down, and near-duplicates of hidden items are dropped. Products the
   user has seen (last 90 days), saved or hidden never appear.
5. **Board layout.** At most 3 items per brand and 2 per category on a board.

**Search** uses the same embeddings: a text query is embedded by the same
model, and "find similar" looks for the nearest products to the chosen one.

## Measuring recommendation quality

`scripts/eval_feed.py` runs a leave-one-out test: for each user it hides one
save, builds their feed from the rest, and checks whether that save, or
something visually close to it, comes back. It runs against the real database
inside transactions that are always rolled back, and can test a feed change
before it's deployed (`--with <migration.sql>`).

Metrics it reports:
- Held-out save found in the first board, first 3 boards, and fetched pool
- Similarity of the closest board item to the held-out save
- Board similarity to the user's saves (how on-taste the feed is)
- Share of board items that look like hidden items

With only a few active users these numbers are noisy. The evaluation gets
more useful as real usage grows.

## Recent changes

| Change | Why |
|---|---|
| Removed social features, consolidated the database schema | Focus on the core product |
| Fixed exploration (migration 003) | A SQL bug meant explore items never reached users: everyone saw only their existing taste |
| Fixed explore slots, 7 taste + 1 explore per board (003) | Predictable mix, independent of how similarity scores happen to run |
| "Not interested" pushes similar items down (003) | Before, it only hid the one product |
| Faster feed (migration 004, not yet applied) | The feed query scanned every product 5 times; now it uses the vector index (about 16x faster in testing) and returns product details in the same request |
| Background loading and smaller images | Fewer slow pages: the next batch and next board's images download ahead of time, and images are requested at 600 px instead of full size |

## Known limitations

- **Network latency.** Every request to Supabase takes about 450 ms from a
  typical connection, regardless of how fast the query is.
- **Cold start.** A user with no saves gets a random feed until onboarding
  seeds their taste. A signed-out visitor gets 36 random products.
- **Brand variety.** With 20 brands and a cap of 3 per board, boards draw on
  a small set of brands. More brands would help discovery more than more
  products from the same brands.
- **Weak negative signals.** Only "not interested" counts against a style.
  Skipping a board or ignoring an item teaches the system nothing.
- **Narrow styles fill with exploration.** The 2-per-category cap can leave
  gaps on boards for users with a very focused taste; explore items fill them,
  so those users see more than 1 in 8.
- **Heavy users.** Once someone has seen everything close to their taste, the
  feed falls back to a slower exact search and, eventually, to exploration.

## Open questions

- What explore share is right? Currently 1 in 8 (`explore_share` in the feed
  migration).
- Should skipped boards or short views count as mild negative signals?
- How should products the user saw but didn't act on come back after the
  90-day window, or sooner?
- What's the target for catalog growth: more brands, more products per brand,
  or both?
- What's the success metric for the product: saves per session, shop clicks,
  returning users?

## Tech overview

- **App:** Expo (SDK 56), React Native, TypeScript, expo-router, NativeWind.
- **Backend:** Supabase: Postgres with pgvector, Auth, Storage, Edge
  Functions.
- **Embeddings:** Fashion-CLIP. Text search queries are embedded through the
  `embed-search` Edge Function, which calls a Hugging Face inference endpoint.
- **Schema:** `supabase/migrations/`, starting with `001_schema.sql`. Run new
  migrations in order in the SQL Editor.
- **Setup and folder layout:** see `README.md`.
