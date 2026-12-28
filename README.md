# SemanticCache for Ollama (Next.js)

A full-stack **Next.js + TypeScript** semantic caching layer and interactive chat dashboard for local **Ollama** LLMs. Instead of relying on brittle exact-string matching, SemanticCache embeds incoming prompts into a 384-dimensional semantic vector space, detects paraphrased or semantically equivalent questions, and serves cached responses in **~1 ms** with **0 LLM tokens used**.

---

## Why Semantic Caching?

Traditional exact-match caches miss when users rephrase the same question:
- `"What is Python?"` vs. `"Explain Python to me"`
- `"all the skill req to become a best web developer"` vs. `"skill req for web developer"`

SemanticCache bridges that gap:
- **Near-Zero Latency on Hits**: Cached responses return in **1–5 ms** instead of waiting **5–15 seconds** for local LLM inference.
- **Measurable Token Savings**: Tracks actual Ollama input/output tokens (`prompt_eval_count` + `eval_count`) on cache misses vs. tokens avoided on cache hits.
- **Zero External API Keys**: Runs 100% locally with Ollama and an in-process 384-dim semantic embedder—no OpenAI key or external vector database required.

---

## Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                        Next.js App Router UI                         │
│  • TokenTelemetryBar (Tokens Used, Saved, Reduction %, Hit Rate)     │
│  • ChatPanel (Model Picker, Threshold/Temp Sliders, Per-Reply Stats) │
│  • CacheInspector (Cached Entries, Namespaces, Request & Near-Miss)  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ POST /api/chat
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│                       CacheEngine (src/lib/cache)                    │
│  1. keyBuilder.ts     → SHA-256 Namespace (model + temp + system)    │
│  2. embeddings.ts     → 384-dim L2-normalized semantic vector        │
│  3. ttlClassifier.ts  → Auto TTL tier (factual / standard / volatile)│
└───────────────┬───────────────────────────────────┬──────────────────┘
                │ HIT (>= threshold)                │ MISS (< threshold)
                ▼                                   ▼
   Return cached response               Call Ollama (/api/chat)
   • 0 LLM tokens used                  • Real prompt & completion tokens
   • +N tokens saved                    • Store vector + response + TTL
```

---

## Key Features

1. **Semantic Vector Matching (`embeddings.ts`)**
   - Generates 384-dimensional L2-normalized embeddings in `< 1 ms` using intent/stop-word normalization, synonym & typo canonicalization (e.g., `req` → `require`, `developement` → `develop`), stemming, unigrams/bigrams, and character 3-grams.
   - Configurable cosine similarity threshold (`0.60`–`0.98`, default `0.78`).

2. **Parameter & System-Prompt Namespace Isolation (`keyBuilder.ts`)**
   - Hashes `model`, normalized `temperature`, `maxTokens`, and `systemPrompt` with SHA-256 into a 16-character `namespace`.
   - Identical prompts with different models, temperatures, or system prompts never cross-contaminate.

3. **Content-Aware TTL Classification (`ttlClassifier.ts`)**
   - **Volatile (`5m`)**: Time-sensitive queries (`today`, `latest`, `now`, `weather`, `stock price`, etc.).
   - **Factual (`24h+`)**: Stable conceptual, programming, and definitional queries (`what is`, `explain`, `algorithm`, etc.).
   - **Standard (`24h`)**: Default TTL tier for general queries.

4. **Real-Time Token & Latency Telemetry (`TokenTelemetryBar.tsx` + `ChatPanel.tsx`)**
   - **Per-Response Result Box**: Shows whether each reply came from **Semantic Cache** or **Ollama**, response time (`ms`), **LLM Tokens Used** (input + output), **Tokens Saved**, and the **Matched Cached Question**.
   - **Global Dashboard**: Tracks cumulative LLM tokens used, tokens saved, token reduction %, cache hit rate, near-misses, and average hit vs. miss latency.

5. **OpenAI-Compatible Drop-In Proxy (`/api/v1/chat/completions`)**
   - Exposes an OpenAI-style chat completions endpoint with `X-Cache-Status` (`HIT` / `MISS`), `X-Cache-Similarity`, and `X-Cache-Namespace` response headers.

---

## Project Structure

```text
Semantic_Cache_project/
├── .env.local                          # Ollama URL, default model, threshold, TTL
├── next.config.ts                      # Next.js config
├── package.json                        # Dependencies & scripts
└── src/
    ├── app/
    │   ├── globals.css                 # Tailwind base & custom scrollbars
    │   ├── layout.tsx                  # Root dark-mode layout
    │   ├── page.tsx                    # Main dashboard & state coordinator
    │   └── api/
    │       ├── chat/route.ts           # Main chat endpoint with cache + telemetry
    │       ├── models/route.ts         # Lists installed Ollama models
    │       ├── cache/route.ts          # Inspect, delete, or flush cache entries
    │       └── v1/chat/completions/
    │           └── route.ts            # OpenAI-compatible proxy endpoint
    ├── components/
    │   ├── CacheInspector.tsx          # Cache entries & request/near-miss log UI
    │   ├── ChatPanel.tsx               # Chat window, tuning sliders, per-reply stats
    │   ├── MarkdownRenderer.tsx        # GFM Markdown & code block renderer
    │   └── TokenTelemetryBar.tsx       # Top KPI cards for token & latency metrics
    └── lib/
        ├── ollama.ts                   # Ollama REST client (/api/tags, /api/chat)
        └── cache/
            ├── embeddings.ts           # 384-dim semantic embedder
            ├── engine.ts               # CacheEngine orchestrator & analytics
            ├── keyBuilder.ts           # SHA-256 namespace & cache key builder
            ├── ttlClassifier.ts        # Prompt-based TTL tier classifier
            └── types.ts                # Shared TypeScript interfaces
