# Multi-Tenant RAG Chat Support — Complete Research Guide

> **Target**: Super-light MVP — Multi-tenant RAG chat support for companies
> **Stack**: Java Spring Boot + Ollama + Vector DB  
> **Goal**: Understand the concept end-to-end, then build minimal.

---

## 1. What is RAG in 30 Seconds

RAG = **Retrieval-Augmented Generation**.

Instead of asking an LLM to answer from its training data (which doesn't know your docs), you:

```
User Query → [1] Embed query → [2] Search Vector DB → Top-K relevant chunks
                                                              ↓
[3] Prompt = "Answer using ONLY these chunks:\n{chunks}\n\nQ: {query}"
                                                              ↓
                                                          LLM → Answer
```

**THREE steps only:**

| Step | What | Tool |
|------|------|------|
| **1. Index (once)** | Chop docs → Embed each chunk → Store vectors | Ollama embedding model + Vector DB |
| **2. Retrieve (per query)** | Embed question → Find nearest chunks | Vector DB similarity search |
| **3. Generate (per query)** | Stuff chunks into prompt → Ask LLM | Ollama chat model |

**No training. No fine-tuning. Just lookup + generation.**

---

## 2. Architecture — Your MVP

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────┐
│   TENANT A   │     │   TENANT B       │     │   TENANT C   │
│  (Company X) │     │  (Company Y)     │     │  (Company Z) │
└──────┬───────┘     └──────┬───────────┘     └──────┬───────┘
       │                    │                         │
       └────────────────────┼─────────────────────────┘
                            │ HTTPS
                            ▼
              ┌─────────────────────────┐
              │   SPRING BOOT API        │
              │   POST /api/chat         │
              │   POST /api/upload       │
              │   POST /api/ask          │
              └────┬─────────┬──────────┘
                   │         │
          ┌────────▼──┐  ┌──▼──────────┐
          │   OLLAMA   │  │  VECTOR DB  │
          │  (chat +   │  │  (pgvector  │
          │  embed)    │  │  or local)  │
          └────────────┘  └─────────────┘
```

### Data Flow

```
INDEXING (once per document):
  PDF/TXT/MD → chunk (200-500 tokens) → embed via Ollama → store vector + text + tenant_id

QUERY (per user question):
  Question → embed via Ollama → search vector DB WHERE tenant_id = X
  → top 5 chunks → build prompt → send to Ollama chat model → return answer
```

---

## 3. Tech Stack — What to Use (MVP Decisions)

### Core

| Component | Choice | Why |
|-----------|--------|-----|
| **Backend** | Spring Boot 3.4+ (Java 21+) | You're a Java dev. This is home. |
| **AI Framework** | **Spring AI** *(recommended)* or **LangChain4j** | Spring AI = Spring-team backed, simpler. LangChain4j = more features. Both work. |
| **LLM Runner** | **Ollama** | Runs locally, no API key, no cloud, no data leak. |
| **Chat Model** | `llama3.2` (3B) or `gemma3:4b` or `qwen3:4b` | Small enough for CPU, smart enough for RAG. |
| **Embed Model** | `nomic-embed-text:v1.5` (274MB, 768-dim) or `qwen3-embedding:0.6b` (639MB) | Tiny, fast, CPU-friendly. |
| **Vector DB** | **pgvector** (PostgreSQL extension) | You already know SQL. No new infra. Row-level security for multi-tenant. |

### Why pgvector for Multi-Tenant?

| Pattern | What | Pros | Cons |
|---------|------|------|------|
| **Silo** | 1 vector DB per tenant | Maximum isolation | Ops nightmare, expensive |
| **Pool** | 1 shared DB, filter by tenant_id | Simple, cheap | Must enforce filter at DB level |
| **Bridge** | 1 shared DB, separate indexes/namespaces | Balance | More complex |

**For MVP → Pool pattern with pgvector.** One PostgreSQL DB. Every row has `tenant_id`. Every query includes `WHERE tenant_id = ?`. PostgreSQL Row-Level Security enforces it at engine level.

### Why Spring AI Over LangChain4j

| Factor | Spring AI | LangChain4j |
|--------|-----------|-------------|
| Backed by | Spring team | Community |
| Spring integration | Native (starts with Spring Initializr) | Good but separate |
| Multi-tenant filtering | `FilterExpression` API built-in | Manual |
| Provider swap | Change 1 dependency + config | Same |
| Simplicity | ✅ Cleaner API | More features, more complexity |

**Verdict**: For MVP understanding RAG concepts → **Spring AI**. It's the path of least resistance for a Spring Boot dev.

---

## 4. Tools You Must Install

### Essential

```bash
# 1. Java 21+ (check: java -version)
#    → SDKMAN: curl -s "https://get.sdkman.io" | bash
#    → sdk install java 21.0.6-tem

# 2. Spring Boot project (use Spring Initializr)
#    → https://start.spring.io/
#    Dependencies: Spring Web, Spring AI (Ollama, pgvector), PostgreSQL Driver

# 3. Docker & Docker Compose (for PostgreSQL + pgvector)
#    → https://docs.docker.com/engine/install/
#    Check: docker --version && docker compose version

# 4. Ollama
#    → curl -fsSL https://ollama.com/install.sh | sh
#    Check: ollama --version

# 5. Pull Ollama models (small, CPU-friendly)
ollama pull llama3.2        # 2.0GB - chat model
ollama pull nomic-embed-text # 274MB - embedding model
```

### Optional But Helpful

```bash
# 6. pgvector Docker image
docker pull pgvector/pgvector:0.8.0-pg17

# 7. Open WebUI (visual playground)
docker run -d -p 3000:8080 --add-host=host.docker.internal:host-gateway \
  -v open-webui:/app/backend/data \
  --name open-webui --restart always \
  ghcr.io/open-webui/open-webui:main
```

---

## 5. Project Structure (Minimal MVP)

```
rag-support/
├── pom.xml                              # Spring Boot 3.4+, Spring AI, pgvector
├── docker-compose.yml                   # PostgreSQL + pgvector
├── src/main/java/com/rag/
│   ├── RagApplication.java              # @SpringBootApplication
│   ├── config/
│   │   └── OllamaConfig.java            # Ollama client config
│   ├── controller/
│   │   └── ChatController.java          # REST: /api/chat, /api/upload
│   ├── service/
│   │   ├── RagService.java              # Core RAG: retrieve + generate
│   │   ├── DocumentIngestionService.java # Chunk + embed + store
│   │   └── TenantContext.java           # ThreadLocal tenant_id holder
│   ├── model/
│   │   └── ChatRequest.java             # {tenantId, query, sessionId}
│   └── filter/
│       └── TenantFilter.java            # Extract tenant from header → context
└── src/main/resources/
    └── application.yml                  # Ollama + pgvector config
```

### Key Files (What Each Does)

| File | Lines | Responsibility |
|------|-------|----------------|
| `pom.xml` | ~50 | Dependencies: Spring Boot, Spring AI, pgvector |
| `docker-compose.yml` | ~20 | PostgreSQL 17 + pgvector on port 5432 |
| `TenantContext.java` | ~20 | `ThreadLocal<String>` — holds current tenant |
| `TenantFilter.java` | ~30 | `OncePerRequestFilter` — extracts `X-Tenant-Id` header |
| `DocumentIngestionService.java` | ~60 | Read file → chunk → embed → store in pgvector |
| `RagService.java` | ~40 | Query → embed → search → build prompt → call LLM → return |
| `ChatController.java` | ~30 | POST /api/chat: receive query, return answer |
| `application.yml` | ~25 | Configure Ollama URL, models, pgvector |

---

## 6. The Minimal Code (What Matters)

### 6a. Application Config

```yaml
# application.yml
spring:
  ai:
    ollama:
      base-url: http://localhost:11434
      chat:
        options:
          model: llama3.2
          temperature: 0.3
      embedding:
        options:
          model: nomic-embed-text
    vectorstore:
      pgvector:
        index-type: HNSW
        distance-type: COSINE_DISTANCE
        dimensions: 768          # nomic-embed-text output
        initialize-schema: true  # auto-create tables

  datasource:
    url: jdbc:postgresql://localhost:5432/ragdb
    username: raguser
    password: ragpass
```

### 6b. Tenant Filter (The Multi-Tenant Key)

```java
// Every request has an X-Tenant-Id header
@Component
public class TenantFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                     HttpServletResponse response,
                                     FilterChain chain) {
        String tenantId = request.getHeader("X-Tenant-Id");
        if (tenantId != null) {
            TenantContext.setTenantId(tenantId); // ThreadLocal
        }
        try {
            chain.doFilter(request, response);
        } finally {
            TenantContext.clear(); // Always clean up!
        }
    }
}
```

### 6c. Core RAG Service

```java
@Service
public class RagService {

