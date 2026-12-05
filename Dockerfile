FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg rclone \
    && python -m pip install --no-cache-dir uv \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pyproject.toml uv.lock README.md ./
COPY src ./src

ENV SERVICE="cloudview"

RUN uv sync --frozen --no-dev \
    && useradd --create-home --uid 10001 ${SERVICE} \
    && mkdir -p /data \
    && chown ${SERVICE}:${SERVICE} /data

ENV PATH="/app/.venv/bin:${PATH}"

USER ${SERVICE}

WORKDIR /home/${SERVICE}

ENTRYPOINT ["sh", "-c", "exec \"$SERVICE\" \"$@\"", "--"]
CMD ["local:/data"]