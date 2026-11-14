# Deploying Flarelet for free

- **Data:** a Hugging Face *dataset* holds the DuckDB file and the trained forecast.
- **API:** a Hugging Face *Space* (Docker SDK, free CPU: 2 vCPU, 16 GB RAM) runs `backend/Dockerfile`
  and downloads the data on start-up.
- **Web:** Vercel (Hobby, free) builds `frontend/`.

## 1. Data → Hugging Face dataset

```bash
cd backend
uv run hf auth login                                   # token with "write" access
uv run python -m scripts.publish_data <user>/flarelet-data
```

FIRMS data is public, so the dataset can be public. If you make it private, add an
`HF_TOKEN` secret (read access) to the Space.

## 2. API → Hugging Face Space

Create a Space with SDK **Docker**, then push the contents of `backend/` to it, with
this header at the top of the Space's `README.md`:

```yaml
---
title: Flarelet API
sdk: docker
app_port: 7860
---
```

Space settings → Variables:

| Name | Value |
|---|---|
| `DATA_REPO` | `<user>/flarelet-data` |
| `CORS_ORIGINS` | `https://<your-app>.vercel.app` |
| `FIRMS_MAP_KEY` | (secret, optional) enables "fetch last N days" beyond 7 days |

The API is then at `https://<user>-<space>.hf.space` (docs at `/docs`).

## 3. Web → Vercel

Import the GitHub repo in Vercel with **Root Directory** `frontend` (Vite is detected
automatically) and the environment variable `VITE_API_URL=https://<user>-<space>.hf.space`.

## Notes

- A free Space sleeps after ~48 h without visits; the first request then takes a minute.
- Its disk is not persistent: data loaded through the API is lost on restart. Reload by
  re-running `publish_data` from a local copy and restarting the Space.
