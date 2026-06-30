# Architecture & Request Flow

## End-to-End Flow: Widget → Backend → Ollama → Response

```mermaid
sequenceDiagram
    actor Visitor as Portfolio Visitor
    participant Widget as Chat Widget (widget.js)
    participant API as Spring Boot API (ChatController)
    participant Security as Security Filter (X-API-Key)
    participant RAG as RagService
    participant Vector as SimpleVectorStore
    participant Embed as Ollama Embed Model (nomic-embed-text)
    participant LLM as Ollama Chat Model (llama3.2)
    participant KB as knowledge/about-me.md

    Note over KB,Vector: ON STARTUP — Indexing Phase
    KB->>RAG: @PostConstruct loadKnowledgeBase()
    RAG->>RAG: TokenTextSplitter (chunks)
    RAG->>Embed: embed each chunk
    Embed-->>RAG: float[768] vectors
    RAG->>Vector: store(vectors + text + metadata)

    Note over Visitor,Widget: ON QUERY — Request Phase
    Visitor->>Widget: types question
    Widget->>Widget: render user message bubble
    Widget->>API: POST /api/chat { query: "what skills?" }
    Widget->>Security: header X-API-Key

    Security->>Security: validate API key
    alt Invalid API Key
        Security-->>Widget: 401 Unauthorized
        Widget->>Widget: show error bubble
    end

    API->>RAG: ask("what skills?")
    
    RAG->>Embed: embed("what skills?")
    Embed-->>RAG: query vector [0.23, -0.45, ...]
    
    RAG->>Vector: similaritySearch(builder.query("what skills?").topK(5).build())
    Vector->>Vector: cosine similarity scan
    Vector-->>RAG: top 5 matching documents

    alt No documents found
        RAG->>LLM: prompt("Answer about portfolio owner. Q: what skills?")
        LLM-->>RAG: "I don't have that information"
    else Documents found
        RAG->>RAG: build context string from chunks
        Note over RAG: "Context:\n[Java, Spring Boot, ...]\n\nQuestion: what skills?"
        RAG->>LLM: system("Answer using ONLY context...") + user(context + question)
        LLM-->>RAG: "Joel is a Java developer skilled in Spring Boot, Docker, Kubernetes..."
    end

    RAG-->>API: "Joel is a Java developer skilled in..."
    API-->>Widget: { "answer": "Joel is a Java developer..." }
    Widget->>Widget: render bot message bubble
    
    Note over RAG: LOGGED
    RAG->>RAG: log.info("Q: what skills? → A: Joel is...")
```

---

## Simplified Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        BROWSER (Portfolio Site)                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                    Chat Widget (widget.js)                     │   │
│  │                                                                │   │
│  │  ┌──────────┐     ┌─────────────┐     ┌──────────────────┐   │   │
│  │  │  Bubble   │────▶│  Input Box  │────▶│  fetch(POST)    │   │   │
│  │  │  (open/   │     │  "what      │     │  /api/chat      │   │   │
│  │  │   close)  │     │   skills?"  │     │  + X-API-Key    │   │   │
│  │  └──────────┘     └─────────────┘     └────────┬─────────┘   │   │
│  │                                                  │             │   │
│  │  ┌───────────────────────────────────────────────▼──────────┐ │   │
│  │  │              Message Display Area                         │ │   │
│  │  │  ┌──────────┐  ┌──────────────────┐  ┌──────────────┐   │ │   │
│  │  │  │ Welcome  │  │ User: "what      │  │ Bot: "Joel   │   │ │   │
│  │  │  │ Message  │  │ skills?"         │  │ is skilled   │   │ │   │
│  │  │  └──────────┘  └──────────────────┘  │ in Java..."  │   │ │   │
│  │  │                                       └──────────────┘   │ │   │
│  │  └───────────────────────────────────────────────────────────┘ │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└──────────────────────┬──────────────────────────────────────────────────┘
                       │ HTTPS
                       │ POST /api/chat
                       │ headers: Content-Type, X-API-Key
                       ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                    SPRING BOOT BACKEND (port 8080)                        │
