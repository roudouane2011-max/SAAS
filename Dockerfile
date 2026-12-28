# ============================================================================
# EL GOLEA CLOUD — Lightweight Production Dockerfile (Optimized for 8GB Acer)
# Multi-stage build: ~95MB final Alpine image, non-root execution, healthcheck.
# ============================================================================

FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Generic personal desktop stub (Windows amd64, no external Go deps).
# The store appends the encrypted per-customer payload to this binary.
FROM golang:1.23-alpine AS stub-builder
WORKDIR /src
COPY desktop-stub ./desktop-stub
RUN mkdir -p /out && cd desktop-stub && \
    GOOS=windows GOARCH=amd64 CGO_ENABLED=0 \
    go build -trimpath -ldflags "-H windowsgui -s -w" -o /out/elgolea-stub.exe .

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

RUN addgroup -S elgolea && adduser -S elgolea -G elgolea

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=stub-builder /out/elgolea-stub.exe /app/server/assets/elgolea-stub.exe
COPY server ./server
COPY database ./database
COPY docs ./docs

RUN mkdir -p /app/data && chown -R elgolea:elgolea /app
USER elgolea

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server/index.mjs"]
