# RAG — дополнение ответа данными из базы знаний

## Обзор

RAG (Retrieval-Augmented Generation) связывает **Obsidian vault** (Markdown) с **Qdrant** (векторный поиск) и **Ollama** (эмбеддинги и генерация текста). Ответы чата строятся на **извлечённых фрагментах** документов, а не на «общих знаниях» модели из обучения.

## Конвейер обработки

```
Vault (.md)
    → сканирование и разбор (gray-matter)
    → разбиение на фрагменты (chunks)
    → эмбеддинги (Ollama, nomic-embed-text)
    → запись в Qdrant (title, source_path, chunk_index, tags, mtime_ms)

Вопрос пользователя
    → эмбеддинг запроса
    → поиск по сходству (top-K)
    → отбор score >= RAG_MIN_RELEVANCE_SCORE
    → сбор system prompt (фрагменты KNOWLEDGE_BASE)
    → ответ Ollama (ссылки [n] в промпте)
    → API: sources + grounding.retrieval
```

## Индексация

Подробно: [indexing.md](./indexing.md).

| Переменная | По умолчанию | Описание |
|------------|--------------|----------|
| `KB_VAULT_PATH` | `/vault` | Путь к vault в контейнере |
| `RAG_CHUNK_SIZE` | 1200 | Размер фрагмента (символы) |
| `RAG_CHUNK_OVERLAP` | 200 | Перекрытие между фрагментами |
| `OLLAMA_EMBEDDING_MODEL` | nomic-embed-text | Модель эмбеддингов |
| `QDRANT_COLLECTION` | obsidian_kb | Имя коллекции в Qdrant |

## Поиск (retrieval)

Реализация: `RetrievalService.retrieveWithScores()`.

| Переменная | По умолчанию | Описание |
|------------|--------------|----------|
| `RAG_TOP_K` | 5 | Сколько фрагментов вернуть |
| `RAG_MIN_RELEVANCE_SCORE` | 0.35 | Минимальный порог сходства (cosine) |
| `RAG_FILTER_TAGS` | — | Ограничить заметки по тегам (необязательно) |

Фильтры по метаданным проходят санитизацию (`sanitizeVaultMetadataFilter`) — защита от обхода путей в API.

## Строгая привязка к базе знаний

`RAG_STRICT_GROUNDING=true` (рекомендуется в продакшене):

1. Ответ **только** из текста фрагментов в system prompt.
2. Политика в `secure-prompt.builder.ts` — запрет выдумок, обязательные ссылки `[n]` в тексте.
3. Нет подходящего контекста → сообщение `KB_ABSENT_MESSAGE`, LLM **не вызывается**.

## Источники в ответе API

Поле `sources[]` — метаданные для UI (файлы **не скачиваются**):

```json
{
  "index": 1,
  "title": "Онбординг",
  "sourcePath": "hr/onboarding.md",
  "chunkIndex": 2,
  "excerpt": "...",
  "confidence": 0.82,
  "tags": ["internal"],
  "modifiedAt": "2024-01-15T10:00:00.000Z",
  "usedInPrompt": true
}
```

`grounding.retrieval` — прозрачность: сколько кандидатов найдено, сколько прошло порог, сколько попало в промпт.

## API для администраторов

Не предназначен для вызова из браузера пользователей. Нужен заголовок `x-rag-admin-key`.

| Метод | Назначение |
|-------|------------|
| `POST /api/rag/index` | Полная или инкрементальная индексация |
| `GET /api/rag/index/job` | Статус фоновой задачи |
| `POST /api/rag/search` | Семантический поиск (отладка) |
| `GET /api/rag/status` | Состояние Qdrant и индексации |

## Отключение RAG

`RAG_ENABLED=false`: при строгой привязке — всегда «информация отсутствует»; иначе — обычный системный промпт без базы знаний.

## Файлы в коде

| Файл | Роль |
|------|------|
| `services/rag/rag-pipeline.ts` | Подготовка контекста для чата |
| `services/rag/retrieval.service.ts` | Поиск в Qdrant |
| `services/grounding/secure-prompt.builder.ts` | System prompt и политика |
| `services/rag/markdown-chunking.ts` | Vault → фрагменты |
| `services/qdrant/qdrant-vector-store.service.ts` | Запись и поиск векторов |