    private final VectorStore vectorStore;
    private final ChatClient chatClient;

    public RagService(VectorStore vectorStore, ChatClient.Builder chatBuilder) {
        this.vectorStore = vectorStore;
        this.chatClient = chatBuilder.build();
    }

    public String ask(String question) {
        // Step 1: Retrieve relevant context FROM THIS TENANT ONLY
        String tenantId = TenantContext.getTenantId();
        FilterExpression tenantFilter = filterBuilder()
            .eq("tenant_id", tenantId)
            .build();

        List<Document> docs = vectorStore.similaritySearch(
            SearchRequest.query(question)
                .withTopK(5)
                .withSimilarityThreshold(0.75)
                .withFilterExpression(tenantFilter)  // ← ISOLATION
        );

        // Step 2: Generate with context
        String context = docs.stream()
            .map(Document::getContent)
            .collect(Collectors.joining("\n\n---\n\n"));

        return chatClient.prompt()
            .system("You are a support assistant. Answer using ONLY the context below. " +
                     "If the answer isn't in the context, say 'I don't know'.")
            .user("Context:\n" + context + "\n\nQuestion: " + question)
            .call()
            .content();
    }
}
```

### 6d. Document Ingestion

```java
@Service
public class DocumentIngestionService {

    private final VectorStore vectorStore;
    private final TokenTextSplitter splitter;

