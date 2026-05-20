# Qdrant (Docker)

- **Image**: `qdrant/qdrant:v1.14.1`
- **Persistent storage**: Docker volume `qdrant_data` → `/qdrant/storage`
- **HTTP API**: `6333` (gRPC `6334` inside the network)
- **Health**: `GET /readyz`

Embeddings and payloads are stored in collection `obsidian_kb` (configurable via `QDRANT_COLLECTION`).

Production tips:

- Set `QDRANT_API_KEY` and pass it to both Qdrant and backend.
- Use incremental indexing (`npm run rag:index` or `POST /api/rag/index` with `mode: incremental`).
- Back up the `qdrant_data` volume on a schedule.
