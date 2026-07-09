# AI Orchestrator

NestJS orchestration backend with a built-in chat UI, streaming responses, session-aware follow-ups, deterministic tools, and a tenant screening workflow.

## What this project does

- Serves a browser chat UI from `/`
- Accepts synchronous and streaming orchestration requests
- Supports `mock`, `ollama`, and `langchain` execution modes
- Uses session memory for follow-up questions like "What is the capital?"
- Auto-routes deterministic queries to built-in tools
- Exposes tenant screening both as a direct API and through orchestration/chat

## Current capabilities

### Chat UI

Open [http://localhost:3000](http://localhost:3000) after starting the app.

The UI currently includes:

- streaming chat via `POST /orchestrator/run/stream`
- fallback to `POST /orchestrator/run` if SSE is unavailable
- session persistence in `localStorage`
- provider/model/agent status in the header
- dark/light theme toggle
- `New chat` to reset session context
- `Stop` to cancel an in-flight stream
- a hidden-by-default **Tenant Screening** modal opened from the `Screen tenant` button

### Built-in tools

The tool registry currently exposes these tools:

| Tool | What it is for | Notes |
|------|-----------------|-------|
| `search` | General information lookup | Currently mocked; used as a fallback/general-purpose lookup tool in the registry |
| `calculator` | Arithmetic expressions and math queries | Handles expressions such as `12 * (3 + 4)` with deterministic results |
| `weather` | Current weather and short-term forecasts | Uses Open-Meteo for current conditions and 24-48 hour forecasts |
| `date_day` | Current date and weekday questions | Best for prompts like `what day is it` or `what is today's date` |
| `tenant_screening` | Structured rental application screening | Returns deterministic score, decision, rationale, and factor breakdown |

### Tenant screening workflow

Tenant screening is available in three ways:

1. Direct API: `POST /tenant-screening/screen`
2. Orchestration API: `POST /orchestrator/run` with `metadata.application`
3. Chat UI: click `Screen tenant`, fill the modal form, and submit

The scoring engine returns:

- `decision`: `proceed`, `manual_review`, or `reject`
- `totalScore`: total score out of 100
- `factors`: breakdown across eligibility, affordability, stability, rental history, and risk flags
- `rationale`: human-readable explanation of the result

## Architecture

```mermaid
flowchart LR
  Browser -->|GET /| ChatUI
  Browser -->|POST /orchestrator/run| OrchestratorAPI
  Browser -->|POST /orchestrator/run/stream| StreamAPI
  ChatUI -->|screen tenant| TenantModal
  OrchestratorAPI --> Engine
  StreamAPI --> Engine
  Engine --> Memory
  Engine --> Tools
  Engine --> Providers
  Providers --> OllamaBackend
  Providers --> LangchainWorkflow
  Engine --> TenantScreeningAPI
```

### Orchestration paths

- `mock`: mocked provider for local development
- `ollama`: direct provider path with streaming support
- `langchain`: LangGraph workflow with context building, planning, tool execution, and synthesis

### Session-aware follow-ups

The backend stores lightweight in-memory context per session. Example:

1. `Tell me about Japan`
2. `What is the capital?`

The second message can resolve against the active subject from the first turn.

## Prerequisites

- Node.js 20+
- npm
- [Ollama](https://ollama.com/) for local model execution
- Docker Engine + Docker Compose v2 for containerized runs

## Quick start

```bash
cp .env.example .env
npm install
ollama pull llama3.2
npm run start:dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Configuration modes

### 1. Mock provider

Use this when you want the app running without a real model backend.

```env
LLM_PROVIDER=mock
```

### 2. Ollama provider

Use the direct Ollama execution path.

```env
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_DEFAULT_MODEL=llama3.2
```

### 3. LangChain + Ollama

Use the LangGraph orchestration path with an Ollama model backend.

```env
LLM_PROVIDER=langchain
LANGCHAIN_MODEL_BACKEND=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_DEFAULT_MODEL=llama3.2
```

This mode adds:

- multi-step LangGraph workflow
- tool execution inside the workflow
- streaming tool status events
- active session context during planning/synthesis

### 4. LangChain + OpenAI-compatible API

Use this with endpoints like LM Studio, vLLM, LocalAI, or any OpenAI-compatible chat completion server.

```env
LLM_PROVIDER=langchain
LANGCHAIN_MODEL_BACKEND=openai-compatible
OPENAI_COMPATIBLE_BASE_URL=http://localhost:1234/v1
OPENAI_COMPATIBLE_API_KEY=dummy
OPENAI_COMPATIBLE_MODEL=qwen2.5-7b-instruct
```

## Ollama and Docker notes

### Local Ollama on host

```bash
ollama pull llama3.2
```

Recommended `.env`:

```env
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_DEFAULT_MODEL=llama3.2
```

### Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Pull a model into the Ollama container the first time:

```bash
docker compose exec ollama ollama pull llama3.2
```

Alternatives:

```bash
sh scripts/ollama-pull.sh
docker compose --profile pull run --rm ollama-pull
```

If Ollama is already running on your host, you can point the app at it instead:

```bash
docker compose -f docker-compose.yml -f docker-compose.host-ollama.yml up --build
```

## API reference

### Health check

```bash
curl http://localhost:3000/health
```

### Orchestrator config

```bash
curl http://localhost:3000/orchestrator/config
```

Example response:

```json
{
  "provider": "langchain",
  "backend": "ollama",
  "model": "llama3.2",
  "defaultAgentId": "default-agent"
}
```

### Run orchestration

```bash
curl -X POST http://localhost:3000/orchestrator/run \
  -H 'Content-Type: application/json' \
  -d '{"query":"Hello, what can you do?"}'
```

Optional request fields:

- `sessionId`
- `agentId`
- `metadata`

Example deterministic tool queries:

```bash
curl -X POST http://localhost:3000/orchestrator/run \
  -H 'Content-Type: application/json' \
  -d '{"query":"12 * (3 + 4)"}'

curl -X POST http://localhost:3000/orchestrator/run \
  -H 'Content-Type: application/json' \
  -d '{"query":"next 24 hours forecast for Islamabad"}'

curl -X POST http://localhost:3000/orchestrator/run \
  -H 'Content-Type: application/json' \
  -d '{"query":"what day is it"}'
```

### Run orchestration with tenant screening metadata

```bash
curl -X POST http://localhost:3000/orchestrator/run \
  -H 'Content-Type: application/json' \
  -d '{
    "query": "screen this tenant application",
    "metadata": {
      "application": {
        "fullName": "Jane Doe",
        "age": 31,
        "monthlyIncome": 7200,
        "employmentStatus": "employed",
        "employer": "Acme Corp",
        "jobTenureMonths": 30,
        "requestedRent": 2200,
        "householdSize": 2,
        "pets": false,
        "smoking": false,
        "creditScore": 735,
        "priorEvictions": 0,
        "criminalRecord": false,
        "landlordReferencesCount": 2
      }
    }
  }'
```

### Stream orchestration (SSE)

```bash
curl -N -X POST http://localhost:3000/orchestrator/run/stream \
  -H 'Content-Type: application/json' \
  -H 'Accept: text/event-stream' \
  -d '{"query":"What is 2+2?"}'
```

Typical event types:

- `meta`
- `tool_start`
- `tool_end`
- `token`
- `done`
- `cancelled`
- `error`

Example SSE sequence:

```text
event: meta
data: {"requestId":"...","sessionId":"...","agentId":"default-agent"}

event: tool_start
data: {"toolName":"calculator","input":{"query":"2+2"}}

event: tool_end
data: {"toolName":"calculator","output":"Calculator result: 2+2 = 4"}

event: token
data: {"content":"Calculator result: 2+2 = 4"}

event: done
data: {"provider":"ollama","latencyMs":123}
```

### Cancel an active stream

```bash
curl -X POST http://localhost:3000/orchestrator/cancel \
  -H 'Content-Type: application/json' \
  -d '{"requestId":"your-request-id"}'
```

### Tenant screening API

```bash
curl -X POST http://localhost:3000/tenant-screening/screen \
  -H 'Content-Type: application/json' \
  -d '{
    "fullName": "Jane Doe",
    "age": 31,
    "monthlyIncome": 7200,
    "employmentStatus": "employed",
    "employer": "Acme Corp",
    "jobTenureMonths": 30,
    "requestedRent": 2200,
    "householdSize": 2,
    "pets": false,
    "smoking": false,
    "creditScore": 735,
    "priorEvictions": 0,
    "criminalRecord": false,
    "landlordReferencesCount": 2
  }'