    public void ingest(String tenantId, MultipartFile file) {
        // 1. Read file
        String text = new String(file.getBytes());

        // 2. Chunk into pieces
        List<Document> chunks = splitter.split(text);

        // 3. Attach metadata (critical for multi-tenant!)
        chunks.forEach(doc -> doc.getMetadata().put("tenant_id", tenantId));

        // 4. Embed + Store (Spring AI auto-embeds using Ollama)
        vectorStore.add(chunks);
    }
}
```

---

## 7. What You Need to Learn (Priority Order)

### Must Learn (to build the MVP)

| # | Topic | Why | Time |
|---|-------|-----|------|
| 1 | **What is a vector embedding?** | Core concept. Text → numbers. Similar texts = similar numbers. | 30 min |
| 2 | **Cosine similarity** | How "distance" between vectors tells you relevance. | 20 min |
| 3 | **RAG pipeline** (this doc) | Ingestion vs Query — two completely separate phases. | 1 hr |
| 4 | **Spring AI ChatClient + VectorStore** | Only 2 classes. ChatClient talks to LLM. VectorStore stores/search docs. | 2 hr |
| 5 | **pgvector HNSW index** | How vector search is fast. HNSW = approximate nearest neighbor. | 30 min |
| 6 | **Multi-tenant isolation** | TenantId filter on every query. ThreadLocal. Row-Level Security. | 1 hr |

### Nice to Know (after MVP)

| # | Topic | Why Later |
|---|-------|-----------|
| 7 | **Chunking strategies** | Overlap, semantic chunking, context windows |
| 8 | **Hybrid search (BM25 + vector)** | Catches keyword matches vector search misses |
| 9 | **Reranking** | Retrieve 20, rerank to 5 — better precision |
| 10 | **Ollama model quantization** | Smaller models = faster but slightly dumber |
| 11 | **Spring Security with multi-tenant JWT** | Real auth replacing the simple header |
| 12 | **Observability (token counting, latency)** | Production readiness |

---

## 8. Your Learning Path (Java Dev Perspective)

Since you're a Java dev, here's how concepts map to what you know:

| RAG Concept | Java Analogy |
|-------------|--------------|
| **Embedding** | Like a `hashCode()` but for meaning — similar texts have similar hash values |
| **Vector DB** | Like a `Map<float[], String>` with nearest-neighbor search |
| **Cosine Similarity** | Like `equals()` comparison between meaning-vectors |
| **Chunking** | Splitting a long `String` into `List<String>` fragments |
| **Top-K Retrieval** | `stream().sorted().limit(5).collect()` |
| **Prompt** | A `String.format()` template with injected context |
| **LLM Call** | `RestTemplate.postForObject(ollamaUrl, prompt, String.class)` |
| **Tenant Context** | `ThreadLocal<String>` — like MDC in logging |
| **HNSW Index** | Like a `ConcurrentHashMap` for vectors — makes search fast |

---

## 9. Step-by-Step MVP Build Plan

### Phase 1: Infrastructure (Day 1)

```
☐ Install Java 21+ via SDKMAN
☐ Install Docker + Docker Compose
☐ Install Ollama
☐ ollama pull llama3.2
☐ ollama pull nomic-embed-text
☐ Create Spring Boot project (Spring Initializr)
☐ Write docker-compose.yml for PostgreSQL + pgvector
☐ docker compose up -d
```

### Phase 2: Core RAG (Day 2)

```
☐ Configure application.yml (Ollama + pgvector)
☐ Implement TenantContext.java (ThreadLocal)
☐ Implement TenantFilter.java (extract from header)
☐ Implement RagService.java (retrieve + generate)
☐ Implement ChatController.java (POST /api/chat)
☐ Test: curl -X POST -H "X-Tenant-Id: acme" -d '{"query":"What is our return policy?"}'
```

### Phase 3: Document Ingestion (Day 3)

```
☐ Implement DocumentIngestionService.java (chunk + embed + store)
☐ Add POST /api/upload endpoint
☐ Upload a sample PDF/TXT → verify it's stored
☐ Ask a question about it → verify RAG works
☐ Test with Tenant A docs → Tenant B can't see them
```

### Phase 4: Polish (Day 4)

```
☐ Error handling (no docs found, Ollama down, etc.)
☐ Basic logging with tenant_id in MDC
☐ Simple rate limiting
☐ Test with 2 tenants, 100+ docs
```

---

## 10. Key Gotchas (From Production RAG Systems)

1. **Chunk size matters more than model choice.** 200-500 tokens. Too small = lost context. Too big = diluted signal.
2. **Embed model dimensions must match** between index and query. nomic-embed-text = 768 dims.
3. **Tenant filter at DB level, NOT in app code.** PostgreSQL Row-Level Security > manual WHERE clause.
4. **Ollama default context = 2048 tokens.** Increase with `num_ctx: 8192` for longer chunks.
5. **Always clean ThreadLocal** in a `finally` block — or you leak tenant IDs across requests.
6. **Similarity threshold matters.** 0.75 is a good starting point. Too low = bad chunks confuse model.
7. **Never use SimpleVectorStore** (in-memory) for anything beyond "hello world". Use pgvector from day one.
8. **Spring AI auto-pulls models** on first use. Can take 5+ minutes. Set `pull-model-strategy: never` and pull manually.

---

## 11. Ollama Models — Your Options

### Chat Models (for generation)

| Model | Size | RAM | Quality | Notes |
|-------|------|-----|---------|-------|
| `llama3.2` | 2.0 GB | 4 GB | Good | Best balance for CPU |
| `gemma3:4b` | 2.5 GB | 4 GB | Good | Google, multilingual |
| `qwen3:4b` | 2.5 GB | 4 GB | Good | Strong reasoning |
| `llama3.1:8b` | 4.7 GB | 8 GB | Better | Needs more RAM |
| `deepseek-r1:7b` | 4.7 GB | 8 GB | Better | Strong reasoning |

### Embedding Models (for vector search)

| Model | Size | Dims | Quality | Notes |
|-------|------|------|---------|-------|
| `nomic-embed-text:v1.5` | 274 MB | 768 | Good | Default, CPU, fast |
| `qwen3-embedding:0.6b` | 639 MB | 1024 | Better | Multilingual |
| `mxbai-embed-large` | 670 MB | 1024 | Best English | English-only |
| `all-minilm` | 46 MB | 384 | OK | For prototyping only |

**Start with**: `llama3.2` + `nomic-embed-text`. Upgrade when you understand the basics.

---

## 12. Testing Your RAG System

```bash
# 1. Upload a document (Tenant A)
curl -X POST http://localhost:8080/api/upload \
  -H "X-Tenant-Id: acme-corp" \
  -F "file=@return-policy.pdf"

