# Процесс индексации

## Цель

Синхронизировать Obsidian vault (Markdown) с Qdrant: новые и изменённые файлы → upsert векторов; удалённые → delete по `source_path`.

## Режимы

| Режим | Команда / API | Поведение |
|-------|---------------|-----------|
| **инкрементальный** | по умолчанию | Только файлы с mtime > состояния в индексе |
| **полный** | `--full` | Пересоздание коллекции + полное сканирование |

## Способы запуска

### 1. CLI (рекомендуется для первого запуска)

```bash
# Docker production
docker compose -f docker-compose.production.yml exec backend npm run index

# Полная переиндексация
docker compose -f docker-compose.production.yml exec backend npm run index -- --full

# JSON для CI
docker compose -f docker-compose.production.yml exec backend npm run index -- --json
```

Локально:

```bash
cd backend && npm run index
```

Точка входа: `src/scripts/index.ts` → `IndexJobRunner.runSync()`.

### 2. Admin API (фоновый режим)

```bash
curl -X POST https://<fqdn>/api/rag/index \
  -H "content-type: application/json" \
  -H "x-rag-admin-key: ВАШ_СЕКРЕТ" \
  -H "X-Corporate-Auth-Trusted: 1" \
  -H "X-Auth-Request-User: admin" \
  -d '{"mode":"incremental","background":true}'
```

Статус:

```bash
curl -H "x-rag-admin-key: ВАШ_СЕКРЕТ" https://<fqdn>/api/rag/index/job
```

### 3. Наблюдатель vault (авто)

**Отдельный worker** (рекомендуется в production):

```bash
docker compose -f docker-compose.production.yml --profile worker up -d index-worker
```

Процесс: `dist/workers/vault-index-worker.js`

- chokidar следит за `KB_VAULT_PATH`
- debounce `KB_WATCH_DEBOUNCE_MS` (по умолчанию 3000)
- объединённые инкрементальные задачи через `IndexJobRunner`

**Встроенный watcher в API** (не рекомендуется в production):

```
KB_AUTO_INDEX=true
```

в `backend/.env` — блокирует тот же процесс, что обслуживает HTTP.

## Конвейер (внутренний)

```
1. bootstrapVaultFilesystem() + setVaultPathGuard()
2. bootstrapQdrant()
3. VaultService.scan() — файлы .md, игнор .obsidian, temp
4. loadIndexedSourceState() из Qdrant scroll
5. Для каждого документа:
     - пропуск, если не изменился (инкрементально)
     - разбиение (RAG_CHUNK_SIZE / OVERLAP)
     - пакетное эмбеддинг
     - upsert точек
6. Удаление из индекса источников, которых больше нет
7. IndexStatistics (время, счётчики, ошибки)
```

## Игнорируемые пути

- `.obsidian/`
- `node_modules/`, `.git/`
- временные файлы, dotfiles (см. `VaultService`, `VaultAutoIndexService`)

## Требования перед индексацией

1. Ollama запущен + `nomic-embed-text` загружена
2. Qdrant в состоянии healthy
3. Vault смонтирован только для чтения в `KB_VAULT_PATH`
4. Достаточно RAM/CPU для пакетного эмбеддинга

## Переменные

| Переменная | По умолчанию | Описание |
|------------|--------------|----------|
| `KB_WATCH_DEBOUNCE_MS` | 3000 | Debounce watcher |
| `KB_WATCH_STABILITY_MS` | 500 | Стабильность записи файла |
| `KB_AUTO_INDEX_ON_STARTUP` | false | Индексация при старте worker |
| `KB_MAX_FILE_SIZE_BYTES` | 2MB | Пропуск больших файлов |

## Мониторинг

Статус для админов:

```bash
GET /api/rag/status  (x-rag-admin-key)
```

Логи:

```bash
docker compose -f docker-compose.production.yml logs -f backend index-worker
```

## После изменения размера фрагмента или embedding-модели

Выполните **полную** переиндексацию — иначе размерности и границы фрагментов не совпадут.

## Диаграмма

```mermaid
sequenceDiagram
  participant V as Vault .md
  participant B as Backend/Worker
  participant O as Ollama embed
  participant Q as Qdrant

  V->>B: scan / событие watch
  B->>B: разбиение markdown
  B->>O: embedDocuments(batch)
  O-->>B: векторы
  B->>Q: upsert точек
```

См. [rag.md](./rag.md), [qdrant.md](./qdrant.md).
