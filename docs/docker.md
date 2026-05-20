# Docker

## Файлы Compose

| Файл | Назначение |
|------|------------|
| `docker-compose.yml` | Разработка (HTTP, порты qdrant/ollama опционально) |
| `docker-compose.production.yml` | Продакшен (HTTPS, внутренняя сеть) |
| `docker-compose.prod.yml` | Устаревший overlay (используйте production.yml) |

## Сервисы (production)

| Сервис | Образ / сборка | Порты (хост) | Сеть |
|--------|----------------|--------------|------|
| `nginx` | nginx:1.27-alpine | 80, 443 | edge + internal |
| `frontend` | build `./frontend` | — | internal |
| `backend` | build `./backend` | — | internal |
| `qdrant` | qdrant/qdrant:v1.14.1 | — | internal |
| `ollama` | ollama/ollama:0.5.7 | — | internal |
| `index-worker` | backend + worker cmd | — | internal (профиль `worker`) |

## Тома (постоянное хранение)

| Том | Монтирование | Данные |
|-----|--------------|--------|
| `qdrant_data` | `/qdrant/storage` | Векторный индекс |
| `ollama_data` | `/root/.ollama` | Модели LLM |
| `backend_logs` | `/app/logs` | Логи Winston |
| Bind на хосте | `${KB_VAULT_HOST_PATH}:/vault:ro` | Obsidian vault |

Имена томов: `${COMPOSE_PROJECT_NAME}_qdrant_data` и т.д.

## Сети

```yaml
networks:
  edge:      # nginx ↔ хост
  internal:  # internal: true — без выхода в интернет из контейнеров data plane
```

## Файлы окружения

```
.env.production          → подстановка в Compose (KB_VAULT_HOST_PATH, порты)
backend/.env.production  → секреты и настройки приложения (RAG, auth)
```

Backend также получает:

```yaml
environment:
  NODE_ENV: production
  KB_AUTO_INDEX: "false"   # watcher в API выключен; используйте worker
```

## Проверки здоровья (healthchecks)

| Сервис | Проверка |
|--------|----------|
| frontend | `wget` → `/` |
| backend | `fetch` → `/api/health` |
| qdrant | `wget` → `/readyz` |
| ollama | `wget` → `:11434/` |

У nginx `depends_on` с `condition: service_healthy` для frontend и backend.

## Лимиты ресурсов (production)

В `docker-compose.production.yml` (переопределение через env):

- `BACKEND_MEM_LIMIT` (по умолчанию 1g)
- `OLLAMA_MEM_LIMIT` (по умолчанию 8g)
- `QDRANT_MEM_LIMIT` (по умолчанию 2g)

## Команды

```bash
# Запуск production
docker compose -f docker-compose.production.yml --env-file .env.production up -d --build

# Логи
docker compose -f docker-compose.production.yml logs -f backend nginx

# Shell в backend
docker compose -f docker-compose.production.yml exec backend sh

# Индексация
docker compose -f docker-compose.production.yml exec backend npm run index

# Обёртка
./docker/compose-prod.sh ps
```

## Разработка

```bash
cp backend/.env.example backend/.env
docker compose up -d --build
```

- Nginx: `nginx.dev.conf` (HTTP :80)
- Qdrant: `localhost:6333` (если порт проброшен)
- Ollama: `localhost:11434`

## Заметки по Dockerfile

- **backend**: multi-stage build, `NODE_ENV=production`, healthcheck в образе
- **frontend**: сборка Vite → nginx alpine отдаёт статическое SPA

## GPU (Ollama)

Раскомментируйте `deploy.resources.reservations.devices` в `docker-compose.production.yml` для NVIDIA.

См. [ollama.md](./ollama.md).
