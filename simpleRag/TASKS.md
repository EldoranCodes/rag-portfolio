# Portfolio RAG Chat — MVP Tasks

---

## Phase 1: Setup Infrastructure

- [ ] **Install Java 21** — `sdk install java 21.0.6-tem` (or use your existing)
- [ ] **Install Ollama** — `curl -fsSL https://ollama.com/install.sh | sh`
- [ ] **Pull models**:
  ```bash
  ollama pull llama3.2
  ollama pull nomic-embed-text
  ```
- [ ] **Verify Ollama** — `ollama list` shows both models

---

## Phase 2: Run the App

- [ ] **Build the project**:
  ```bash
  cd simpleRag
  ./mvnw clean package -DskipTests
  ```
- [ ] **Start the app**:
  ```bash
  ./mvnw spring-boot:run
  ```
- [ ] **Check health**:
  ```bash
  curl http://localhost:8080/api/health
  # → {"status":"ok"}
  ```

---

## Phase 3: Test RAG

- [ ] **Verify auto-ingest** (look for logs):
  ```
  Ingested 'about-me.md' → 3 chunks
  Knowledge base loaded. Total vectors: 3
  ```
- [ ] **Test a question**:
  ```bash
  curl -X POST http://localhost:8080/api/chat \
    -H "Content-Type: application/json" \
    -H "X-API-Key: portfolio-rag-key-2026" \
    -d '{"query":"What skills do you have?"}'
  ```
- [ ] **Test with no relevant docs** (should get "I don't know"):
  ```bash
  curl -X POST http://localhost:8080/api/chat \
    -H "Content-Type: application/json" \
    -H "X-API-Key: portfolio-rag-key-2026" \
    -d '{"query":"What is the meaning of life?"}'
  ```
- [ ] **Test missing API key** (should get 401):
  ```bash
  curl -X POST http://localhost:8080/api/chat \
    -H "Content-Type: application/json" \
    -d '{"query":"test"}'
  ```

---

## Phase 4: Widget Integration

- [ ] **Create an HTML test page**:
  ```html
  <!DOCTYPE html>
  <html>
  <head><title>Test Widget</title></head>
  <body>
    <h1>My Portfolio</h1>
    <p>Welcome to my site!</p>
    <script src="http://localhost:8080/widget.js"
            data-api-url="http://localhost:8080"
            data-api-key="portfolio-rag-key-2026">
    </script>
  </body>
  </html>
  ```
- [ ] **Open in browser** — chat bubble appears bottom-right
- [ ] **Ask a question** — type "What projects have you built?" and verify response
- [ ] **Test mobile** — resize browser to < 480px, verify responsive layout

---

## Phase 5: Customize

- [ ] **Update `knowledge/about-me.md`** with your real info
- [ ] **Change API key** in `application.yml`
- [ ] **Adjust chunk size** in `DocumentService.java` (the `TokenTextSplitter` parameters) if answers feel off
- [ ] **Tweak similarity threshold** in `RagService.java` (currently `0.5`) — higher = stricter matching

---

## Phase 6: Polish

- [ ] **Add loading states** — widget already has "Thinking..." indicator
- [ ] **Handle errors gracefully** — widget shows error messages
- [ ] **Add your PDF resume** to `knowledge/` folder (the app auto-ingests it)
- [ ] **Verify cross-tenant isolation not needed** — it's a single-portfolio app, no multi-tenancy required

---

## Stretch Goals (After MVP)

- [ ] **Switch to pgvector** for persistent storage (add docker-compose.yml, change config)
- [ ] **Dockerize the app** — `Dockerfile` + `docker-compose.yml` for one-command deploy
- [ ] **Rate limiting** — prevent spam on the chat endpoint
- [ ] **Streaming responses** — use SSE so answers appear token-by-token
- [ ] **Conversation memory** — keep chat history in session
- [ ] **Deploy** — Railway, Render, or a cheap VPS
- [ ] **CORS domain whitelist** — restrict to your actual portfolio domain
- [ ] **Dark mode** — widget follows system preference
