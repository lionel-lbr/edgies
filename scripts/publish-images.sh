#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: bash scripts/publish-images.sh <web|server> [env-file]
       bash scripts/publish-images.sh <web|server> --env-file <env-file>
       bash scripts/publish-images.sh <web|server> [--env-file <env-file>] [--tag <tag>]

Environment overrides:
  PUSH_REGISTRY              Registry used for push tags. Default: registry.cluster-k
  IMAGE_TAG                  Image tag fallback. Default: current git commit
  VITE_EDGIES_API_WS_URL     Web build WebSocket URL. Default comes from Dockerfile

Env file:
  Shell-compatible file loaded before reading environment overrides.
  Defaults to .env at the project root when not provided.
  Example:
    PUSH_REGISTRY=registry.cluster-k
    VITE_EDGIES_API_WS_URL=wss://edgies-api.example.com/ws
USAGE
}

target="${1:-}"
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
project_root="$(cd "${script_dir}/.." && pwd)"
env_file="${project_root}/.env"
tag=""

case "$target" in
  web | server)
    ;;
  -h | --help)
    usage
    exit 0
    ;;
  *)
    usage >&2
    exit 1
    ;;
esac

shift
while [[ "$#" -gt 0 ]]; do
  case "$1" in
    --env-file)
      if [[ "$#" -lt 2 ]]; then
        usage >&2
        exit 1
      fi
      env_file="$2"
      shift 2
      ;;
    --tag)
      if [[ "$#" -lt 2 ]]; then
        usage >&2
        exit 1
      fi
      tag="$2"
      shift 2
      ;;
    -*)
      usage >&2
      exit 1
      ;;
    *)
      if [[ "$env_file" != "${project_root}/.env" ]]; then
        usage >&2
        exit 1
      fi
      env_file="$1"
      shift
      ;;
  esac
done

if [[ -n "$env_file" ]]; then
  if [[ ! -f "$env_file" ]]; then
    echo "Env file not found: ${env_file}" >&2
    exit 1
  fi

  set -a
  # shellcheck source=/dev/null
  source "$env_file"
  set +a
fi

push_registry="${PUSH_REGISTRY:-registry.cluster-k}"
image_tag="${tag:-${IMAGE_TAG:-}}"
if [[ -z "$image_tag" ]]; then
  image_tag="$(git -C "$project_root" rev-parse --short HEAD)"
fi
image_name="edgies-${target}"
image="${push_registry}/${image_name}:${image_tag}"
dockerfile="packages/${target}/Dockerfile"

echo "Building ${image}"
if [[ "$target" == "web" && -n "${VITE_EDGIES_API_WS_URL:-}" ]]; then
  docker build \
    --platform linux/amd64 \
    -f "$dockerfile" \
    -t "$image" \
    --build-arg "VITE_EDGIES_API_WS_URL=${VITE_EDGIES_API_WS_URL}" \
    .
else
  docker build \
    --platform linux/amd64 \
    -f "$dockerfile" \
    -t "$image" \
    .
fi

echo "Pushing ${image}"
docker push "$image"
