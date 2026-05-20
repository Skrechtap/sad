## Fullstack AI Chat (Vue + Express + Ollama + LangChain + Qdrant)

Production-ready каркас fullstack AI chat приложения:
- **Frontend**: Vue 3 + Vite + TailwindCSS
- **Backend**: Node.js + Express (Clean Architecture / модульная структура)
- **AI**: Ollama
- **RAG**: LangChain
- **Vector DB**: Qdrant
- **Knowledge base**: Obsidian vault (Markdown)
- **Deploy**: Docker Compose + Nginx

### Структура

```
/frontend
/backend
/nginx
/docker
/docs          — полная техническая документация (см. docs/README.md)
```

### Техническая документация

**[docs/README.md](docs/README.md)** — оглавление:

- [Архитектура](docs/architecture.md) · [RAG](docs/rag.md) · [Безопасность](docs/security.md)
- [Развёртывание](docs/deployment.md) · [Docker](docs/docker.md) · [Nginx](docs/nginx.md)
- [Ollama](docs/ollama.md) · [Qdrant](docs/qdrant.md) · [Индексация](docs/indexing.md)
- [Устранение неполадок](docs/troubleshooting.md) · [Продакшен](docs/production-recommendations.md)

### Быстрый старт (Docker Compose)

1) Подготовьте переменные окружения.

```bash
cp backend/.env.example backend/.env
```

2) Запуск (разработка, HTTP):

```bash
docker compose up -d --build
```

3) **Production** (рекомендуется — отдельный compose, internal network, volumes):

```bash
cp .env.production.example .env.production
cp backend/.env.production.example backend/.env.production
# TLS: nginx/ssl/fullchain.pem + privkey.pem
docker compose -f docker-compose.production.yml --env-file .env.production up -d --build
```

См. `docker/DEPLOY-PRODUCTION.md`.

Альтернатива (overlay на dev compose):

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

4) Открыть (только из корпоративной сети + SSO):
- Dev: `http://localhost`
- Prod: `https://ai-chat.corp.local` (имя из `nginx/conf.d/00-server-name.conf`)
- Health: `GET /api/health` (публичный на backend, internal-only на nginx edge)
- Сессия: `GET /api/auth/me` (доменные заголовки от proxy)

**Nginx:** `nginx/PRODUCTION.md` · **Аутентификация:** `nginx/CORPORATE-AUTH.md`

### Безопасность vault

- Vault доступен **только backend** (Docker volume `:/vault:ro`, не frontend)
- Нет прямой раздачи файлов; обход каталогов и symlink escape блокируются
- См. `docker/VAULT-SECURITY.md`

### Корпоративное логирование (backend)

- **Winston** + ежедневная ротация (`winston-daily-rotate-file`)
- Категории: request, AI, security, suspicious, error, app
- Структурированный JSON в production; см. `docker/LOGGING.md`
- Переменные: `LOG_DIR`, `LOG_LEVEL`, `LOG_FILE_ENABLED`, `LOG_AI_CONTENT`

### Безопасность приложения (backend)

- Helmet + заголовки безопасности (HSTS в production)
- Белый список CORS (`CORS_ORIGINS`)
- Лимиты запросов: глобальные, chat, auth (`express-rate-limit`)
- Защита от перебора (серия 403/401 → временная блокировка)
- Лимит размера тела запроса (`REQUEST_BODY_LIMIT`)
- Audit logging (`AUDIT_LOG_ENABLED`)
- Безопасные cookies (`cookie-parser` + `COOKIE_SECRET`)

### Локальная разработка (без Docker)

Требования: Node.js 20+

Backend:

```bash
cd backend
npm i
npm run dev
```

Frontend:

```bash
cd frontend
npm i
npm run dev
```

### Индексация Obsidian vault (RAG)

По умолчанию backend ожидает путь к vault, примонтированный в контейнер:
- `backend/.env`: `KB_VAULT_PATH=/vault`

Перед индексацией подтяните модели в Ollama (чат + эмбеддинги), например:

```bash
docker compose exec ollama ollama pull qwen2.5
docker compose exec ollama ollama pull nomic-embed-text
```

RAG: чанкинг Markdown, эмбеддинги Ollama, cosine search в Qdrant. Подробности: [docs/rag.md](docs/rag.md).

Индексация knowledge base (`npm run index` — incremental, только изменённые файлы):

```bash
cd backend
npm run index
```

В Docker:

```bash
docker compose exec backend npm run index
```

Полная переиндексация:

```bash
npm run index -- --full
```

JSON-отчёт (для CI):

```bash
npm run index -- --json
```

Фоновая индексация (API, не блокирует запрос):

```bash
curl -X POST http://localhost/api/rag/index \
  -H "content-type: application/json" \
  -H "x-rag-admin-key: YOUR_SECRET" \
  -d '{"mode":"incremental","background":true}'
```

Статус задачи: `GET /api/rag/index/job` (тот же admin key).

### Автоиндексация vault (watcher + worker)

Отдельный worker-процесс следит за `.md` в vault, debounce и **incremental** reindex **не блокирует API**:

```bash
# Локально
cd backend && npm run worker:vault-index

# Docker Compose (сервис index-worker)
docker compose up -d index-worker
```

Встроенный watcher в API-процессе (опционально): `KB_AUTO_INDEX=true` в `backend/.env`.

| Переменная | Описание |
|------------|----------|
| `KB_WATCH_DEBOUNCE_MS` | Задержка перед reindex после серии изменений (по умолчанию 3000) |
| `KB_WATCH_STABILITY_MS` | Ожидание стабильности файла при записи |
| `KB_AUTO_INDEX_ON_STARTUP` | Индекс при старте worker |

### Примечания

- Ollama поднимается как сервис `ollama`; модель задаётся через `OLLAMA_MODEL`.
- Qdrant поднимается как `qdrant`; коллекция задаётся через `QDRANT_COLLECTION`.
- Для production рекомендуется настроить домен/HTTPS (в `nginx`), и хранение секретов через менеджер секретов.

