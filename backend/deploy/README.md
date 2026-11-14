# Deploying Flarelet for free

Live: web https://flarelet.vercel.app · API https://flarelet-api.onrender.com (docs at `/docs`).

- **Data:** a public Hugging Face *dataset* (`yisuu24/flarelet-data`) holds a compact copy of the
  DuckDB file and the trained forecast.
- **API:** Render, free web service, built from `backend/Dockerfile` through the Blueprint in
  `render.yaml`. On start-up it opens the port and then downloads the data in the background.
- **Web:** Vercel (Hobby, free) builds `frontend/`.
- **Keep-alive:** UptimeRobot (free) requests `/api/health` every 5 minutes, so the free
  instance never spins down.

## Update the data or the model

```bash
cd backend
uv run hf auth login                                   # once, token with "write" access
uv run python -m scripts.publish_data yisuu24/flarelet-data
```

Then on Render: Manual Deploy → *Restart service* (the instance downloads the new files).

## First-time setup

1. **Render:** Blueprints → New Blueprint Instance → this repository. `render.yaml` sets
   `DATA_REPO`, `CORS_ORIGINS` (the Vercel URL) and `DUCKDB_MEMORY_LIMIT` (the free plan has 512 MB).
2. **Vercel:** import the repository with **Root Directory** `frontend` and the environment
   variable `VITE_API_URL=https://flarelet-api.onrender.com`.
3. **UptimeRobot:** HTTP(s) monitor on `https://flarelet-api.onrender.com/api/health`, every 5 minutes.

## Limits of the free API

- 0.1 CPU: the first calendar for a new area takes 1–2 minutes (Brazil-sized areas longer);
  repeated requests are served from a cache. The default area is pre-computed at start-up.
- The disk is not persistent: data loaded through "Fetch last 7 days" is lost on restart.
- `scripts/publish_space.py` targets Hugging Face Spaces, which now need a PRO plan for Docker.