# 2. Ask a question (Tenant A)
curl -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: acme-corp" \
  -d '{"query":"What is the return window?"}'

# 3. Try from Tenant B — should NOT see Acme's data
curl -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: other-inc" \
  -d '{"query":"What is the return window?"}'
# Expected: "I don't know" or docs-specific answer
```

---

## 13. Resources to Read

| Resource | What You'll Learn |
|----------|------------------|
| [Spring AI Reference Docs](https://docs.spring.io/spring-ai/reference/) | Official API docs |
| [Spring AI RAG Tutorial (DevGlan)](https://www.devglan.com/spring-ai/build-ai-knowledge-assistant-spring-ai) | Step-by-step Spring Boot + Ollama |
| [Spring AI + pgvector Multi-Tenant](https://dev.to/machinecodingmaster/stop-spinning-up-separate-vector-dbs-multi-tenant-spring-ai-with-pgvector-metadata-filtering-346b) | Multi-tenant with FilterExpression |
| [pgvector README](https://github.com/pgvector/pgvector) | All pgvector operations |
| [Ollama GitHub](https://github.com/ollama/ollama) | Ollama API reference |
| [RAG from Scratch (Python)](https://github.com/spinov001-art/rag-tutorial-python) | 100-line Python RAG — read this first to understand concepts |

### Recommendation: Read in This Order

1. **RAG from Scratch (Python, 100 lines)** — Understand the concept raw, no framework
2. **Spring AI RAG Tutorial** — See it in Java/Spring
3. **Multi-Tenant Spring AI article** — Understand tenant isolation
4. **Spring AI Reference Docs** — Deep dive when you hit questions

---

## 14. Fallback: If Spring Boot Feels Like Too Much for MVP

There's an even simpler approach to understand RAG first:

```python
# rag_minimal.py — 30 lines, no frameworks
import ollama

