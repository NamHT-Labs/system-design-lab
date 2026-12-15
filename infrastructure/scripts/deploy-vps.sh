#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 3 ]]; then
  printf 'Expected API, Web, and migration SHA-256 digests.\n' >&2
  exit 1
fi
for digest in "$@"; do
  [[ "$digest" =~ ^sha256:[a-f0-9]{64}$ ]] || exit 1
done

cd "$HOME/system-design-lab-deploy"
exec 9>.deploy.lock
flock -n 9
umask 077

export SDL_API_IMAGE="ghcr.io/namht-labs/system-design-lab-api@$1"
export SDL_WEB_IMAGE="ghcr.io/namht-labs/system-design-lab-web@$2"
export SDL_FLYWAY_IMAGE="ghcr.io/namht-labs/system-design-lab-migration@$3"

compose=(docker compose --env-file .env -f compose.yaml -f compose.prod.yaml)
"${compose[@]}" config --quiet
"${compose[@]}" --profile migration pull api web flyway
"${compose[@]}" up --no-build --wait --wait-timeout 90 postgres
"${compose[@]}" run --rm --no-deps flyway migrate
"${compose[@]}" run --rm --no-deps flyway validate
"${compose[@]}" up --no-build --wait --wait-timeout 120 api web
"${compose[@]}" exec -T api wget -qO- http://127.0.0.1:4000/health/ready
"${compose[@]}" exec -T web wget -qO /dev/null http://127.0.0.1:8080/playground/

release_file=$(mktemp .release.env.XXXXXX)
trap 'rm -f -- "$release_file"' EXIT
printf '%s\n' "SDL_API_IMAGE=$SDL_API_IMAGE" "SDL_WEB_IMAGE=$SDL_WEB_IMAGE" \
  "SDL_FLYWAY_IMAGE=$SDL_FLYWAY_IMAGE" > "$release_file"
mv -f -- "$release_file" .release.env
