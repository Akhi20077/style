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
│   └── home.tsx          # Home screen (post-auth)
├── components/
│   ├── ui/               # Reusable UI components
│   └── AccentBar.tsx     # Brand gradient accent
├── constants/
│   └── theme.ts          # Colors, spacing, typography
├── contexts/
│   └── AuthContext.tsx   # Supabase auth state
└── lib/
    └── supabase.ts       # Supabase client
```

## Brand Colors

| Color       | Hex       | Usage              |
|-------------|-----------|--------------------|
| Indigo      | `#3D348B` | Primary accent     |
| Periwinkle  | `#7678ED` | Links, highlights  |
| Gold        | `#F7B801` | Warnings, accents  |
| Orange      | `#F18701` | Secondary accent   |
| Vermillion  | `#F35B04` | Errors, emphasis   |

Background is white (`#FFFFFF`) with accent colors used sparingly for an editorial, minimal feel.
