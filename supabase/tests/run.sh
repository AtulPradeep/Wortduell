#!/usr/bin/env bash
# Spins up a throwaway Postgres, applies the auth stub + migrations and runs all tests.
# Stops with an error as soon as one statement fails.
set -euo pipefail
cd "$(dirname "$0")/.."
docker rm -f wd-pg >/dev/null 2>&1 || true
docker run -d --name wd-pg -e POSTGRES_PASSWORD=pw postgres:17-alpine >/dev/null
# the image restarts once while initialising: wait for the final server
until docker exec wd-pg psql -h 127.0.0.1 -U postgres -c 'select 1' >/dev/null 2>&1; do sleep 1; done
run() {
  local out
  if ! out=$(docker exec -i wd-pg psql -U postgres -v ON_ERROR_STOP=1 -q 2>&1); then
    echo "$out" | grep -E "ERROR|CONTEXT|FAILED" | tail -5
    exit 1
  fi
  echo "$out" | grep -E "NOTICE|PASSED" | sed 's/^psql:<stdin>:[0-9]*: //' || true
}
for f in tests/00_auth_stub.sql migrations/*.sql; do echo "== $f"; run < "$f"; done
echo "== tests/01_game_flow.sql"
# inject the word fixture and the reset script (strip its begin/commit) at their markers
awk -v fx="tests/fixture_words.sql" -v rs="optional/reset_game.sql" '
  /^-- @FIXTURE/ { while ((getline l < fx) > 0) print l; next }
  /^-- @RESET/   { while ((getline l < rs) > 0) if (l !~ /^(begin|commit);/) print l; next }
  { print }' tests/01_game_flow.sql > /tmp/wd-01.sql
run < /tmp/wd-01.sql
for f in tests/02_social.sql tests/03_account.sql tests/04_safety.sql tests/05_scope_usage.sql tests/06_word_fixes.sql tests/07_xp_penalties.sql tests/08_task_penalties.sql tests/09_game_xp.sql tests/10_year_challenge.sql tests/11_player_profile_notes.sql tests/12_player_sync.sql tests/13_survival.sql; do echo "== $f"; run < "$f"; done
[[ "${KEEP_DB:-}" == "1" ]] || docker rm -f wd-pg >/dev/null
