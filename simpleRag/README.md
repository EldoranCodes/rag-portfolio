# Portfolio RAG Chat Widget

An embeddable chat widget for your portfolio website that answers questions about you using **Retrieval-Augmented Generation (RAG)**.

**Stack**: Spring Boot 3.4 + Spring AI + Ollama (local LLM) + SimpleVectorStore (in-memory)

---

## How It Works

```
Visitor asks "What technologies do you use?"
         │
         ▼
  Spring Boot API ──embedding→ Ollama (nomic-embed-text)
         │                        └─→ vector: [0.23, -0.45, ...]
         ▼
  SimpleVectorStore ──similarity search→ top 5 chunks
         │
         ▼
  Build prompt: "Answer using {chunks}. Q: {question}"
         │
         ▼
  Ollama (llama3.2) ──generates→ grounded answer
         │
         ▼
  Widget displays answer in chat bubble
```

### Two Phases

| Phase | When | What |
|-------|------|------|
| **Indexing** | On startup (`@PostConstruct`) | Reads `knowledge/` files → chunks → embeds → stores in vector DB |
| **Query** | Each chat message | Embeds question → retrieves similar chunks → LLM generates answer |

---

## Requirements

- Java 21+
- Docker (optional, for pgvector in future)
- Ollama with models pulled:
  ```bash
  ollama pull llama3.2
  ollama pull nomic-embed-text
  ```

---

## Quick Start

```bash
# 1. Start Ollama (if not already running)
ollama serve

# 2. Run the app
cd simpleRag
./mvnw spring-boot:run

# 3. Test it
curl -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -H "X-API-Key: portfolio-rag-key-2026" \
  -d '{"query":"What technologies do you use?"}'
```

---

## Embed in Your Portfolio

```html
<script src="http://localhost:8080/widget.js"
        data-api-url="http://localhost:8080"
        data-api-key="portfolio-rag-key-2026"
        data-title="Ask about me!"
        data-placeholder="Ask me anything...">
</script>
```

### Configuration Options

| Attribute | Default | Description |
|-----------|---------|-------------|
| `data-api-url` | `http://localhost:8080` | Backend API URL |
| `data-api-key` | `portfolio-rag-key-2026` | API key for authentication |
| `data-title` | `Ask about me!` | Chat header title |
| `data-placeholder` | `Ask me anything...` | Input placeholder text |

---

## Project Structure

```
simpleRag/
├── pom.xml                              # Maven config
├── README.md
├── TASKS.md
├── knowledge/                           # ← Put your files here
│   └── about-me.md                      # Knowledge base
├── src/main/java/com/portfolio/rag/
│   ├── PortfolioRagApplication.java
│   ├── config/
│   │   ├── WebConfig.java               # CORS config
│   │   └── SecurityConfig.java          # API key filter
│   ├── controller/
│   │   └── ChatController.java          # POST /api/chat
│   ├── dto/
│   │   └── ChatRequest.java
│   └── service/
│       ├── DocumentService.java         # Ingest PDF/MD → chunk → embed
│       └── RagService.java             # Core RAG: retrieve + generate
└── src/main/resources/
    ├── application.yml                  # Ollama + app config
    └── static/
        └── widget.js                    # Embeddable chat widget
```

---

## Customize Knowledge

Edit `knowledge/about-me.md` with your actual info. You can also add PDF files. The app auto-ingests on startup.

Supported formats: `.md`, `.txt`, `.pdf`

---

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/chat` | X-API-Key | Ask a question |
| GET | `/api/health` | None | Health check |
| GET | `/widget.js` | None | Chat widget script |
