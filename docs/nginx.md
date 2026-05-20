# Nginx

## Роли nginx

1. **Завершение TLS** — в production только HTTPS.
2. **Reverse proxy** — frontend SPA + backend API.
3. **Мост корпоративной аутентификации** — доверенные identity-заголовки.
4. **Безопасность периметра** — лимиты, geo (только внутренняя сеть), блокировка чувствительных расширений.
5. **WebSocket / SSE** — заголовки upgrade для `/api/chat`.

## Структура конфигурации

```
nginx/
  nginx.conf              # Production main (JSON logs, real_ip)
  nginx.dev.conf          # Разработка, только HTTP
  conf.d/
    00-server-name.conf   # FQDN
    10-upstreams.conf     # frontend, backend
    20-rate-limit.conf    # зоны лимитов
    30-maps.conf          # WebSocket, карты SSO-заголовков
    40-internal-access.conf
    50-ssl-params.conf
    80-http-redirect.conf # 301 → HTTPS
    90-https-app.conf     # основной server
  snippets/
    proxy-backend.conf
    proxy-frontend.conf
    corporate-auth-headers.conf
    security-headers.conf
    proxy-websocket.conf
  ssl/
    fullchain.pem
    privkey.pem
  templates/
    oauth2-auth.conf.example
    kerberos-ldap.conf.example
```

## Маршрутизация (production)

| Location | Upstream | Особенности |
|----------|----------|-------------|
| `/` | frontend:80 | Vue SPA |
| `/api/health` | backend | Без corp-заголовков (публичный на backend) |
| `/api/chat` | backend | SSE: buffering off, timeout 3600s |
| `/api/auth/me` | backend | Corp-заголовки |
| `/api/rag/` | backend | Corp-заголовки + rate limit |
| `/api/` | backend | Остальной API |

## Корпоративные заголовки

`snippets/corporate-auth-headers.conf` устанавливает:

```
X-Corporate-Auth-Trusted: 1
X-Auth-Request-User: $corp_auth_user_final
X-Auth-Request-Email: ...
X-Auth-Request-Groups: ...
```

Карты в `30-maps.conf` объединяют oauth2-proxy, `X-Remote-User`, Kerberos.

**Важно:** клиенты не должны иметь возможность подставлять `X-Corporate-Auth-Trusted` — только этот nginx.

## Доступ только из внутренней сети

`geo $corp_internal_client` в `40-internal-access.conf` — запросы вне RFC1918 и пользовательских CIDR получают **403**.

Для лаборатории с хоста может понадобиться добавить ваш IP/CIDR в allowlist.

## Ограничение частоты запросов

| Зона | Назначение | Пример |
|------|------------|--------|
| `general_limit` | SPA | 50 r/s |
| `api_limit` | `/api/*` | 20 r/s |
| `auth_limit` | `/api/auth/me` | 10 r/s |

## Заголовки безопасности

`snippets/security-headers.conf`:

- HSTS
- X-Frame-Options DENY
- CSP (для SPA через proxy)
- Referrer-Policy, Permissions-Policy

## SSO (oauth2-proxy / Authelia)

1. Скопируйте `templates/oauth2-auth.conf.example` → `snippets/auth-request-active.conf`
2. Раскомментируйте upstream в `10-upstreams.conf`
3. Раскомментируйте `include` в `90-https-app.conf`

## LDAP / Kerberos

Open-source nginx не терминирует Kerberos напрямую. Типичная схема: Apache `mod_auth_kerb` → nginx → backend. См. `templates/kerberos-ldap.conf.example`.

## TLS

```bash
# Генерация lab-сертификата
sh nginx/scripts/generate-selfsigned-cert.sh ai-chat.corp.local
```

Production: корпоративный CA, SAN = FQDN из `00-server-name.conf`.

## Разработка

`docker-compose.yml` монтирует `nginx.dev.conf`:

- HTTP :80
- Минимальные proxy-заголовки
- Без TLS / geo

## Проверка

```bash
# Конфигурация
docker compose -f docker-compose.production.yml exec nginx nginx -t

# Перезагрузка
docker compose -f docker-compose.production.yml exec nginx nginx -s reload
```

## Дополнительно

- [../nginx/PRODUCTION.md](../nginx/PRODUCTION.md)
- [../nginx/CORPORATE-AUTH.md](../nginx/CORPORATE-AUTH.md)
- [security.md](./security.md)
