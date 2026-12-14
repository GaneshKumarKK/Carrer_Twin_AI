FROM node:22-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-pip curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV PIP_BREAK_SYSTEM_PACKAGES=1

# Install Python dependencies first for better Docker layer caching (CPU-only PyTorch)
COPY backend/requirements.txt backend/requirements.txt
RUN python3 -m pip install --break-system-packages --no-cache-dir \
    --extra-index-url https://download.pytorch.org/whl/cpu \
    torch \
  && python3 -m pip install --break-system-packages --no-cache-dir -r backend/requirements.txt \
  && python3 -m spacy download en_core_web_sm

COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN corepack enable && pnpm install --frozen-lockfile

COPY . .

RUN python3 scripts/build_vector_index.py
RUN pnpm run build

ENV NODE_ENV=production
ENV PYTHON_BIN=python3
ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -f http://127.0.0.1:${PORT}/api/health || exit 1

CMD ["sh", "-c", "if [ -n \"$DATABASE_URL\" ]; then for i in 1 2 3 4 5; do pnpm exec drizzle-kit push --force && break || sleep 3; done; fi && exec node dist/index.js"]