```

Example response:

```json
{
  "totalScore": 90,
  "decision": "proceed",
  "rationale": "Decision is proceed based on affordability ratio 3.27, strongest area \"Affordability\", and weakest area \"Rental History\".",
  "factors": [
    {
      "factor": "Eligibility",
      "score": 10,
      "maxScore": 10,
      "summary": "adult applicant"
    }
  ],
  "applicant": {
    "fullName": "Jane Doe"
  }
}
```

## Tenant screening form fields

The built-in modal form collects:

- `fullName`
- `age`
- `monthlyIncome`
- `requestedRent`
- `employmentStatus`
- `employer`
- `jobTenureMonths`
- `householdSize`
- `creditScore`
- `priorEvictions`
- `landlordReferencesCount`
- `pets`
- `smoking`
- `criminalRecord`

The UI includes field-level hints so users understand how each input influences the score.

## Environment variables

| Variable | Default in code | Description |
|----------|------------------|-------------|
| `PORT` | `3000` | HTTP port |
| `NODE_ENV` | `development` | Runtime environment |
| `LLM_PROVIDER` | `mock` | `mock`, `ollama`, or `langchain` |
| `LANGCHAIN_MODEL_BACKEND` | `ollama` | `ollama` or `openai-compatible` |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama API base URL |
| `OLLAMA_DEFAULT_MODEL` | `llama3.2` | Default Ollama model |
| `OPENAI_COMPATIBLE_BASE_URL` | `http://localhost:1234/v1` | OpenAI-compatible base URL |
| `OPENAI_COMPATIBLE_API_KEY` | `dummy` | API key for OpenAI-compatible servers |
| `OPENAI_COMPATIBLE_MODEL` | `qwen2.5-7b-instruct` | Model name for OpenAI-compatible mode |
| `WEATHER_GEOCODING_BASE_URL` | `https://geocoding-api.open-meteo.com/v1/search` | Open-Meteo geocoding endpoint |
| `WEATHER_FORECAST_BASE_URL` | `https://api.open-meteo.com/v1/forecast` | Open-Meteo forecast endpoint |
| `WEATHER_DEFAULT_UNITS` | `metric` | Weather units |
| `OLLAMA_PULL_ON_START` | `false` | Docker auto-pull toggle |
| `DEFAULT_AGENT_ID` | `default-agent` | Default agent ID |

