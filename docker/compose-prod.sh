#!/usr/bin/env sh
# Обёртка для production Compose (запуск из корня репозитория).
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
ENV_FILE="${ENV_FILE:-.env.production}"
exec docker compose -f docker-compose.production.yml --env-file "$ENV_FILE" "$@"
