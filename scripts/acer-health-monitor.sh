#!/usr/bin/env bash
# ============================================================================
# EL GOLEA CLOUD — Acer Server (8GB RAM / 128GB SSD) Resource Guardrail Monitor
# Lightweight check designed specifically to protect 8GB RAM from OOM & disk full.
# ============================================================================
set -euo pipefail

RAM_USED_PCT="$(free | awk '/Mem:/ {printf "%.0f", $3/$2 * 100}')"
RAM_AVAIL_MB="$(free -m | awk '/Mem:/ {print $7}')"
DISK_USED_PCT="$(df -P / | awk 'NR==2 {gsub("%",""); print $5}')"
LOAD_AVG="$(uptime | awk -F'load average:' '{print $2}' | xargs)"

echo "============================================================"
echo "🛡️  EL GOLEA CLOUD — Acer Server Health Guardrail Report"
echo "============================================================"
echo "Timestamp   : $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
echo "RAM Used    : ${RAM_USED_PCT}% (Available: ${RAM_AVAIL_MB} MB)"
echo "Disk Used   : ${DISK_USED_PCT}% (128GB SSD limit)"
echo "CPU Load    : ${LOAD_AVG}"
echo "Legacy Rule : EL NAJAH SCHOOL server remains separate & untouched."
echo "------------------------------------------------------------"

if [ "${RAM_USED_PCT}" -ge 85 ]; then
  echo "🚨 ALERT: RAM usage is ${RAM_USED_PCT}%! Do NOT run local Ollama. Inspect docker stats."
elif [ "${RAM_USED_PCT}" -ge 70 ]; then
  echo "⚠️  WARN: RAM usage is ${RAM_USED_PCT}% — nearing 8GB safety threshold."
else
  echo "✅ RAM healthy for current Docker workload."
fi

if [ "${DISK_USED_PCT}" -ge 80 ]; then
  echo "🚨 ALERT: Disk is ${DISK_USED_PCT}% full — run log cleanup & verify offsite backups."
else
  echo "✅ Disk usage safe (${DISK_USED_PCT}%)."
fi
