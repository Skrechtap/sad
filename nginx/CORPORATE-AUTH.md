# Корпоративная аутентификация (reverse proxy)

В приложении **нет локального входа по логину и паролю**. Доступ предоставляется только когда корпоративный auth proxy аутентифицирует пользователя и передаёт identity-заголовки.

## Поток (production)

1. Пользователь подключается из **корпоративной сети** (VPN / офисный VLAN) к nginx по **HTTPS**.
2. Необязательно: nginx `auth_request` к oauth2-proxy / Authelia (см. `templates/oauth2-auth.conf.example`).
3. Или: upstream Apache/httpd с **Kerberos/LDAP** устанавливает `X-Remote-User` до nginx.
4. Nginx сопоставляет identity → `X-Auth-Request-*` + `X-Corporate-Auth-Trusted: 1` → backend.
5. `checkCorporateAuth` проверяет заголовки; при отсутствии identity → **403** `CORPORATE_ACCESS_DENIED`.

## Обязательные заголовки backend (по умолчанию)

| Заголовок | Назначение |
|-----------|------------|
| `X-Corporate-Auth-Trusted: 1` | Устанавливает только nginx (`snippets/corporate-auth-headers.conf`) |
| `X-Auth-Request-User` | Доменное имя (из oauth2-proxy или из `X-Remote-User`) |
| `X-Auth-Request-Email` | Необязательный email |
| `X-Auth-Request-Groups` | Необязательные группы (через запятую) |

Имена настраиваются через `CORP_AUTH_*` в `backend/.env`.

## Источники заголовков (карты в `conf.d/30-maps.conf`)

| Источник | Типичный шлюз |
|----------|---------------|
| `X-Auth-Request-User` | oauth2-proxy, Authelia |
| `X-Remote-User` | Apache `mod_auth_kerb`, `mod_authnz_ldap` |
| `REMOTE_USER` / `X-Remote-User` | Kerberos SPNEGO на входе |

## LDAP / Kerberos

См. `templates/kerberos-ldap.conf.example` для типовых схем. Завершайте Kerberos/LDAP на выделенном SSO-уровне; nginx передаёт только доверенные заголовки.

## Безопасность

- **Не** публикуйте порт backend `8080` в интернет — используйте production compose.
- К API должен обращаться только nginx (или доверенный ingress).
- В production задайте `CORP_AUTH_REQUIRE_TRUSTED_PROXY=true`.
- Никогда не принимайте `X-Corporate-Auth-Trusted` из публичного интернета без edge nginx.

## Локальная разработка

```env
CORP_AUTH_DEV_USER=you@company.local
```

Только при `NODE_ENV=development` (используется `nginx.dev.conf`, HTTP).