```

---

## Prerequisites

- **Node.js** `20+` and **npm**
- **Ollama** installed and running locally (`http://127.0.0.1:11434`) with at least one chat model pulled, for example:
  ```bash
  ollama pull gemma4:e2b
  ```

---

## Getting Started

1. **Install dependencies**
   ```bash
   cd /Users/ashinde/Desktop/SemanticCache/Semantic_Cache_project
   npm install
   ```

2. **Configure environment variables** (`.env.local` is pre-configured):
   ```env
   OLLAMA_BASE_URL=http://127.0.0.1:11434
   OLLAMA_DEFAULT_MODEL=gemma4:e2b
   SEMANTIC_CACHE_THRESHOLD=0.78
   SEMANTIC_CACHE_DEFAULT_TTL_SECONDS=86400
   ```

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Build for production**
   ```bash
   npm run build
   npm run start
   ```

---

## Testing Semantic Caching

1. Ask `"What is Python?"` (or click the **1. What is Python?** quick-try pill).
   - Result: **Cache Miss** — calls Ollama, records real input/output tokens, and stores the response.
2. Ask `"Explain Python to me"` (or click **2. Explain Python to me**).
   - Result: **Cache Hit** — returns in ~1 ms with **0 LLM tokens used** and **100% of tokens saved**.
3. Open **Tuning** to adjust the **Similarity Threshold**, change **Temperature**, or edit the **System Prompt** to observe namespace isolation in the **Cache Inspector**.

---

## API Reference

### `POST /api/chat`
Primary chat endpoint used by the UI.
```json
{
  "model": "gemma4:e2b",
  "messages": [{ "role": "user", "content": "What is Python?" }],
  "temperature": 0.7,
  "threshold": 0.78,
  "bypassCache": false
}
```

### `POST /api/v1/chat/completions`
OpenAI-compatible drop-in proxy endpoint returning `X-Cache-Status`, `X-Cache-Similarity`, and `X-Cache-Namespace` headers.
```bash
curl -i -X POST http://localhost:3000/api/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemma4:e2b",
    "messages": [{"role": "user", "content": "Explain Python to me"}]
  }'
```

### `GET /api/models`
Returns Ollama connection status and locally available models.

### `GET /api/cache` & `DELETE /api/cache`
- `GET /api/cache`: Returns `analytics` and all stored `entries`.
- `DELETE /api/cache?id=<entryId>`: Deletes a single cache entry.
- `DELETE /api/cache?namespace=<ns>`: Flushes a specific namespace.
- `DELETE /api/cache?resetStats=true`: Flushes all entries and resets token/latency counters.
