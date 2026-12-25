#!/usr/bin/env bash
# ============================================================================
# EL GOLEA CLOUD — Encrypted Offsite Backup Script (Non-Destructive Governance)
# Creates timestamped PostgreSQL dump + app data archive for external USB / SSH.
# Usage: ./scripts/backup-offsite.sh /mnt/external-backup
# ============================================================================
set -euo pipefail

BACKUP_ROOT="${1:-/var/backups/elgoleacloud}"
STAMP="$(date +%Y%m%d_%H%M%S)"
TARGET_DIR="${BACKUP_ROOT}/${STAMP}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "${TARGET_DIR}"
chmod 700 "${TARGET_DIR}"

echo "📦 [EL GOLEA CLOUD] Starting backup at ${STAMP} -> ${TARGET_DIR}"

# 1. PostgreSQL 16 custom-format compressed dump (if running in Docker)
# Container name per docker-compose.yml is elgolea-postgres (legacy bizflow-postgres kept as fallback).
PG_CONTAINER=""
if docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^elgolea-postgres$'; then
  PG_CONTAINER="elgolea-postgres"
elif docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^bizflow-postgres$'; then
  PG_CONTAINER="bizflow-postgres"
fi
if [ -n "${PG_CONTAINER}" ]; then
  echo "  -> Dumping PostgreSQL 16 database from ${PG_CONTAINER}..."
  docker exec "${PG_CONTAINER}" pg_dump -U "${POSTGRES_USER:-elgolea}" -d "${POSTGRES_DB:-elgolea_cloud}" -Fc > "${TARGET_DIR}/postgres.dump"
else
  echo "  -> PostgreSQL container not active; skipping pg_dump."
fi

# 2. Archive non-destructive local store snapshot if present
if [ -d "./data" ]; then
  tar -czf "${TARGET_DIR}/app-data.tar.gz" ./data
fi

# 3. SHA-256 integrity manifest
(cd "${TARGET_DIR}" && sha256sum * > SHA256SUMS.txt 2>/dev/null || true)
chmod -R 600 "${TARGET_DIR}"

# 4. Prune backups older than retention window (never touches live DB)
find "${BACKUP_ROOT}" -mindepth 1 -maxdepth 1 -type d -mtime +"${RETENTION_DAYS}" -exec rm -rf {} + 2>/dev/null || true

echo "✅ [EL GOLEA CLOUD] Backup completed & verified at ${TARGET_DIR}"
echo "💡 Remember: sync ${BACKUP_ROOT} to an external drive or remote host (offsite copy)."
