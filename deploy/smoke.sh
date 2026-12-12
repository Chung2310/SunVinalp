#!/usr/bin/env bash
set -euo pipefail
[[ ${CI:-} == true && ${COMPOSE_PROJECT_NAME:-} == sunvina-ci && ! -e .env ]] || exit 1
umask 077
ci_port=${PORT:-$(shuf -i 10000-30000 -n 1)}
printf 'PORT=%s\nADMIN_USERNAME=ci-admin\nADMIN_PASSWORD=%s\nJWT_SECRET=%s\nSITE_URL=http://localhost:%s\n' \
  "$ci_port" "$(openssl rand -hex 20)" "$(openssl rand -hex 48)" "$ci_port" > .env
cleanup() {
  docker compose down --volumes --remove-orphans
  rm -f .env
}
trap cleanup EXIT
docker compose -f docker-compose.yml config --quiet
docker compose config --quiet
docker compose up -d --no-build --wait --wait-timeout 150
docker compose exec -T sunvina sh -ec 'test "$(id -u)" != 0 && test -w /app/data && test ! -e /app/.env && test ! -e /app/src'
docker compose exec -T sunvina node --input-type=module < deploy/smoke.mjs
docker compose exec -T sunvina node --input-type=module < tests/admin-content.mjs
docker compose exec -T sunvina node dist/seed-products.mjs | grep -F '"inserted":0,'
docker image inspect sunvinalp:ci --format 'Image size: {{.Size}} bytes'
