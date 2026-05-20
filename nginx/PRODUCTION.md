# Nginx в production

Edge reverse proxy: **только HTTPS**, внутренняя сеть, корпоративные SSO-заголовки, лимиты, upstream Vue + Node.

## Структура

```
nginx/
  nginx.conf              # Production main (JSON access log, real_ip)
  nginx.dev.conf          # Локально, только HTTP
  conf.d/                 # Модульная конфигурация (порядок по префиксу)
  snippets/               # proxy, security, auth headers
  ssl/                    # fullchain.pem + privkey.pem
  templates/              # примеры oauth2 / LDAP-Kerberos
```

## Развёртывание (Docker Compose)

1. Сгенерируйте TLS-сертификаты → `nginx/ssl/` (см. `ssl/README.md` или `scripts/generate-selfsigned-cert.sh` только для lab).

2. Укажите FQDN в `conf.d/00-server-name.conf`.

3. Настройте корпоративные CIDR в `conf.d/40-internal-access.conf` и необязательно `internal-allowlist-extra.conf`.

4. Запустите production compose:

```bash
docker compose -f docker-compose.production.yml --env-file .env.production up -d --build
```

См. `docker/DEPLOY-PRODUCTION.md`.

5. **Не** публикуйте `backend:8080`, `qdrant` и `ollama` в интернет — только nginx `:443` во внутреннем VLAN.

## Возможности

| Требование | Реализация |
|------------|------------|
| Только HTTPS | `80` → `301` на `443`, TLS 1.2/1.3 |
| Reverse proxy | upstream `frontend:80`, `backend:8080` |
| WebSocket / SSE | `proxy-websocket.conf`, buffering off на `/api/chat` |
| Корпоративная сеть | `geo` — RFC1918 + редактируемые CIDR |
| Только внутренняя сеть | `403`, если клиент не в `corp_internal_client` |
| Proxy-заголовки | `X-Forwarded-*`, `X-Request-ID`, `X-Real-IP` |
| Заголовки безопасности | HSTS, CSP, X-Frame-Options, … |
| Ограничение частоты | `limit_req` / `limit_conn` по зонам |
| Vue frontend | Proxy `/` → frontend SPA |
| Node backend | Proxy `/api/` → Express |
| Корпоративная auth | `corporate-auth-headers.conf` + карты SSO |
| Подготовка LDAP/Kerberos | `templates/kerberos-ldap.conf.example`, карты заголовков |

## Корпоративная аутентификация

По умолчанию: **режим заголовков** — upstream SSO аутентифицирует пользователей, nginx передаёт identity (см. `CORPORATE-AUTH.md`).

Необязательно: **auth_request** — включите `templates/oauth2-auth.conf.example` → `snippets/auth-request-active.conf`.

## Health checks

`GET /api/health` проксируется без SSO-заголовков (публичный маршрут на backend). Ограничен для внутренних клиентов той же политикой `geo`.

## Логи

Структурированный JSON access log включает `corp_user`, когда он есть.

## Разработка

По умолчанию `docker compose up` использует `nginx.dev.conf` (HTTP порт 80, без TLS).
