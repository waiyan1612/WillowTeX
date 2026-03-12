# WillowTeX Design Spec
_Date: 2026-03-11_

## Overview

WillowTeX is a real-time collaborative LaTeX editor built as a pnpm monorepo with three services: a compile service, a sync server, and a React frontend. Auth is deferred to phase 2; all documents are openly accessible by UUID in this phase.

---

## Decisions Made

| Question | Decision |
|---|---|
| Build order | Service-by-service: compile → sync → frontend |
| Auth | Phase 2 — open access by UUID |
| Editor layout | Resizable split: editor left, PDF right |
| Compilation trigger | Manual button only |
| Home page | Yes — list, create, delete documents |
| Theme | System default (`prefers-color-scheme`) + manual toggle (stored in `localStorage`) |
| PDF viewer | `<iframe>` with `URL.createObjectURL(blob)` |
| CRDT persistence | y-redis (`@y/redis`) server + worker; Yjs update blobs stored in LocalStack (S3-compatible); state vectors + S3 references in PostgreSQL (`yhub_ydoc_v1`); Valkey is real-time transport only |

---

## Architecture

```
Browser
├── Home page     /                  → list + create docs (Postgres via sync server)
└── Editor page   /doc/:uuid
    ├── CodeMirror 6  ←→  Yjs Y.Text  ←→  y-indexeddb (offline cache)
    │                          │
    │                    y-websocket (client)
    │                          │ WebSocket
    │              ┌───────────▼────────────────────┐
    │              │   Sync Server (server.ts)       │
    │              │   @y/redis uWebSockets.js       │
    │              │     ←→ Valkey (real-time dist.) │
    │              │   REST: GET/POST/DELETE /docs   │
    │              │     ←→ Postgres (doc metadata)  │
    │              └────────────────────────────────┘
    │                          ▲
    │              ┌───────────┴────────────────────┐
    │              │   y-redis Worker (worker.ts)          │
    │              │   Valkey → merge → LocalStack (S3)  │
    │              │   state vectors → Postgres      │
    │              └────────────────────────────────┘
    │
    ├── [Compile] button
    │       │ POST /compile  (full .tex source)
    │       ▼
    │  ┌─────────────────────┐
    │  │   Compile Service   │
    │  │  Tectonic → PDF     │
    │  └─────────────────────┘
    │
    └── PDF pane  ←  <iframe src=blob:...>
```

---

## Service 1: Compile Service

**Port:** 3001
**Stack:** Node.js + TypeScript

### API

```
POST /compile
  Body: { source: string }
  200 → application/pdf (binary)
  422 → { error: string, log: string }
  408 → { error: "timeout" } after MAX_COMPILE_TIMEOUT_MS (default 30s)

GET /health
  200 → { status: "ok" }
```

### Internals

- Spawns `tectonic -` (reads LaTeX from stdin)
- Writes source to a temp dir, captures stdout (PDF bytes) and stderr (log)
- Cleans up temp files on completion or timeout
- Structured JSON logging for all requests

### Dockerfile

Multi-stage: `base` installs Tectonic, `dev` adds ts-node for hot reload, `prod` compiles TypeScript and runs minimal Node image.

---

## Service 2: Sync Server

**Port:** 1234
**Stack:** Node.js + TypeScript + `@y/redis` (uWebSockets.js)

The sync server runs as **two processes** (separate Docker services):

### 2a: WebSocket Server (`server.ts`)

Uses `@y/redis` server component (`registerYWebsocketServer`) on uWebSockets.js. Accepts WebSocket connections from clients and distributes Yjs updates via Valkey (Redis streams). Stateless — horizontally scalable.

Also serves the REST API directly on the uws app (not Express — incompatible with uws).

```
WS /sync/:docId   — @y/redis room, Valkey as real-time transport
```

### 2b: Persistence Worker (`worker.ts`)

Uses `@y/redis` worker component (`createWorker`). Reads pending Yjs updates from Valkey streams, merges them into a single blob, writes to LocalStack (S3-compatible), stores state vectors and S3 references in PostgreSQL.