│                                                                          │
│  ┌─────────────────┐    ┌─────────────────┐    ┌────────────────────┐   │
│  │ SecurityConfig  │───▶│ ChatController  │───▶│   RagService       │   │
│  │ (OncePerRequest │    │ POST /api/chat  │    │   .ask(query)      │   │
│  │  Filter)        │    │ GET /api/health │    │                    │   │
│  │                 │    └─────────────────┘    │  ┌──────────────┐  │   │
│  │ checks         │                           │  │ 1. embed     │  │   │
│  │ X-API-Key      │                           │  │    query     │──┼──┐ │
│  └─────────────────┘                           │  └──────┬───────┘  │ │ │
│                                                │         │          │ │ │
│  ┌─────────────────────────────────────────────┼─────────┼──────────┘ │ │
│  │                    VECTOR DB                │         │            │ │
│  │  ┌──────────────────────────────────────┐   │         │            │ │
│  │  │  SimpleVectorStore (in-memory)       │   │         │            │ │
│  │  │                                      │   │         │            │ │
│  │  │  chunk_id │ vector[768]│ text      │   │         │            │ │
│  │  │  ────────┼───────────┼────────── │   │         │            │ │
│  │  │  1        │ [0.2,-0.1...]│ "Joel is│   │         │            │ │
│  │  │           │             │ a Java..." │   │         │            │ │
│  │  │  2        │ [0.5,0.3...] │ "Skilled │   │         │            │ │
│  │  │           │             │ in Spring"│   │         │            │ │
│  │  │  3        │ [-0.1,0.7..]│ "Experi-  │   │         │            │ │
│  │  │           │             │ ence at..."│   │         │            │ │
│  │  │                                      │   │         │            │ │
│  │  │  2. similaritySearch(queryVec, topK) │◀──┼─────────┘            │ │
│  │  │  3. returns top 5 chunks             │   │                      │ │
│  │  └──────────────────────────────────────┘   │                      │ │
│  └─────────────────────────────────────────────┼──────────────────────┘ │
│                                                │                        │
│  ┌─────────────────────────────────────────────┼──────────────────────┐ │
│  │                  OLLAMA (localhost:11434)    │                      │ │
│  │                                             │                      │ │
│  │  ┌──────────────────────┐   ┌───────────────▼──────────────┐      │ │
│  │  │  Embedding Model     │   │      Chat Model              │      │ │
│  │  │  nomic-embed-text    │   │      llama3.2                │      │ │
│  │  │  (274MB, 768-dim)    │   │      (2GB, 3B params)        │      │ │
│  │  │                      │   │                               │      │ │
│  │  │  input: "what        │   │  input: system + context      │      │ │
│  │  │         skills?"     │   │         + user question       │      │ │
│  │  │  output: [0.23, -    │   │                               │      │ │
│  │  │          0.45, ...]  │   │  output: "Joel is skilled     │      │ │
│  │  └──────────────────────┘   │         in Java and Spring"   │      │ │
│  │                             └───────────────────────────────┘      │ │
│  └─────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────────┐│
│  │                    KNOWLEDGE BASE (on startup)                       ││
│  │  ┌──────────────────────────────────────────────────────────────┐   ││
│  │  │  knowledge/about-me.md                                        │   ││
│  │  │  knowledge/resume.pdf  (optional)                             │   ││
│  │  │                                                               │   ││
│  │  │  DocumentService.@PostConstruct                               │   ││
│  │  │    → read file → split into chunks                            │   ││
│  │  │    → embed each chunk via Ollama                              │   ││
│  │  │    → store in SimpleVectorStore                               │   ││
│  │  └──────────────────────────────────────────────────────────────┘   ││
│  └──────────────────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Component Responsibility Matrix

| Layer | File | Lines | Responsibility |
|-------|------|-------|----------------|
| **UI** | `widget.js` | 175 | Renders floating bubble, handles input, calls API, displays messages |
| **API** | `ChatController.java` | 20 | Receives POST, delegates to RagService, returns JSON |
| **Security** | `SecurityConfig.java` | 29 | Validates X-API-Key header on `/api/*` routes |
| **CORS** | `WebConfig.java` | 18 | Allows cross-origin requests from portfolio domain |
| **Orchestration** | `RagService.java` | 58 | Coordinates embed → search → prompt → generate → log |
| **Ingestion** | `DocumentService.java` | 90 | Reads files → chunks → embeds → stores on startup |
| **Vector Store** | `VectorStoreConfig.java` | 15 | Creates SimpleVectorStore bean (in-memory) |
| **Embedding** | Ollama `nomic-embed-text` | - | Converts text → 768-dim float vectors |
| **Generation** | Ollama `llama3.2` | - | Reads context + question → generates natural answer |
| **Config** | `application.yml` | 17 | Model names, API key, server port |

