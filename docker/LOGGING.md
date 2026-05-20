# Корпоративное логирование

Backend использует **Winston** со структурированными JSON-логами и ежедневной ротацией.

## Файлы логов (`LOG_DIR`, по умолчанию `/app/logs` в Docker)

| Шаблон файла | Категория |
|--------------|-----------|
| `app-YYYY-MM-DD.log` | Приложение / старт / индексация |
| `request-YYYY-MM-DD.log` | HTTP-запросы |
| `ai-YYYY-MM-DD.log` | Чат / запросы к LLM (по умолчанию без полных промптов) |
| `security-YYYY-MM-DD.log` | Auth, vault, audit, rate limits |
| `suspicious-YYYY-MM-DD.log` | Prompt injection, аномалии |
| `error-YYYY-MM-DD.log` | Ошибки приложения |

## Настройки по умолчанию в production

- `LOG_FILE_ENABLED=true` в Docker-образе
- `LOG_CONSOLE_ENABLED=true` — JSON в stdout для коллекторов логов
- Ротация: `LOG_ROTATE_MAX_SIZE=20m`, `LOG_ROTATE_MAX_FILES=14d`
- Чувствительные заголовки маскируются; при `LOG_AI_CONTENT=false` в AI-логах только отпечатки

## Сбор логов

```bash
docker compose logs -f backend
docker compose exec backend ls -la /app/logs
```

Смонтируйте том `backend_logs` или bind `./logs:/app/logs` для хранения на хосте.