**This is what makes CRDT state durable.** Without the worker, data lives only in Valkey (ephemeral).

### REST API

```
GET  /health
GET  /docs              → list all documents (id, name, created_at, updated_at)
POST /docs              → { id: uuid, name: string }
GET  /docs/:docId       → document metadata
DELETE /docs/:docId     → delete document
```

### Postgres Schema

```sql
-- Our table (init.sql)
CREATE TABLE documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL DEFAULT 'Untitled',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auto-created by @y/redis at startup
-- yhub_ydoc_v1: stores state vectors + S3 object references per document
```

---

## Service 3: Frontend

**Stack:** React + TypeScript + Vite + Tailwind CSS
**Port:** 5173 (dev)

### Pages

```
/              → Home — document list, "New Document", delete
/doc/:uuid     → Editor
```

### Editor Layout

```
┌─────────────────────────────────────────────────────┐
│  Toolbar: doc name | collaborators | [Compile] | ☀/☾ │
├──────────────────────┬──────────────────────────────┤
│                      │                              │
│   CodeMirror 6       ║   PDF Preview                │
│   (Yjs bound)        ║   <iframe blob>              │
│                      ║                              │
│                      ║  [Compiling...] overlay  or  │
│                      ║  [Error log panel]           │
└──────────────────────┴──────────────────────────────┘
              ↕ draggable divider
```

### Key Components

| Component             | Responsibility                                               |
|-----------------------|--------------------------------------------------------------|
| `useYjs(docId)`       | Creates `Y.Doc`, binds `y-websocket` + `y-indexeddb`         |
| `useCompile()`        | POSTs source to compile service, manages loading/error state |
| `Editor`              | CodeMirror 6 + `y-codemirror.next` binding                   |
| `PdfViewer`           | `<iframe>` with blob URL, revokes previous blob on update    |
| `ErrorLog`            | Displays Tectonic error log verbatim in monospace on 422     |
| `CollaboratorAvatars` | Online users from Yjs awareness (name + colour dot)          |

### Theme

- CSS variables for colours, toggled by `data-theme` on `<html>`
- Default: `prefers-color-scheme`; persisted in `localStorage` on manual toggle
- Tailwind `darkMode: 'class'`

---

## Infrastructure

### docker-compose.infra.yml

Infrastructure services on the `willowtex` Docker network: `postgres`, `valkey`, `localstack`

- `localstack` runs LocalStack 4.x (S3-compatible); `docker/localstack/init-s3.sh` creates the `yhub` bucket automatically on startup
- Start once, leave running: `docker compose -f docker-compose.infra.yml --env-file .env.local up -d`

### docker-compose.yml

Production app services that join the external `willowtex` network: `compiler`, `server`, `worker`, `web`

- `worker` runs `worker.ts` (y-redis persistence)
- `web` (nginx) proxies `/api/` → server and `/compiler/` → compiler; serves the static Vite build
- All services use built images (no source mounts)
- Start with: `docker compose -f docker-compose.yml --env-file .env up -d`

### Monorepo Structure

```
/
├── apps/
│   ├── web/
│   ├── server/               # server.ts + worker.ts (two processes)
│   └── compiler/
├── docker/
│   ├── postgres/init.sql     # documents table only
│   ├── valkey/valkey.conf
│   └── localstack/
│       └── init-s3.sh        # Creates yhub bucket on startup
├── docker-compose.infra.yml
├── docker-compose.yml
├── .env
├── .env.local
└── pnpm-workspace.yaml
```

Types (`DocumentMeta`, `CreateDocumentRequest`, `CompileRequest`) are inlined in each app — no shared package.

---

## Out of Scope (Phase 2)

- Authentication (JWT, room access control)
- Version history (Yjs snapshots in Postgres)
- Binary assets / multi-file projects
- react-pdf with text selection / annotations
- Streaming compile log output via SSE
