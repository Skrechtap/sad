# Ollama

## Роль в системе

| Функция | Модель (по умолчанию) | Endpoint |
|---------|----------------------|----------|
| Чат / completion | `qwen2.5` | `POST /api/chat` |
| Эмбеддинги | `nomic-embed-text` | API эмбеддингов |

В Docker: сервис `ollama`, URL `http://ollama:11434` (`OLLAMA_BASE_URL`).

## Установка моделей

```bash
# Production compose
docker compose -f docker-compose.production.yml exec ollama ollama pull qwen2.5
docker compose -f docker-compose.production.yml exec ollama ollama pull nomic-embed-text

# Разработка
docker compose exec ollama ollama pull qwen2.5
docker compose exec ollama ollama pull nomic-embed-text
```

Проверка:

```bash
docker compose -f docker-compose.production.yml exec ollama ollama list
```

## Переменные окружения (backend)

| Переменная | По умолчанию | Описание |
|------------|--------------|----------|
| `OLLAMA_BASE_URL` | `http://ollama:11434` | Базовый URL |
| `OLLAMA_MODEL` | `qwen2.5` | Модель чата |
| `OLLAMA_EMBEDDING_MODEL` | `nomic-embed-text` | Модель эмбеддингов |
| `OLLAMA_TIMEOUT_MS` | 60000 | Таймаут запроса |
| `OLLAMA_RETRY_MAX` | 2 | Повторы при 5xx/таймауте |
| `OLLAMA_RETRY_BASE_DELAY_MS` | 250 | Задержка backoff |

## Персистентность

Том `ollama_data` → `/root/.ollama` — модели сохраняются между перезапусками.

## Ресурсы

- RAM: выделите достаточно для chat- и embedding-моделей (рекомендуется `OLLAMA_MEM_LIMIT=8g` и выше).
- GPU: раскомментируйте NVIDIA `deploy` в `docker-compose.production.yml` для ускорения.

## Интеграция в коде

| Компонент | Файл |
|-----------|------|
| Потоковый чат | `services/ai/ollamaAi.service.ts` |
| Эмбеддинги | `services/rag/embedding.service.ts` (singleton) |

## Размерность векторов

`QDRANT_VECTOR_SIZE` должен соответствовать размерности embedding-модели.

- `nomic-embed-text` → обычно **768** (задайте в `.env` или оставьте `0` для автоопределения при первом `ensureReady`).

При смене embedding-модели выполните **полную переиндексацию** (`npm run index -- --full`).

## Чат без потоковой отдачи

`chatOnce()` внутри использует stream API Ollama. Для очень больших ответов учитывайте `OLLAMA_TIMEOUT_MS`.

## Устранение неполадок

| Симптом | Решение |
|---------|---------|
| `UPSTREAM_OLLAMA_ERROR` | Проверьте `docker compose logs ollama`, модель загружена (`pull`) |
| Таймаут | Увеличьте `OLLAMA_TIMEOUT_MS` |
| Пустые эмбеддинги | Убедитесь, что `nomic-embed-text` установлена |
| Connection refused | Backend и ollama в одной Docker-сети |

См. [troubleshooting.md](./troubleshooting.md).
