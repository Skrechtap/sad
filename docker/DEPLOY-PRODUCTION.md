# Развёртывание Docker Compose (production)

> Полная документация: [docs/README.md](../docs/README.md) · [deployment.md](../docs/deployment.md) · [docker.md](../docs/docker.md)

Стек: **nginx** (HTTPS на периметре) → **frontend** + **backend** → **qdrant** + **ollama** во **внутренней** Docker-сети.

## Архитектура

```
                    [ Корпоративная сеть / VPN ]
                              |
                         :443 / :80
                              v
                    +-------------------+
                    |      nginx        |  сети edge + internal
                    +---------+---------+
                              |
              +---------------+---------------+
              |               |               |
              v               v               v
        +-----------+   +-----------+   (порты на хост не публикуются)
        | frontend  |   |  backend  |   qdrant, ollama
        |  :80      |   |  :8080    |   только internal
        +-----------+   +-----------+
```

- **Постоянные тома**: `qdrant_data`, `ollama_data`, `backend_logs`
- **Vault**: bind на хосте `${KB_VAULT_HOST_PATH}` → `/vault:ro`
- **Секреты**: `backend/.env.production` (не коммитить)

## 1. Подготовка окружения

```bash
cp .env.production.example .env.production
cp backend/.env.production.example backend/.env.production
```

Отредактируйте:

- `KB_VAULT_HOST_PATH` — путь к Obsidian vault на хосте
- `backend/.env.production` — `COOKIE_SECRET`, `RAG_ADMIN_API_KEY`, `QDRANT_API_KEY`, `CORS_ORIGINS`
- `nginx/conf.d/00-server-name.conf` — FQDN, совпадающий с TLS-сертификатом
- `nginx/ssl/fullchain.pem` + `privkey.pem` (см. `nginx/ssl/README.md`)

Синхронизируйте `QDRANT_API_KEY` между `.env.production` и `backend/.env.production`, если включена аутентификация Qdrant.

## 2. Сборка и запуск

```bash
docker compose -f docker-compose.production.yml --env-file .env.production up -d --build
```

Необязательный воркер индексации vault:

```bash
docker compose -f docker-compose.production.yml --env-file .env.production --profile worker up -d
```

## 3. Загрузка моделей ИИ (первый запуск)

```bash
docker compose -f docker-compose.production.yml exec ollama ollama pull qwen2.5
docker compose -f docker-compose.production.yml exec ollama ollama pull nomic-embed-text
docker compose -f docker-compose.production.yml exec backend npm run index
```

## 4. Проверка

```bash
docker compose -f docker-compose.production.yml ps
curl -k https://ai-chat.corp.local/api/health   # из внутренней сети
```

## Чеклист безопасности

- [ ] Нет портов на хосте у `backend`, `qdrant`, `ollama`, `frontend`
- [ ] Сеть с `internal: true` изолирует data plane от интернета
- [ ] TLS-сертификаты корпоративного PKI или внутреннего CA
- [ ] Корпоративные SSO-заголовки через nginx (`nginx/CORPORATE-AUTH.md`)
- [ ] Надёжные секреты в `backend/.env.production`
- [ ] Firewall: только nginx 443/80 из корпоративных CIDR
- [ ] Vault смонтирован только для чтения

## Эксплуатация

| Задача | Команда |
|--------|---------|
| Логи | `docker compose -f docker-compose.production.yml logs -f backend nginx` |
| Перезапуск API | `docker compose -f docker-compose.production.yml restart backend` |
| Переиндексация | `docker compose -f docker-compose.production.yml exec backend npm run index` |
| Остановка | `docker compose -f docker-compose.production.yml down` |
| Остановка + удаление векторов | `docker compose -f docker-compose.production.yml down -v` (разрушительно) |

## Лимиты ресурсов

Настройте в `.env.production`:

```env
BACKEND_MEM_LIMIT=1g
OLLAMA_MEM_LIMIT=8g
QDRANT_MEM_LIMIT=2g
```

## Разработка и production

| | Разработка | Production |
|--|------------|------------|
| Compose | `docker-compose.yml` | `docker-compose.production.yml` |
| Nginx | `nginx.dev.conf` (HTTP) | `nginx.conf` + TLS |
| Сети | одна `app` | `edge` + `internal` |
| Сервисы | порты qdrant/ollama опционально | только internal |
