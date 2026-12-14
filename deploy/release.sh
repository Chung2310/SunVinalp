#!/usr/bin/env bash
# Runs on the VPS inside /opt/sunvina/<environment>/releases/<run>-<attempt>.
set -euo pipefail
umask 077
stage=$1
image=$2
actor=$3
[[ $stage == staging || $stage == production ]] || exit 1
# Each release, including rollback, must use its own .env.
unset PORT SUNVINA_BIND
root="/opt/sunvina/$stage"
release=$PWD
[[ $release == "$root/releases/"* && -s .env && -s docker-compose.yml ]]
[[ $image =~ ^ghcr.io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]
export CONTAINER_NAME="sunvinalp-$stage"
# Keep the Compose project stable so existing app_data volumes are reused.
export COMPOSE_PROJECT_NAME="sunvina-$stage"
branch=develop
if [[ $stage == production ]]; then branch=production; fi
exec 9>"$root/.deploy.lock"
flock -w 60 9
chmod 600 .env
printf '%s\n' "$image" > image.ref
docker_config=$(mktemp -d)
export DOCKER_CONFIG="$docker_config"
trap 'rm -f "$docker_config/config.json" "$docker_config/pull.log"; rmdir "$docker_config" 2>/dev/null || true' EXIT
docker login ghcr.io -u "$actor" --password-stdin
compose() {
  docker compose --project-name "$COMPOSE_PROJECT_NAME" --env-file .env -f docker-compose.yml "$@"
}
pull_image() {
  local attempt delay log="$docker_config/pull.log"
  for attempt in 1 2 3; do
    if compose pull sunvina 2>&1 | tee "$log"; then
      return 0
    fi
    # Retry only transient containerd ingest failures, always using the pinned digest.
    if ! grep -Eq 'rename .*/ingest/[^ ]+/data .*/blobs/sha256/[^ ]+: no such file or directory' "$log"; then
      return 1
    fi
    if (( attempt < 3 )); then
      delay=$((attempt * 5))
      echo "Containerd lost a layer during pull (attempt $attempt/3). Retrying in ${delay}s." >&2
      sleep "$delay"
    fi
  done
  echo 'Containerd failed to commit a layer three times. Check containerd and Docker logs on the VPS.' >&2
  df -h /var/lib/containerd >&2 || true
  df -i /var/lib/containerd >&2 || true
  return 1
}
export SUNVINA_IMAGE="$image"
# Keep manual Compose commands in the release directory consistent with CI.
sed -i -E '/^[[:space:]]*(export[[:space:]]+)?(CONTAINER_NAME|COMPOSE_PROJECT_NAME|SUNVINA_IMAGE)[[:space:]]*=/d' .env
printf '\nCONTAINER_NAME=%s\nCOMPOSE_PROJECT_NAME=%s\nSUNVINA_IMAGE=%s\n' \
  "$CONTAINER_NAME" "$COMPOSE_PROJECT_NAME" "${image%@*}:$branch" >> .env
# Persist the binding in this release so manual restarts and rollbacks use the same port mapping.
if [[ $stage == staging ]]; then
  sed -i -E '/^[[:space:]]*(export[[:space:]]+)?SUNVINA_BIND[[:space:]]*=/d' .env
  printf '\nSUNVINA_BIND=0.0.0.0\n' >> .env
fi
compose config --quiet
pull_image
# Validate production settings before replacing a healthy process.
compose run --rm --no-deps -T sunvina node --input-type=module - "$stage" <<'NODE'
import {MongoClient} from 'mongodb'
const e=process.env
for (const [service, keys] of Object.entries({
  Cloudinary: ['CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'],
  ERP: ['ERP_URL','ERP_EMAIL','ERP_PASSWORD']
})) {
  console.log(service+' configuration: '+(keys.every(key=>e[key]?.trim())?'present':'incomplete'))
}
for(const name of ['PORT','MONGODB_URI','ADMIN_USERNAME','ADMIN_PASSWORD','JWT_SECRET']){
 if(!e[name]?.trim())throw Error('Missing '+name)
}
if(!/^[1-9][0-9]{0,4}$/.test(e.PORT)||Number(e.PORT)>65535)throw Error('Invalid PORT: expected 1-65535')
if(Buffer.byteLength(e.JWT_SECRET)<32)throw Error('Invalid JWT_SECRET')
const site=e.SITE_URL||''
if(!site&&process.argv[2]!=='staging')throw Error('Missing SITE_URL')
if(site&&!/^https?:\/\/[^/?#\s]+\/?$/.test(site))throw Error('Invalid SITE_URL')
if(site.startsWith('https:')&&e.COOKIE_SECURE!=='true')throw Error('Set COOKIE_SECURE=true for HTTPS')
try {
 const client=new MongoClient(e.MONGODB_URI,{serverSelectionTimeoutMS:6000,...(e.MONGODB_USER?{auth:{username:e.MONGODB_USER,password:e.MONGODB_PASSWORD||''},authSource:e.MONGODB_AUTH_SOURCE||'admin'}:{})})
 try { await client.db().command({ping:1}) } finally { await client.close() }
} catch { console.error('MongoDB check failed'); process.exit(1) }
NODE
# Run the same idempotent catalog initialization while the previous container is still serving.
compose run --rm --no-deps -T sunvina node dist/seed-products.mjs
previous=$(readlink -f "$root/current" || true)
start() {
  # Tag the verified digest locally. Never pull a moving branch tag during deployment.
  local ref="$SUNVINA_IMAGE"
  SUNVINA_IMAGE="${ref%@*}:$branch"
  docker tag "$ref" "$SUNVINA_IMAGE" || return 1
  compose up --no-build --no-deps --force-recreate --pull never -d --wait --wait-timeout 110 sunvina || return 1
  local expected actual
  expected=$(docker image inspect --format '{{.Id}}' "$ref") || return 1
  actual=$(docker inspect --format '{{.Image}}' "$CONTAINER_NAME") || return 1
  [[ -n $expected && $actual == "$expected" ]]
}
if ! start; then
  echo "New release failed health check" >&2
  # Keep only structured event names and reason codes before Compose removes the container.
  docker logs --tail 30 "$CONTAINER_NAME" 2>&1 |
    grep -Eo '"(event|reason)":"[a-zA-Z0-9_.-]{1,80}"' >&2 || true
  if [[ $previous == "$root/releases/"* && -s $previous/image.ref ]]; then
    cd "$previous"
    if ! grep -Fxq "CONTAINER_NAME=sunvinalp-$stage" .env; then
      CONTAINER_NAME="sunvina-$stage"
    fi
    SUNVINA_IMAGE=$(cat image.ref)
    if ! docker image inspect "$SUNVINA_IMAGE" >/dev/null 2>&1 && ! pull_image; then
      echo "Rollback failed: previous image unavailable" >&2
      exit 2
    fi
    if ! start; then
      echo "Rollback failed: previous release is not healthy. Check docker logs $CONTAINER_NAME" >&2
      exit 2
    fi
    echo "Previous release restored" >&2
  else
    echo "No previous release available for rollback" >&2
    compose stop sunvina || true
  fi
  exit 1
fi
if [[ $previous == "$root/releases/"* && $previous != "$release" ]]; then
  ln -sfn "$previous" "$root/previous"
fi
ln -sfn "$release" "$root/current"
echo "Healthy: $CONTAINER_NAME"
