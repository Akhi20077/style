# Style

A mobile-first fashion discovery app for niche and emerging streetwear brands.

## Tech Stack

- **Frontend:** Expo React Native + TypeScript
- **Backend:** Supabase
- **Auth:** Supabase Auth
- **Database:** PostgreSQL (via Supabase)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Supabase

Copy the example env file and add your Supabase credentials:

```bash
cp .env.example .env
```

Get your URL and anon key from [supabase.com](https://supabase.com) → Project Settings → API.

### 3. Run the app

```bash
npm start
```

Then press `i` for iOS simulator, `a` for Android, or scan the QR code with Expo Go.

Without Supabase configured, the app runs in dev mode — you can sign in with any email/password to preview the home screen.

## Project Structure

```
style-app/
├── app/                  # Expo Router screens
│   ├── _layout.tsx       # Root layout + auth routing
│   ├── index.tsx         # Login screen
│   ├── (tabs)/           # Discover + Profile tabs
│   └── collection/       # A single collection
├── components/
│   ├── ui/               # Reusable UI components
│   ├── feed/             # Discover collage feed
│   ├── collections/      # Collections UI
│   └── profile/          # Your profile (saved items, collections)
├── contexts/             # Auth, saved items, events, onboarding
├── hooks/                # Data hooks (useMoodboard, useProfileData, ...)
├── lib/                  # Supabase access, recommendations, search
└── supabase/
    ├── migrations/       # Database schema
    └── functions/        # Edge Functions (embed-search)
```

## Database

`supabase/migrations/001_schema.sql` is the full schema: profiles, saved items,
collections, interaction events, product embeddings, taste profiles, and the
feed and search functions. The `products` and `brands` tables come from the
catalog pipeline and must exist before you run it.

- **New project:** run `001_schema.sql` in Dashboard → SQL Editor.
- **Existing project** (ran the old 001–027 migrations): run `001_schema.sql`,
  then `002_remove_social_features.sql`, which drops posts, likes, follows and
  notifications. Then delete the `fit-posts` bucket in Dashboard → Storage.
- Later migrations (`003_…` onwards) are run in order, once each.

## Evaluating the feed

`scripts/eval_feed.py` measures recommendation quality with a leave-one-out
test: for each user it hides one save, builds their feed from the rest, and
checks whether that save (or something like it) comes back. It runs the real
feed SQL inside transactions that are always rolled back, so nothing changes.
Pass `--with <migration.sql>` to compare a feed change before deploying it.

```bash
pip install psycopg2-binary
DATABASE_URL="postgresql://..." python3 scripts/eval_feed.py \
  --with supabase/migrations/003_feed_slots_and_hides.sql
```

`DATABASE_URL` is under Dashboard → Connect → Session pooler.

## Brand Colors

| Color       | Hex       | Usage              |
|-------------|-----------|--------------------|
| Indigo      | `#3D348B` | Primary accent     |
| Periwinkle  | `#7678ED` | Links, highlights  |
| Gold        | `#F7B801` | Warnings, accents  |
| Orange      | `#F18701` | Secondary accent   |
| Vermillion  | `#F35B04` | Errors, emphasis   |

Background is dark with accent colors used sparingly for an editorial, minimal feel.
