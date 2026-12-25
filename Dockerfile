# ============================================================================
# EL GOLEA CLOUD — Lightweight Production Dockerfile (Optimized for 8GB Acer)
# Multi-stage build: ~95MB final Alpine image, non-root execution, healthcheck.
# ============================================================================

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

RUN addgroup -S elgolea && adduser -S elgolea -G elgolea

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY server ./server
COPY database ./database
COPY docs ./docs

RUN mkdir -p /app/data && chown -R elgolea:elgolea /app
USER elgolea

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server/index.mjs"]
