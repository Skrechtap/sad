# Техническая документация — корпоративный AI-чат

Полное описание системы: архитектура, RAG, безопасность, развёртывание и эксплуатация.

## Содержание

| Документ | Описание |
|----------|----------|
| [architecture.md](./architecture.md) | Архитектура системы, компоненты, потоки данных |
| [rag.md](./rag.md) | RAG: индексация, поиск, привязка к базе знаний, источники |
| [security.md](./security.md) | Безопасность: аутентификация, vault, промпты, nginx, API |
| [deployment.md](./deployment.md) | Руководство по развёртыванию (продакшен) |
| [docker.md](./docker.md) | Docker Compose, сети, тома, сервисы |
| [nginx.md](./nginx.md) | Nginx в продакшене: HTTPS, прокси, SSO |
| [ollama.md](./ollama.md) | Ollama: модели, эмбеддинги, настройка |
| [qdrant.md](./qdrant.md) | Qdrant: коллекции, фильтры, хранение |
| [indexing.md](./indexing.md) | Процесс индексации vault |
| [troubleshooting.md](./troubleshooting.md) | Диагностика и типичные ошибки |
| [production-recommendations.md](./production-recommendations.md) | Рекомендации для продакшена |

## Дополнительные материалы

| Путь | Тема |
|------|------|
| [../docker/DEPLOY-PRODUCTION.md](../docker/DEPLOY-PRODUCTION.md) | Краткая шпаргалка по деплою |
| [../nginx/CORPORATE-AUTH.md](../nginx/CORPORATE-AUTH.md) | Корпоративная аутентификация |
| [../nginx/PRODUCTION.md](../nginx/PRODUCTION.md) | Nginx (кратко) |
| [../docker/VAULT-SECURITY.md](../docker/VAULT-SECURITY.md) | Изоляция vault |
| [../docker/LOGGING.md](../docker/LOGGING.md) | Корпоративное логирование |

## Технологический стек

| Слой | Технологии |
|------|------------|
| Интерфейс | Vue 3, Vite, Pinia, Tailwind |
| API | Node.js 20, Express, TypeScript, Zod |
| ИИ | Ollama (чат и эмбеддинги) |
| Векторная БД | Qdrant |
| RAG | LangChain (разбиение на фрагменты), собственный pipeline поиска |
| База знаний | Obsidian vault (Markdown, только чтение) |
| Периметр | Nginx (TLS, лимиты, корпоративные заголовки) |

## Быстрый старт

```bash
# Разработка
docker compose up -d --build

# Продакшен
cp .env.production.example .env.production
cp backend/.env.production.example backend/.env.production
docker compose -f docker-compose.production.yml --env-file .env.production up -d --build
```
