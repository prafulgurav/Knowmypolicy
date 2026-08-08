# syntax=docker/dockerfile:1
# ---------------------------------------------------------------------------
# KnowMyPolicy — single-image build for Google Cloud Run.
# Builds the React SPA and the Express/TypeScript API, then serves both from
# one origin: the API on /api/* and the SPA (with client-side routing) for
# everything else. Cloud Run provides $PORT; the server reads it.
# ---------------------------------------------------------------------------

# 1) Build the frontend SPA -> /app/dist
FROM node:20-bookworm-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json vite.config.ts index.html ./
COPY public ./public
COPY src ./src
RUN npm run build

# 2) Build the backend -> /app/server/dist
FROM node:20-bookworm-slim AS api
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
# --ignore-scripts: this stage only compiles TypeScript (needs the type
# packages, not better-sqlite3's native binary), so skip native install here.
RUN npm ci --ignore-scripts
COPY server/tsconfig.json ./
COPY server/src ./src
RUN npm run build

# 3) Runtime: production deps only + built artifacts
FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/server
# Install only production dependencies (better-sqlite3 needs build toolchain).
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=api /app/server/dist ./dist
# The SPA is served from ../dist relative to the server working dir.
COPY --from=web /app/dist /app/dist

# SQLite data dir (ephemeral on Cloud Run — mount a volume / use Cloud SQL for
# durable storage in production).
RUN mkdir -p /app/server/data
ENV DB_PATH=/app/server/data/knowmypolicy.db
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/index.js"]
