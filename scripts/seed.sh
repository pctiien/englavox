#!/usr/bin/env bash
# Apply the test seed data to a running local Postgres (docker compose service).
# Idempotent: safe to run multiple times.
set -euo pipefail
cd "$(dirname "$0")/.."
docker exec -i ielts_postgres psql -U "${DATABASE_USERNAME:-postgres}" -d "${POSTGRES_DB:-ielts_speaking}" \
  < backend-springboot/src/main/resources/db/seed/R__seed_test_data.sql
echo "Seed data applied."
