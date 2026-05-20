# Рекомендации для продакшена

Рекомендации по эксплуатации и усилению безопасности до и после вывода в эксплуатацию.

## Инфраструктура

- Используйте **`docker-compose.production.yml`** + внутреннюю сеть.
- Публикуйте на firewall хоста только **nginx 443** (и 80→301).
- Размещайте VM/кластер в **корпоративном VLAN**, не в публичном облаке без VPN.
- Настройте **резервное копирование** томов: `qdrant_data`, `ollama_data`, `backend_logs`.
- Vault: резервная копия на стороне Obsidian/sync; монтирование **только для чтения**.

## Секреты

- Храните секреты в **vault/secrets manager**, не в git.
- Ротация: `RAG_ADMIN_API_KEY`, `COOKIE_SECRET`, `QDRANT_API_KEY`.
- Минимальная длина admin key: 32+ символов.
- Разные ключи для staging и production.

## Аутентификация

- **Обязательно** `CORP_AUTH_ENABLED=true` (проверяется в коде).
- Завершайте SSO **перед** nginx; не доверяйте заголовкам, присланным клиентом.
- Запретите `CORP_AUTH_DEV_*` в production env-файлах.
- Документируйте процесс offboarding (отзыв доступа в SSO).

## ИИ / RAG

- `RAG_STRICT_GROUNDING=true` — снижает галлюцинации.
- Регулярная **инкрементальная индексация** (профиль worker).
- После обновления политик vault — выборочная проверка citations в UI.
- Следите за `RAG_MIN_RELEVANCE_SCORE` — настройка по обратной связи.
- Отдельный GPU-узел для Ollama при нагрузке >10 одновременных пользователей.

## Масштабирование

| Компонент | Один узел | Несколько реплик |
|-----------|-----------|------------------|
| nginx | OK | Балансировщик + sticky sessions |
| backend | OK | **Нужен** Redis для rate limits / brute force |
| qdrant | OK | Кластер Qdrant / репликация |
| ollama | 1 GPU | Очередь или выделенный пул inference |

Frontend: статика — CDN или реплики nginx.

## Наблюдаемость

- Собирайте JSON-логи (nginx + backend) в SIEM.
- Алерты: backend unhealthy, qdrant not ready, OOM ollama, диск >80%.
- Дашборд: частота запросов, задержка чата, сбои задач индексации.

## Производительность

- `OLLAMA_MEM_LIMIT` ≥ размер chat-модели + запас.
- `QDRANT_MEM_LIMIT` по размеру коллекции (миллионы точек → больше RAM).
- `bootstrapQdrant()` при старте — не полагайтесь на ensure при каждом запросе.
- Индексацию в непиковые часы; `background:true` для запуска через API.

## Аудиты безопасности

Периодически проверяйте:

- [ ] Нет опубликованных на хосте портов 6333, 11434, 8080
- [ ] TLS соответствует корпоративной политике
- [ ] Pen-test на prompt injection
- [ ] Admin API недоступен из интернета
- [ ] Audit logs включены

## Чеклист готовности к production

### Инфраструктура

- [ ] `docker compose -f docker-compose.production.yml --env-file .env.production up -d`
- [ ] TLS-сертификаты совпадают с `nginx/conf.d/00-server-name.conf`
- [ ] С хоста открыты только nginx 80/443
- [ ] `KB_VAULT_HOST_PATH` смонтирован `:ro`
- [ ] Тома: qdrant_data, ollama_data, backend_logs

### Секреты и окружение

- [ ] Заданы `RAG_ADMIN_API_KEY`, `COOKIE_SECRET`
- [ ] `CORS_ORIGINS` = точный HTTPS origin
- [ ] `NODE_ENV=production`
- [ ] Нет переменных обхода dev-аутентификации

### Безопасность

- [ ] SSO → nginx → заголовки backend
- [ ] `/api/rag/*` только с admin key
- [ ] Защита промптов включена
- [ ] Audit logging включён

### ИИ / RAG

- [ ] Модели загружены (qwen2.5, nomic-embed-text)
- [ ] Первичная индексация завершена
- [ ] Проверены чат и панель источников

### Health

- [ ] `/api/health` OK из внутренней сети
- [ ] `/api/auth/me` с SSO
- [ ] Все контейнеры healthy

## Политика обновлений

1. Деплой на staging + smoke-тесты
2. Резервная копия тома Qdrant
3. Пошаговое обновление backend → nginx
4. Инкрементальная индексация, если изменилась конфигурация chunk/embedding

## Карта документации

Полный комплект: [README.md](./README.md).
