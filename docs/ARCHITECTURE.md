# Архитектура системы

## Назначение

Корпоративный AI-чат с ответами **только на основе внутренней базы знаний** (Obsidian vault). Пользователи работают через браузер; вход — доменный SSO за reverse proxy. Файлы vault **не отдаются** напрямую по HTTP.

## Схема (продакшен)

```mermaid
flowchart TB
  subgraph corp [Корпоративная сеть]
    User[Браузер]
  end

  subgraph edge [Сеть Docker: edge]
    Nginx[Nginx :443 TLS]
  end

  subgraph internal [Сеть Docker: internal]
    FE[Frontend :80 SPA]
    BE[Backend :8080 API]
    QD[Qdrant :6333]
    OL[Ollama :11434]
    WK[Воркер индексации]
  end

  subgraph host [Файловая система хоста]
    Vault[(Obsidian vault только чтение)]
  end

  User --> Nginx
  Nginx --> FE
  Nginx --> BE
  BE --> QD
  BE --> OL
  BE --> Vault
  WK --> Vault
  WK --> QD
  WK --> OL
```

## Уровни системы

### 1. Периметр (nginx)

- Единственная точка входа с хоста (порты 80 и 443).
- HTTPS, заголовки безопасности, ограничение частоты запросов.
- Проброс корпоративных заголовков с идентификацией пользователя.
- Доступ только из корпоративных подсетей (geo).
- Проксирование на frontend и `/api/*`.

### 2. Frontend (Vue 3)

- Статическое SPA после сборки `npm run build`.
- Обращение к API по пути `/api` через nginx.
- Отображение ответов, источников и прозрачности retrieval.
- **Нет** доступа к vault, Qdrant и Ollama.

### 3. Backend (Express)

Структура модулей (`backend/src/`):

| Модуль | Маршруты | Назначение |
|--------|----------|------------|
| `health` | `GET /api/health` | Проверка живости (без SSO) |
| `auth` | `GET /api/auth/me` | Текущий доменный пользователь |
| `chat` | `POST /api/chat` | Чат + RAG + Ollama (JSON или SSE) |
| `rag` | `/api/rag/*` | Индексация, поиск для админов (отдельный ключ) |

Сервисный слой:

| Каталог | Назначение |
|---------|------------|
| `services/rag` | Поиск, grounding, источники в ответе |
| `services/vault` | Чтение Markdown, изоляция путей |
| `services/qdrant` | Векторное хранилище |
| `services/ai` | Клиент Ollama |
| `services/security` | Защита от вредоносных промптов |
| `services/indexing` | Пакетная и фоновая индексация |

### 4. Слой данных (только internal-сеть)

| Компонент | Назначение |
|-----------|------------|
| **Qdrant** | Векторы и метаданные фрагментов |
| **Ollama** | `qwen2.5` (чат), `nomic-embed-text` (эмбеддинги) |
| **Vault** | Монтирование `KB_VAULT_HOST_PATH` → `/vault:ro` |

## Поток запроса в чат

```
POST /api/chat
  → validateBody — проверка тела запроса (Zod)
  → aiSecurityMiddleware — санитизация сообщений
  → checkCorporateAuth — проверка SSO-заголовков
  → RagPipeline.prepare()
       → поиск по Qdrant с оценкой релевантности
       → отбор по порогу RAG_MIN_RELEVANCE_SCORE
       → сбор system prompt с фрагментами KB
  → Ollama (или фиксированный ответ «нет в базе знаний»)
  → ответ: message, sources, grounding
```

При **строгой привязке к БЗ** (`RAG_STRICT_GROUNDING=true`): если подходящих фрагментов нет, возвращается `KB_ABSENT_MESSAGE`, модель не вызывается.

## Сети Docker (продакшен)

| Сеть | Доступ в интернет | Сервисы |
|------|-----------------|---------|
| `edge` | через порты nginx | nginx |
| `internal` | **нет** (`internal: true`) | frontend, backend, qdrant, ollama, worker |

Порты Qdrant и Ollama **не публикуются** на хост.

## Конфигурация

- Валидация переменных: `backend/src/config/env.ts` (Zod).
- В продакшене: `assertProductionSafety()` при старте.
- Секреты: `backend/.env.production` (не коммитить в git).

## Логирование

Winston, категории: `app`, `request`, `ai`, `security`, `suspicious`, `error`. Подробнее: [../docker/LOGGING.md](../docker/LOGGING.md).

## Режимы развёртывания

| Режим | Compose | Nginx |
|-------|---------|-------|
| Разработка | `docker-compose.yml` | `nginx.dev.conf` (HTTP) |
| Продакшен | `docker-compose.production.yml` | `nginx.conf` + TLS |