# Index: store chunks in memory
docs = ["Company return policy: 30 days", "Contact: support@acme.com"]
chunks = []
for d in docs:
    emb = ollama.embeddings(model='nomic-embed-text', prompt=d)['embedding']
    chunks.append({'text': d, 'embedding': emb})

# Query
question = "What is the return policy?"
q_emb = ollama.embeddings(model='nomic-embed-text', prompt=question)['embedding']

# Cosine similarity (simplified)
import numpy as np
scores = [np.dot(q_emb, c['embedding']) for c in chunks]
best = chunks[np.argmax(scores)]

# Generate
prompt = f"Answer using: {best['text']}\nQ: {question}"
answer = ollama.chat(model='llama3.2', messages=[{'role': 'user', 'content': prompt}])
print(answer['message']['content'])
```

**Run Python → verify you understand → THEN build the Java version.**

---

## 15. What You DON'T Need (Avoid These)

| ❌ Don't Need | Why |
|--------------|-----|
| OpenAI/Anthropic API key | Ollama = local, free, private |
| GPU | These models run on CPU fine |
| Kubernetes | Docker Compose is enough for MVP |
| Redis/Memcached | Add later if needed |
| ElasticSearch | pgvector covers vector + keyword search |
| Fine-tuning | RAG replaces fine-tuning for this use case |
| Python | Your stack is Java. Spring AI handles everything. |
| LangChain/LlamaIndex | Spring AI = The Java way to do RAG |
| Complex chunking strategies | Simple fixed-size with overlap works for MVP |

---

## Summary: Your Action Items

```
Immediate:
  ☐ Install Java 21, Docker, Ollama
  ☐ ollama pull llama3.2 nomic-embed-text
  ☐ Read the Python 30-line RAG example above
  ☐ Create Spring Boot project with Spring AI + pgvector

Questions for you:
  1. Do you have PostgreSQL experience? (pgvector needs Postgres basics)
  2. What kind of docs will tenants upload? (PDF? TXT? Markdown?)
  3. How will tenants authenticate? (Simple header for MVP? JWT later?)
  4. Do you want to start with the Python prototype first to feel the concept?
```

---

*Research complete. Stored in semantic-memory for future agents.*

*Generated: June 23, 2026*
