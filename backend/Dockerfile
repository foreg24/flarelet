# Backend image for Render (free web service), Hugging Face Spaces or any container host.
# The database is not baked in: on start-up scripts.fetch_data downloads it from the
# Hugging Face dataset named in DATA_REPO (see deploy/README.md).
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /usr/local/bin/uv
RUN useradd -m -u 1000 user
USER user
WORKDIR /home/user/app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PATH="/home/user/app/.venv/bin:$PATH"
COPY --chown=user pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY --chown=user app ./app
COPY --chown=user scripts ./scripts
RUN mkdir -p data
EXPOSE 7860
CMD ["sh", "-c", "python -m scripts.fetch_data && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
