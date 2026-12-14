#!/usr/bin/env bash
set -euo pipefail
base=$(pwd)
root=$(mktemp -d "$base/release-XXXXXX")
export root
trap 'cd "$base" && rm -rf -- "$root"' EXIT
export GHCR_TOKEN=test SSH_HOST=host SSH_USER=test RUNNER_TEMP="$root" SSH_PORT=22 SSH_KEY=key ENV_FILE_CONTENT=dummy GITHUB_RUN_ID=41 GITHUB_RUN_ATTEMPT=1 DEPLOY_ENV=staging GITHUB_ACTOR=chung2310
IMAGE_REF="ghcr.io/chung2310/sunvinalp@sha256:$(printf '1%.0s' {1..64})"
export IMAGE_REF
ssh() {
  [[ $1 == -l && $2 == test && ${*: -2:1} == host ]] || return 1
  [[ "$*" == *"UserKnownHostsFile=$RUNNER_TEMP/sunvina_known_hosts"* ]] || return 1
  if [[ -s $RUNNER_TEMP/sunvina_known_hosts ]]; then
    [[ "$*" == *StrictHostKeyChecking=yes* ]] || return 1
  else
    [[ "$*" == *StrictHostKeyChecking=accept-new* ]] || return 1
    echo public-host-key > "$RUNNER_TEMP/sunvina_known_hosts"
  fi
  cat >/dev/null
}
export -f ssh
bash deploy/upload.sh
SSH_USER=$'  test\r\n' SSH_HOST=$'host\n' bash deploy/upload.sh
SSH_USER='test@host' SSH_HOST='ssh://host:22' bash deploy/upload.sh
echo 'Upload simulation passed'
sed "s|^root=.*|root='$root'|" deploy/release.sh > "$root/script.sh"
docker(){
 if [[ $1 == login ]]; then cat >/dev/null; return 0; fi
 if [[ "$*" == *' pull sunvina' ]]; then
   echo "$SUNVINA_IMAGE" >> "$root/pulls"
   if [[ ${PULL_ERROR:-} == denied ]]; then echo 'denied' >&2; return 1; fi
   if (( $(wc -l < "$root/pulls") <= ${PULL_FAILURES:-0} )); then
     echo 'failed commit on ref "layer-sha256:abc": commit failed: rename /var/lib/containerd/io.containerd.content.v1.content/ingest/def/data /var/lib/containerd/io.containerd.content.v1.content/blobs/sha256/abc: no such file or directory' >&2
     return 1
   fi
   return 0
 fi
 if [[ $1 == tag ]]; then
   printf '%s\n' "$2" > "$root/digest"
   echo "$3" > "$root/tag"
   return 0
 fi
 if [[ $1 == image && $2 == inspect && $3 == --format ]]; then echo "$5"; return 0; fi
 if [[ $1 == inspect ]]; then cat "$root/digest"; return 0; fi
 if [[ "$*" == *' run '* ]]; then cat >/dev/null; return "$PREFLIGHT"; fi
 if [[ "$*" == *' up '* ]]; then
   grep '^SUNVINA_BIND=' .env >> "$root/bind"
   [[ $SUNVINA_IMAGE == "$(cat "$root/tag")" ]] || return 1
   echo "$SUNVINA_IMAGE $CONTAINER_NAME $COMPOSE_PROJECT_NAME" > "$root/names"
   cat "$root/digest" >> "$root/up"
   if [[ $FAIL_REF == all || $(cat "$root/digest") == "$FAIL_REF" ]]; then return 1; fi
 fi
 return 0
}
flock(){ :; }
sleep(){ echo "$1" >> "$root/delays"; }
df(){ :; }
ln(){ echo "$2" > "$3"; }
readlink(){ cat "$2" 2>/dev/null; }
export -f docker flock ln readlink sleep df
export FAIL_REF=none PREFLIGHT=0
deploy(){
 mkdir -p "$root/releases/$1"
 cd "$root/releases/$1"
 cp "$base/docker-compose.yml" .
 echo SUNVINA_BIND=127.0.0.1 > .env
 bash "$root/script.sh" "${2:-staging}" "$IMAGE_REF" demo </dev/null
}
deploy 1
[[ $(cat "$root/names") == 'ghcr.io/chung2310/sunvinalp:develop sunvinalp-staging sunvina-staging' ]]
grep -Fxq 'SUNVINA_IMAGE=ghcr.io/chung2310/sunvinalp:develop' .env
[[ $(cat "$root/bind") == SUNVINA_BIND=0.0.0.0 ]]
before=$IMAGE_REF
IMAGE_REF="ghcr.io/chung2310/sunvinalp@sha256:$(printf '2%.0s' {1..64})"
FAIL_REF=$IMAGE_REF
if deploy 2; then exit 1; fi
[[ $(tail -1 "$root/bind") == SUNVINA_BIND=0.0.0.0 ]]
[[ $(tail -1 "$root/up") == "$before" && $(wc -l < "$root/up") -eq 3 ]]
FAIL_REF=none
deploy 3
[[ $(cat "$root/current") == "$root/releases/3" ]]
echo 'Rollback and recovery simulation passed'
PREFLIGHT=1
if deploy 4; then exit 1; fi
[[ $(wc -l < "$root/up") -eq 4 && $(cat "$root/current") == "$root/releases/3" ]]
echo 'Preflight failure left current release untouched'
PREFLIGHT=0
FAIL_REF=all
if deploy 5; then exit 1; else status=$?; fi
[[ $status == 2 && $(cat "$root/current") == "$root/releases/3" ]]
echo 'Rollback failure returned a distinct error'
FAIL_REF=none
deploy 6 production
[[ $(cat "$root/names") == 'ghcr.io/chung2310/sunvinalp:production sunvinalp-production sunvina-production' ]]
[[ $(tail -1 "$root/bind") == SUNVINA_BIND=127.0.0.1 ]]
echo 'Staging publishes IPv4 while production and rollback use their own configuration'
up_count=$(wc -l < "$root/up")
: > "$root/pulls"
if PULL_FAILURES=3 deploy 7; then exit 1; fi
[[ $(wc -l < "$root/pulls") -eq 3 && $(cat "$root/delays") == $'5\n10' ]]
: > "$root/pulls"
if PULL_ERROR=denied deploy 8; then exit 1; fi
[[ $(wc -l < "$root/pulls") -eq 1 && $(wc -l < "$root/up") -eq $up_count ]]
[[ $(cat "$root/current") == "$root/releases/6" ]]
: > "$root/pulls"
PULL_FAILURES=1 deploy 9
[[ $(cat "$root/pulls") == "$IMAGE_REF"$'\n'"$IMAGE_REF" && $(cat "$root/current") == "$root/releases/9" ]]
echo 'Transient layer errors retry by digest, persistent failures preserve the current release'
