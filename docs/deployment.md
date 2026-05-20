# Руководство по развёртыванию

Пошаговое развёртывание в **production**.

## Предварительные требования

- Docker Engine 24+ и Docker Compose v2
- Доступ пользователей из корпоративной сети (VPN/VLAN)
- TLS-сертификат для FQDN приложения
- Obsidian vault на хосте (путь для монтирования)
- SSO, настроенный на передачу identity-заголовков в nginx

## 1. Клонирование и конфигурация

```bash
git clone <url-репозитория> ai-chat
cd ai-chat

cp .env.production.example .env.production
cp backend/.env.production.example backend/.env.production
```

### `.env.production`

| Переменная | Пример | Описание |
|------------|--------|----------|
| `COMPOSE_PROJECT_NAME` | ai-chat-prod | Префикс имён volumes |
| `KB_VAULT_HOST_PATH` | `/data/obsidian-vault` | Путь к vault на хосте |

### `backend/.env.production`

Обязательно задайте:

- `CORS_ORIGINS=https://ai-chat.corp.local`
- `RAG_ADMIN_API_KEY` — длинный случайный секрет (≥16 символов)
- `COOKIE_SECRET` — ≥16 символов
- `NODE_ENV=production`

## 2. TLS (nginx)

```bash
# Лабораторный (самоподписанный)
sh nginx/scripts/generate-selfsigned-cert.sh ai-chat.corp.local
```

Production: поместите `fullchain.pem` и `privkey.pem` в `nginx/ssl/`.

Отредактируйте `nginx/conf.d/00-server-name.conf`:

```nginx
server_name ai-chat.corp.local;
```

## 3. Корпоративные CIDR

`nginx/conf.d/40-internal-access.conf` — добавьте офисные и VPN-сети.

Необязательно: `nginx/conf.d/internal-allowlist-extra.conf`.

## 4. Запуск стека

```bash
docker compose -f docker-compose.production.yml --env-file .env.production up -d --build
```

С воркером автоиндексации:

```bash
docker compose -f docker-compose.production.yml --env-file .env.production --profile worker up -d
```

## 5. Модели Ollama

```bash
docker compose -f docker-compose.production.yml exec ollama ollama pull qwen2.5
docker compose -f docker-compose.production.yml exec ollama ollama pull nomic-embed-text
```

См. [ollama.md](./ollama.md).

## 6. Индексация базы знаний

```bash
docker compose -f docker-compose.production.yml exec backend npm run index
```

Полная переиндексация: `npm run index -- --full`.

## 7. Проверка

```bash
docker compose -f docker-compose.production.yml ps

# Health (из корпоративной сети)
curl -k https://ai-chat.corp.local/api/health

# Сессия SSO (с заголовками от proxy или через браузер после входа)
curl -k https://ai-chat.corp.local/api/auth/me \
  -H "X-Corporate-Auth-Trusted: 1" \
  -H "X-Auth-Request-User: test.user"
```

Чеклист: [production-recommendations.md](./production-recommendations.md).

## 8. Интеграция SSO

Настройте upstream SSO так, чтобы nginx получал identity-заголовки. Необязательно: `nginx/templates/oauth2-auth.conf.example` → `snippets/auth-request-active.conf`.

## 9. Обновление релиза

```bash
git pull
docker compose -f docker-compose.production.yml --env-file .env.production build
docker compose -f docker-compose.production.yml --env-file .env.production up -d
```

При изменении схемы эмбеддингов может потребоваться `npm run index -- --full`.

## 10. Откат

```bash
docker compose -f docker-compose.production.yml down
# Восстановите предыдущий тег образа через IMAGE_TAG в .env.production
```

**Не** выполняйте `down -v` без необходимости — удалит volumes Qdrant и Ollama.

## Связанные документы

- [docker.md](./docker.md)
- [nginx.md](./nginx.md)
- [../docker/DEPLOY-PRODUCTION.md](../docker/DEPLOY-PRODUCTION.md)
