#!/usr/bin/env bash
# Spins up a throwaway Postgres, applies the auth stub + migrations and runs the game-flow test.
set -euo pipefail
cd "$(dirname "$0")/.."
docker rm -f wd-pg >/dev/null 2>&1 || true
docker run -d --name wd-pg -e POSTGRES_PASSWORD=pw postgres:17-alpine >/dev/null
until docker exec wd-pg pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done
sleep 1
run() { docker exec -i wd-pg psql -U postgres -v ON_ERROR_STOP=1 -q 2>&1 | grep -E "NOTICE|ERROR|PASSED|CONTEXT" | sed 's/^psql:<stdin>:[0-9]*: //' || true; }
for f in tests/00_auth_stub.sql migrations/*.sql; do echo "== $f"; run < "$f"; done
echo "== tests/01_game_flow.sql"
# inject the word fixture and the reset script (strip its begin/commit) at their markers
awk -v fx="tests/fixture_words.sql" -v rs="optional/reset_game.sql" '
  /^-- @FIXTURE/ { while ((getline l < fx) > 0) print l; next }
  /^-- @RESET/   { while ((getline l < rs) > 0) if (l !~ /^(begin|commit);/) print l; next }
  { print }' tests/01_game_flow.sql | run
echo "== tests/02_social.sql"
run < tests/02_social.sql
echo "== tests/03_account.sql"
run < tests/03_account.sql
[[ "${KEEP_DB:-}" == "1" ]] || docker rm -f wd-pg >/dev/null
