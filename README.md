# Woodhull SWR — Hospital Schedule (standalone)

A standalone, no-login view of the Woodhull SWR installation schedule for
hospital staff. It is a separate website from the main scheduler app, but
**shares the same backend** — so a room flagged here shows up in the main
app immediately, and vice versa.

## What it does

- Steps through install days one at a time with ◄ / ► buttons
- Lights up the current day's rooms on the 5th-floor blueprint
- Lets staff tap a room to flag it and pick a material-matched replacement

## How it connects to the main app

This site has no database of its own. Every call goes to the shared
backend (FastAPI + Postgres on Railway). The backend is the single source
of truth, so both sites always see the same schedule.

The backend address lives in `src/api.js` and defaults to:

```
https://woodhull-scheduler-production.up.railway.app
```

To point at a different backend, set `VITE_API_BASE` (see `.env.example`).

## Local development

```bash
npm install
npm run dev        # Vite dev server, calls the Railway backend directly
```

## Build

```bash
npm run build      # outputs static files to dist/
```

## Deploy (Vercel)

1. Import this repo into Vercel.
2. Framework preset: **Vite**. Build command `npm run build`, output `dist`.
3. Deploy. `vercel.json` handles single-page-app routing.

No environment variables are required — the production backend URL is the
built-in default.

## Requirements on the backend

The backend's CORS policy must allow this site's origin. It is currently
set to allow all origins, so no change is needed.