Note: `.env.example` is set up for a practical local Ollama workflow even though the code-level fallback for `LLM_PROVIDER` is `mock`.

## Project structure

```text
public/               # Chat UI assets
src/
├── config/           # Environment config
├── dto/              # API DTOs
├── interfaces/       # Shared provider/tool interfaces
├── modules/
│   ├── agents/       # Agent selection
│   ├── health/       # Health endpoint
│   ├── langchain/    # LangGraph workflow + model adapters
│   ├── llm/          # Mock and Ollama provider services
│   ├── memory/       # Session memory/context
│   ├── orchestrator/ # Main orchestration API
│   ├── tenant-screening/ # Tenant screening API and scoring
│   └── tools/        # Tool registry and tool utilities
scripts/
└── ollama-pull.sh    # Docker helper for pulling models
```

## Scripts

| Script | Description |
|--------|-------------|
| `npm run start` | Start the Nest app |
| `npm run start:dev` | Start with hot reload |
| `npm run build` | Compile TypeScript |
| `npm run start:prod` | Run the compiled app |
| `npm run lint` | Run ESLint with `--fix` |
| `npm run docker:build` | Build Docker services |
| `npm run docker:up` | Build and start via Docker Compose |
| `npm run docker:down` | Stop Docker services |

## Notes and limitations

- Session memory is currently in-memory only
- Tenant screening expects structured application data
- Weather lookups depend on Open-Meteo availability
- Best LangChain results come from tool-capable models
