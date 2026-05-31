# Book Library (Athenaeum)

Personal physical book library for Windows, built with Electron.

## Features

- Add books by ISBN (USB barcode scanner types into the field like a keyboard)
- Automatic metadata from Open Library / Google Books
- Duplicate detection: exact ISBN match and fuzzy "may already own" (different edition)
- Grid library view with search
- JSON export backup
- **Supabase cloud sync** — share one library with family (optional)
- Local HTTP API on port **3847** for a future Android companion app

## Requirements

- Node.js 18+
- Windows (primary target)
- [Supabase](https://supabase.com) project (optional, for cloud sync)

## Setup

```bash
cd book-library
npm install
cp .env.example .env   # then fill in Supabase keys (optional)
npm run dev
```

### Without Supabase

Leave `.env` empty or omit it. The app stores books locally in SQLite on your PC.

### With Supabase (share with your husband)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run the full script in [`supabase/schema.sql`](supabase/schema.sql).
3. In **Project Settings → API**, copy the **Project URL** and **anon public** key.
4. Create `.env` in the project folder:

```env
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbG...
```

5. Restart the app (`npm run dev`).
6. **Create account** on first launch.
7. Open **Share library** and copy the **invite code** for your husband.
8. He installs the app, creates his account, chooses **Join library**, and enters the code.

You both see the same books. Either of you can add or edit books.

> If Supabase email confirmation is enabled, check your inbox before signing in.

## Build

```bash
npm run build
```

## Data location

| Mode | Where books live |
|------|------------------|
| Local only | `%APPDATA%/book-library/library.db` |
| Cloud | Supabase Postgres (your project) |

Cover images are URLs from the web, not files on disk.

## USB barcode scanner

1. Plug in a USB scanner (keyboard mode).
2. Click **Add book**.
3. Click in the ISBN field.
4. Scan the book barcode — digits appear and metadata loads automatically.
5. Press Enter or click **Add book**.

## Companion API (for Android)

When the app is running on home Wi‑Fi:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/sync/owned-index` | GET | Full library index for offline duplicate checks |
| `/api/books/check` | POST | `{ "isbn": "978..." }` — check owned / possible duplicate |
| `/api/books` | POST | `{ "isbn": "...", "force": true }` — add book |

Send header `X-Library-Token` with the token shown in **Phone sync**.