---

## Request/Response Examples

### 1. Successful Chat

```
POST /api/chat
Headers:
  Content-Type: application/json
  X-API-Key: portfolio-rag-key-2026

Body:
  { "query": "What technologies do you use?" }

Response 200:
  { "answer": "I specialize in Java, Spring Boot, PostgreSQL, Docker, and Kubernetes. I also work with Spring AI and Ollama for AI/ML integration." }
```

### 2. No Relevant Context

```
POST /api/chat
Headers: ...

Body:
  { "query": "What is the meaning of life?" }

Response 200:
  { "answer": "I'm sorry, I don't have information about that." }
```

### 3. Unauthorized

```
POST /api/chat
Headers:
  Content-Type: application/json
  (missing X-API-Key)

Response 401:
  { "error": "Invalid or missing API key" }
```

---

## Startup Sequence

```
┌──────────┐   ┌──────────────┐   ┌────────────┐   ┌───────────┐   ┌──────────────┐
│  Spring  │   │  VectorStore │   │   Ollama   │   │  Ollama   │   │    Vector    │
│   Boot   │   │    Config    │   │   Embed    │   │   Chat    │   │    Store     │
└────┬─────┘   └──────┬───────┘   └─────┬──────┘   └─────┬────┘   └──────┬───────┘
     │                │                  │               │               │
     │ 1. start()     │                  │               │               │
     │───────────────▶│                  │               │               │
     │                │ 2. bean created  │               │               │
     │◀───────────────│                  │               │               │
     │                │                  │               │               │
     │ 3. @PostConstruct                 │               │               │
     │    DocumentService                │               │               │
     │──────────────────────────────────────────────────────────────────▶│
     │                │                  │               │               │
     │ 4. readFile │  │                  │               │               │
     │    about-me.md  │                  │               │               │
     │───────────────────────────────────────▶                           │
     │                │ 5. split chunks  │               │               │
     │───────────────────────────────────────▶                           │
     │                │ 6. embed chunk   │               │               │
     │──────────────────────────────────▶│               │               │
     │                │                  │──embedding──▶│               │
     │                │                  │◀─────vec─────│               │
     │ 7. store     │                  │               │               │
     │──────────────────────────────────────────────────────────────────▶│
     │                │                  │               │               │
     │ 8. ready to    │                  │               │               │
     │    serve       │                  │               │               │
     │◀───────────────│──────────────────│───────────────│───────────────│
```

---

## Key Numbers

| Metric | Value |
|--------|-------|
| Embedding vector dimensions | 768 (nomic-embed-text) |
| Chunk size | 300 tokens |
| Chunk overlap | 100 tokens |
| Max chunks per document | 1000 |
| Top-K retrieved | 5 |
| Similarity threshold | 0.0 (accept all, let LLM judge) |
| Chat model context window | 8192 tokens (llama3.2) |
| API auth | X-API-Key header |
| CORS | Allow all origins (local dev) |
| Vector store | In-memory (SimpleVectorStore) |
| Persistence | None (re-index on restart) |

---

## Files Referenced

```
simpleRag/
├── pom.xml                              # Dependencies
├── src/main/resources/
│   ├── application.yml                  # Config: models, port, API key
│   └── static/widget.js                 # Chat widget (frontend)
├── src/main/java/com/portfolio/rag/
│   ├── PortfolioRagApplication.java     # Entry point
│   ├── config/
│   │   ├── WebConfig.java              # CORS config
│   │   ├── SecurityConfig.java         # API key filter
│   │   └── VectorStoreConfig.java      # SimpleVectorStore bean
│   ├── controller/
│   │   └── ChatController.java         # REST endpoints
│   ├── dto/
│   │   └── ChatRequest.java            # Request body
│   └── service/
│       ├── RagService.java             # Core RAG logic
│       └── DocumentService.java        # Knowledge ingestion
└── knowledge/
    └── about-me.md                     # Default knowledge base
```
