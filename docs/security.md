# Безопасность

Многоуровневая модель: периметр (nginx) → приложение (Express) → данные (vault, Qdrant).

## 1. Корпоративная аутентификация

**Локального входа по логину и паролю нет.** Доступ только через SSO за reverse proxy.

### Поток

1. Пользователь в корпоративной сети → HTTPS → nginx.
2. SSO (oauth2-proxy, Authelia, шлюз Kerberos/LDAP) аутентифицирует пользователя.
3. Nginx устанавливает заголовки (см. [nginx.md](./nginx.md)).
4. Backend `checkCorporateAuth` проверяет `X-Corporate-Auth-Trusted` и `X-Auth-Request-User`.

### Заголовки (по умолчанию)

| Заголовок | Кто устанавливает |
|-----------|-------------------|
| `X-Corporate-Auth-Trusted: 1` | Только nginx |
| `X-Auth-Request-User` | nginx (из SSO) |
| `X-Auth-Request-Email` | необязательно |
| `X-Auth-Request-Groups` | необязательно |

### Переменные окружения (backend)

```
CORP_AUTH_ENABLED=true
CORP_AUTH_REQUIRE_TRUSTED_PROXY=true
CORP_AUTH_DEV_USER=...   # только при NODE_ENV=development
```

В **production** `loadEnv()` запрещает `CORP_AUTH_ENABLED=false` и `CORP_AUTH_DEV_USER`.

Подробнее: [../nginx/CORPORATE-AUTH.md](../nginx/CORPORATE-AUTH.md).

## 2. Файловая система vault

Vault доступен **только backend** (монтирование только для чтения).

| Защита | Реализация |
|--------|------------|
| Обход каталогов (path traversal) | `VaultPathSecurity.resolveRelative()` |
| Символические ссылки | не следуем при чтении (`lstat`) |
| Прямой HTTP к файлам | `blockDirectFileAccess` — 403 на `/vault`, `*.md` |
| Утечка путей | API: `sourcePath` относительно vault в citations, не абсолютные пути сервера |
| Скачивание файлов | нет HTTP-маршрутов для сырого markdown |

См. [../docker/VAULT-SECURITY.md](../docker/VAULT-SECURITY.md).

## 3. Защита промптов

`PromptSecurityService` — до вызова LLM:

- Паттерны prompt injection (игнорирование инструкций, смена роли и т.д.).
- Лимиты: `CHAT_MAX_MESSAGE_CHARS`, `CHAT_MAX_MESSAGES`, `CHAT_MAX_TOTAL_CHARS`.
- Санитизация применяется к **`req.validatedBody`** после Zod.

`PROMPT_SECURITY_BLOCK=true` — блокировка с `403` и запись в audit log.

Подозрительная активность → канал логов `suspicious`.

## 4. Безопасность приложения (Express)

| Механизм | Описание |
|----------|----------|
| Helmet | Заголовки безопасности |
| CORS | Белый список `CORS_ORIGINS` (обязателен в production) |
| Ограничение частоты | Глобальное, chat, auth, rag |
| Защита от перебора | Временная блокировка после серии 401/403 |
| Лимит тела запроса | `REQUEST_BODY_LIMIT` |
| Audit log | `AUDIT_LOG_ENABLED` |
| Cookies | `COOKIE_SECRET`, `COOKIE_SECURE` в production |

## 5. Администрирование RAG

`RAG_ADMIN_API_KEY` — заголовок `x-rag-admin-key` для:

- индексации,
- админского поиска,
- эндпоинтов статуса.

Сравнение ключа: `timingSafeEqual`.

## 6. Периметр nginx

- Только HTTPS (production).
- Доступ только из внутренних сетей (geo: RFC1918 + настраиваемые CIDR).
- Лимиты на `/api/chat`, `/api/auth`, `/api/rag`.
- Запрет `.env`, `.pem`, `.md` на периметре.

См. [nginx.md](./nginx.md).

## 7. Сетевая изоляция (Docker production)

- `internal: true` для qdrant, ollama, backend, frontend.
- Только nginx в сети `edge` с портами 80/443.

## 8. Логирование и приватность

- Маскирование: authorization, cookie, секреты в логах.
- `LOG_AI_CONTENT=false` — в AI-логах только отпечаток, не текст промптов.

См. [../docker/LOGGING.md](../docker/LOGGING.md).

## Модель угроз (кратко)

| Угроза | Митигация |
|--------|-----------|
| Доступ без SSO | CORP_AUTH + доверенный заголовок nginx |
| Подмена заголовков | Доверенный заголовок только от nginx; не публиковать backend:8080 |
| Path traversal в vault | VaultPathSecurity |
| Prompt injection | Защита промптов + строгая привязка к БЗ |
| Утечка БЗ наружу | Нет раздачи файлов; отдельный ключ для admin API |
| DDoS | лимиты nginx + express |
