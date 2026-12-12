#!/usr/bin/env bash
# Runs on GitHub's runner. Only deployment files leave this workspace.
set -euo pipefail
umask 077
: "${SSH_HOST:?}" "${SSH_USER:?}" "${SSH_KEY:?}" "${ENV_FILE_CONTENT:?}" "${GHCR_TOKEN:?}" "${RUNNER_TEMP:?}"
[[ $DEPLOY_ENV =~ ^(staging|production)$ && $IMAGE_REF =~ ^ghcr.io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]
actor_pattern='^[][a-zA-Z0-9_.-]+$'
[[ $GITHUB_RUN_ID =~ ^[0-9]+$ && $GITHUB_RUN_ATTEMPT =~ ^[0-9]+$ && $GITHUB_ACTOR =~ $actor_pattern ]] || exit 1
# Values copied from a connection string or a .env file can include CRLF or quotes.
setting() {
  local value=$1
  value=${value#"${value%%[![:space:]]*}"}
  value=${value%"${value##*[![:space:]]}"}
  value=${value#"$2="}
  case "$value" in
    \"*\") value=${value:1:-1} ;;
    \'*\') value=${value:1:-1} ;;
  esac
  printf '%s' "$value"
}
host=$(setting "$SSH_HOST" SSH_HOST)
user=$(setting "$SSH_USER" SSH_USER)
port=$(setting "${SSH_PORT:-22}" SSH_PORT)
[[ $port =~ ^[0-9]+$ ]] || { echo 'Check SSH_PORT: expected a port number.' >&2; exit 1; }
host=${host#ssh://}
host=${host%/}
if [[ $host == *:* && $host != *:*:* ]]; then host=${host%:"$port"}; fi
if [[ $user == *@* ]]; then
  [[ ${user#*@} == "${host##*@}" ]] || { echo 'SSH_USER should contain only the login name.' >&2; exit 1; }
  user=${user%@*}
fi
host=${host#"$user@"}
[[ $user =~ ^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$ ]] || { echo 'Check SSH_USER: expected a VPS login name only.' >&2; exit 1; }
[[ $host =~ ^[a-zA-Z0-9:][a-zA-Z0-9.:-]*$ ]] || { echo 'Check SSH_HOST: expected a VPS hostname or IP.' >&2; exit 1; }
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
remote=(ssh -l "$user" -i "$tmp/key" -p "$port" -o BatchMode=yes -o ConnectTimeout=20
  -o "HostKeyAlias=sunvina-$DEPLOY_ENV" -o "UserKnownHostsFile=$hosts" -o UpdateHostKeys=no)
target="/opt/sunvina/$DEPLOY_ENV/releases/$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
tar -cf - docker-compose.yml deploy/release.sh -C "$tmp" .env |
  "${remote[@]}" -o "StrictHostKeyChecking=$check" "$host" "umask 077; mkdir -p '$target' && tar -xf - -C '$target'"
printf '%s\n' "$GHCR_TOKEN" |
  "${remote[@]}" -o StrictHostKeyChecking=yes "$host" "cd '$target' && bash deploy/release.sh '$DEPLOY_ENV' '$IMAGE_REF' '$GITHUB_ACTOR'"
