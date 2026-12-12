#!/usr/bin/env bash
# Runs on GitHub's runner. Only deployment files leave this workspace.
set -euo pipefail
umask 077
: "${SSH_HOST:?}" "${SSH_USER:?}" "${SSH_KEY:?}" "${ENV_FILE_CONTENT:?}" "${GHCR_TOKEN:?}" "${RUNNER_TEMP:?}"
[[ $DEPLOY_ENV =~ ^(staging|production)$ && $IMAGE_REF =~ ^ghcr.io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]
actor_pattern='^[][a-zA-Z0-9_.-]+$'
[[ $GITHUB_RUN_ID =~ ^[0-9]+$ && $GITHUB_RUN_ATTEMPT =~ ^[0-9]+$ && $GITHUB_ACTOR =~ $actor_pattern ]] || exit 1
port=${SSH_PORT:-22}
[[ $port =~ ^[0-9]+$ ]]
tmp=$(mktemp -d)
trap 'rm -f "$tmp/key" "$tmp/.env"; rmdir "$tmp"' EXIT
printf '%s\n' "$SSH_KEY" | tr -d '\r' > "$tmp/key"
hosts="$RUNNER_TEMP/sunvina_known_hosts"
check=yes
if [[ ! -s $hosts ]]; then
  echo "First SSH connection for $DEPLOY_ENV or cache miss: trusting the first host key."
  check=accept-new
fi
printf '%s\n' "$ENV_FILE_CONTENT" | tr -d '\r' > "$tmp/.env"
remote=(ssh -i "$tmp/key" -p "$port" -o BatchMode=yes -o ConnectTimeout=20
  -o "HostKeyAlias=sunvina-$DEPLOY_ENV" -o "UserKnownHostsFile=$hosts" -o UpdateHostKeys=no)
target="/opt/sunvina/$DEPLOY_ENV/releases/$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
tar -cf - docker-compose.yml deploy/release.sh -C "$tmp" .env |
  "${remote[@]}" -o "StrictHostKeyChecking=$check" "$SSH_USER@$SSH_HOST" "umask 077; mkdir -p '$target' && tar -xf - -C '$target'"
printf '%s\n' "$GHCR_TOKEN" |
  "${remote[@]}" -o StrictHostKeyChecking=yes "$SSH_USER@$SSH_HOST" "cd '$target' && bash deploy/release.sh '$DEPLOY_ENV' '$IMAGE_REF' '$GITHUB_ACTOR'"
