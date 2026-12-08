#!/bin/bash
# Usage: PERF_LABEL=before tests/perf/run.sh   (needs Postgres on :5433; uses a disposable database `cognicsa_perf`, never production data)
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; cd "$HERE/../.."
. tests/e2e/env.sh
export DATABASE_URL=postgresql://postgres@localhost:5433/cognicsa_perf
PSQL="psql -h localhost -p 5433 -U postgres -q -v ON_ERROR_STOP=1"
$PSQL -tAc "SELECT 1 FROM pg_database WHERE datname='cognicsa_perf'" | grep -q 1 || $PSQL -c 'CREATE DATABASE cognicsa_perf'
npx prisma migrate deploy >/dev/null
if [ "$($PSQL -d cognicsa_perf -tAc 'SELECT count(*) FROM "Keyword"')" = "0" ]; then echo "seeding…"; $PSQL -d cognicsa_perf -f tests/perf/seed.sql; fi
pkill -f "next start" || true; pkill -f next-server || true; pkill -f "tests/e2e/mock.js" || true; sleep 1
(nohup node tests/e2e/mock.js > /tmp/mock.log 2>&1 &)
npx next build >/tmp/perf-build.log 2>&1 || { tail -30 /tmp/perf-build.log; exit 1; }
(nohup npx next start -p 3100 > /tmp/perf-start.log 2>&1 &); sleep 6
NODE_PATH=$(npm root -g) node tests/perf/perf.js
pkill -f "next start" || true; pkill -f next-server || true; pkill -f "tests/e2e/mock.js" || true
