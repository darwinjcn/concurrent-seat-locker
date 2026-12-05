#!/usr/bin/env bash
set -euo pipefail
STRATEGIES=("naive" "pessimistic" "optimistic" "redis_hold")
OUT=results/$(date +%F)
mkdir -p "$OUT"
DSN="postgresql://app:app@localhost:5432/booking"

for s in "${STRATEGIES[@]}"; do
  echo "== $s =="
  EVENT_ID=$(psql "$DSN" -Atc "SELECT id FROM events ORDER BY created_at DESC LIMIT 1")
  STRATEGY=$s EVENT_ID=$EVENT_ID k6 run \
    --summary-export "$OUT/${s}_single_seat.json" scenarios/single_seat.js || true
  python verify.py "$EVENT_ID" | tee "$OUT/${s}_verify.txt" || true
done
