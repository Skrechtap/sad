# Устранение неполадок

## Общая диагностика

```bash
# Статус контейнеров
docker compose -f docker-compose.production.yml ps

# Логи
docker compose -f docker-compose.production.yml logs -f nginx backend ollama qdrant

# Health
curl -k https://<fqdn>/api/health
```

## 403 Forbidden / Access denied

| Причина | Проверка |
|---------|----------|
| Вне корпоративной сети | geo nginx `corp_internal_client` |
| Нет SSO-заголовков | `X-Auth-Request-User`, `X-Corporate-Auth-Trusted: 1` |
| CORP_AUTH в production | `CORP_AUTH_ENABLED=true` в `.env.production` |
| Dev-пользователь в production | Удалите `CORP_AUTH_DEV_USER` |

```bash
curl -vk https://<fqdn>/api/auth/me \
  -H "X-Corporate-Auth-Trusted: 1" \
  -H "X-Auth-Request-User: test.user"
```

## 401 на /api/rag/*

Неверный или отсутствует `x-rag-admin-key`. Сверьте с `RAG_ADMIN_API_KEY` в `backend/.env.production`.

## «Информация отсутствует в базе знаний»

| Причина | Решение |
|---------|---------|
| Индекс пуст | `npm run index` |
| Низкая релевантность | Снизить `RAG_MIN_RELEVANCE_SCORE` или улучшить контент |
| RAG отключён | `RAG_ENABLED=true` |
| Неверный путь vault | Проверьте mount и `KB_VAULT_HOST_PATH` |
| Несовпадение модели эмбеддингов | `index -- --full` после смены модели |

## Ошибки Ollama

```
UPSTREAM_OLLAMA_ERROR / UPSTREAM_TIMEOUT
```

- `docker compose logs ollama`
- `ollama list` — модели установлены?
- Увеличить `OLLAMA_TIMEOUT_MS`
- Проверить `OLLAMA_BASE_URL=http://ollama:11434` в Docker

## Ошибки Qdrant

- `docker compose logs qdrant`
- `wget http://qdrant:6333/readyz` из контейнера backend
- Коллекция отсутствует → `npm run index`
- Несовпадение размерности → `QDRANT_VECTOR_SIZE` + полная переиндексация

## Nginx / TLS

```
SSL certificate problem
```

- SAN/CN совпадает с `00-server-name.conf`
- Файлы в `nginx/ssl/fullchain.pem`, `privkey.pem`
- `docker compose exec nginx nginx -t`

## 502 / Bad Gateway

- backend unhealthy: `docker compose logs backend`
- frontend unhealthy: проверьте сборку образа frontend
- `depends_on` health — дождитесь состояния healthy

## Ошибки CORS в браузере

- `CORS_ORIGINS` должен точно совпадать с origin (схема + хост)
- В production обязателен белый список

## Блокировка промпта

`PROMPT_SECURITY_*` — сообщение отклонено политикой. Проверьте логи `suspicious`. Для отладки (не prod): `PROMPT_SECURITY_BLOCK=false`.

## Зависшая задача индексации

```bash
curl -H "x-rag-admin-key: $KEY" https://<fqdn>/api/rag/index/job
docker compose logs backend
```

Перезапустите backend; при необходимости повторите index.

## Vault: путь / права

```
Vault not found or not a directory
```

- `KB_VAULT_HOST_PATH` существует на хосте
- Права на чтение для пользователя контейнера
- Монтирование `:ro` в compose

## Worker не индексирует

- Запущен профиль `worker`?
- `bootstrapVaultFilesystem` в логах worker
- `KB_AUTO_INDEX_ON_STARTUP` / изменения `.md` после debounce

## Логи

| Каталог / канал | Содержимое |
|-----------------|------------|
| том `backend_logs` | `/app/logs/*.log` |
| `docker compose logs` | stdout JSON |
| access log nginx | corp_user, request_id |

`LOG_LEVEL=debug` только для диагностики (не оставляйте в prod).

## Сбор информации для поддержки

1. Версия compose / теги образов
2. `.env` с замаскированными секретами
3. Ответ `GET /api/health`
4. Фрагмент лога backend с `requestId`
5. Шаги воспроизведения
