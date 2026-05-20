# Qdrant

## Роль

Векторное хранилище для RAG: хранит эмбеддинги фрагментов из Obsidian vault с метаданными в payload.

## Docker (production)

```yaml
qdrant:
  image: qdrant/qdrant:v1.14.1
  expose: ["6333", "6334"]
  volumes:
    - qdrant_data:/qdrant/storage
  networks: [internal]
```

**Не** публикуйте порт 6333 на хост в production.

## Переменные окружения

| Переменная | По умолчанию | Описание |
|------------|--------------|----------|
| `QDRANT_URL` | `http://qdrant:6333` | HTTP API |
| `QDRANT_COLLECTION` | `obsidian_kb` | Имя коллекции |
| `QDRANT_API_KEY` | — | Необязательно (API key) |
| `QDRANT_VECTOR_SIZE` | 0 | 0 = автоопределение; иначе фиксированный размер |
| `QDRANT_DISTANCE` | Cosine | Метрика |
| `QDRANT_REPLICATION_FACTOR` | 1 | RF для кластера |

## Схема payload (точки)

Каждая точка (фрагмент):

| Поле | Тип | Описание |
|------|-----|----------|
| `content` | text | Текст фрагмента |
| `title` | keyword | Заголовок заметки |
| `source_path` | keyword | Путь относительно vault |
| `chunk_index` | integer | Индекс фрагмента в документе |
| `mtime_ms` | integer | mtime файла |
| `tags` | keyword[] | Теги из frontmatter |
| `embedding_model` | keyword | Модель при индексации |
| `indexed_at` | integer | Метка времени |

ID точки: детерминированный UUID из `sha256(source_path + chunk_index)`.

## Индексы payload

Создаются при `ensureCollection`: `source_path`, `title`, `tags`, `mtime_ms` — для фильтрации.

## Старт приложения

`bootstrapQdrant()` при старте backend/worker — создаёт коллекцию, если её нет.

Singleton-клиент: `services/qdrant/qdrant-client.singleton.ts`.

## Поиск

`similaritySearch(query, k, filter)` — косинусное сходство + необязательный фильтр по метаданным.

Фильтры: `RAG_FILTER_TAGS`, тело запроса admin search `filter`.

## Инкрементальная индексация

`getIndexedSourceState()` — scroll по `source_path` + max `mtime_ms` для пропуска неизменённых файлов.

## Полная переиндексация

```bash
npm run index -- --full
```

Пересоздаёт коллекцию (удаляет существующие векторы).

## API key (необязательно)

Если на сервере Qdrant включён `QDRANT_API_KEY` — задайте тот же ключ в `backend/.env.production`.

В `docker-compose.production.yml` можно раскомментировать `QDRANT__SERVICE__API_KEY`.

## Проверка здоровья

```bash
# Из контейнера backend
wget -q --spider http://qdrant:6333/readyz

# Публичный health (через API)
GET /api/health  → qdrant.ready, collectionExists
```

Статус для админов (нужен ключ rag admin):

```bash
curl -H "x-rag-admin-key: $KEY" https://<fqdn>/api/rag/status
```

## Резервное копирование

Том `qdrant_data` — снимок на уровне Docker volume / файловой системы.

После восстановления убедитесь в совместимости `QDRANT_COLLECTION` и размерности векторов.

## Устранение неполадок

| Симптом | Решение |
|---------|---------|
| Коллекция не найдена | `npm run index` или `bootstrapQdrant` |
| Несовпадение размерности | Выровняйте `QDRANT_VECTOR_SIZE` и embedding-модель; `index -- --full` |
| Пустые результаты поиска | Проверьте индекс, `RAG_MIN_RELEVANCE_SCORE` |

См. [troubleshooting.md](./troubleshooting.md).
