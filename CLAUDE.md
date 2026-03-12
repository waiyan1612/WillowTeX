# CLAUDE.md — WillowTeX

This file describes the architecture, stack, and conventions for **WillowTeX** — a real-time collaborative LaTeX editor with CRDT-based sync and server-side compilation.

---

## Project Overview

WillowTeX is a web-based collaborative LaTeX editor where multiple users can edit documents simultaneously with conflict-free merging (CRDT), and compile to PDF on demand via a backend compilation service.

---

## Tech Stack

### Frontend
- **Framework**: React (TypeScript)
- **Editor**: CodeMirror 6
- **CRDT**: Yjs (`yjs` package)
- **Editor binding**: `y-codemirror.next`
- **WebSocket sync**: `y-websocket` (client)
- **Offline persistence**: `y-indexeddb`
- **Styling**: Tailwind CSS

### Backend (Server)
- **Runtime**: Node.js (TypeScript)
- **WebSocket server**: `@y/redis` (uWebSockets.js — yhub server)
- **Real-time distribution**: Valkey (Redis streams via `@y/redis`)
- **CRDT persistence**: y-redis worker flushes merged update blobs to LocalStack (S3-compatible); state vectors/references in PostgreSQL
- **Transport**: WebSockets (uWebSockets.js)

### Compilation Service
- **Compiler**: Tectonic (self-contained LaTeX engine, no TeX Live required)
- **Language**: Node.js (TypeScript) subprocess wrapper
- **Interface**: REST endpoint — POST `/compile` → returns PDF bytes or error log
- **Deployment**: Sidecar container or separate microservice

### Storage
- **Document metadata**: PostgreSQL (`documents` table — id, name, timestamps)
- **CRDT real-time transport**: Valkey (Redis streams — y-redis distributes updates between clients)
- **CRDT durable blobs**: LocalStack (S3-compatible — y-redis worker persists merged Yjs update blobs)
- **CRDT metadata**: PostgreSQL (`yhub_ydoc_v1` table — auto-created by `@y/redis`, stores state vectors and S3 references)
- **Compiled PDFs**: Generated on demand, returned as binary — not stored

---

## Architecture

```
┌──────────────────────────────────────────────────┐
│                    Browser                       │
│                                                  │
│  CodeMirror 6  ◄──► Yjs Doc                     │
│                        │                        │
│                   y-indexeddb (local cache)      │
│                        │                        │
│                   y-websocket (client)           │
└────────────────────────┼─────────────────────────┘
                         │ WebSocket
┌────────────────────────▼─────────────────────────┐
│              Sync Server (server.ts)             │
│                                                  │
│   @y/redis server (uWebSockets.js)               │
│      ◄──► Valkey (Redis streams, real-time)      │
│   REST API: GET/POST/DELETE /docs                │
│      ◄──► PostgreSQL (document metadata)         │
└──────────────────────────────────────────────────┘
                         ▲
┌────────────────────────┴─────────────────────────┐
│          y-redis Worker (worker.ts)              │
│                                                  │
│   Reads Valkey streams → merges Yjs updates      │
│      → persists blobs to LocalStack (S3)         │
│      → writes state vectors to PostgreSQL        │
└──────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────┐
│           Compilation Service                    │
│                                                  │
│   POST /compile  →  Tectonic  →  PDF bytes       │
└──────────────────────────────────────────────────┘
```

---

## Directory Structure

```
/
├── apps/
│   ├── web/                  # React frontend
│   │   ├── src/
│   │   │   ├── editor/       # CodeMirror + Yjs setup
│   │   │   ├── components/   # UI components
│   │   │   ├── hooks/        # useYjs, useCompile, etc.
│   │   │   └── lib/          # API clients, utils
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   ├── server/               # WebSocket / CRDT sync server + y-redis worker
│   │   ├── src/
│   │   │   ├── server.ts     # @y/redis uws server + REST API
│   │   │   ├── worker.ts     # y-redis persistence worker
│   │   │   ├── config.ts     # env var validation
│   │   │   ├── lib/
│   │   │   │   └── yhub.ts   # lib0 env bridge + S3Storage factory
│   │   │   ├── db/           # pg Pool + document CRUD
│   │   │   └── routes/       # document routes (uws HTTP)
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── compiler/             # LaTeX compilation microservice
│       ├── src/              # Node.js (TypeScript) source
│       └── Dockerfile
│
├── docker/
│   ├── postgres/
│   │   └── init.sql          # Schema bootstrap (documents table only)
│   ├── valkey/
│   │   └── valkey.conf       # Valkey config
│   └── localstack/
│       └── init-s3.sh        # Creates yhub bucket on LocalStack startup
│
├── docker-compose.infra.yml  # Infrastructure: postgres, valkey, localstack
├── docker-compose.yml        # Production app services (built images)
├── .env                      # Production env vars
├── .env.local                # Local dev env vars
└── CLAUDE.md
```

---

## Key Concepts

### CRDT Sync (Yjs + y-redis)
- Each document is a `Y.Doc` with a `Y.Text` type bound to the CodeMirror editor
- Awareness (cursor positions, user presence) is handled via `y-protocols/awareness`
- **Real-time transport**: Valkey (Redis streams) — `@y/redis` server distributes Yjs updates between connected clients in real time
- **Durable persistence**: The y-redis worker process reads pending updates from Valkey streams, merges them into a single Yjs update blob, and writes to LocalStack (S3-compatible). State vectors and S3 object references are stored in PostgreSQL (`yhub_ydoc_v1` table, auto-managed by `@y/redis`). Valkey is NOT the persistence layer — LocalStack S3 is.
- Clients may go offline; IndexedDB caches local state and syncs on reconnect
- Document CRDT state survives server restarts: on reconnect, `@y/redis` loads the latest blob from LocalStack S3 and replays it

### LaTeX Compilation
- Compilation is triggered explicitly (button) or debounced on idle (configurable)
- The compile service accepts raw `.tex` source, runs Tectonic, and returns either:
  - `200 OK` with `Content-Type: application/pdf`
  - `422 Unprocessable` with plain-text error log
- PDF is displayed in an embedded viewer (`react-pdf` or `<iframe>`)
- Long compilations should stream log output via SSE or WebSocket

### Document Identity
- Each document has a UUID used as the Yjs room name and DB primary key
- Share links are `/doc/:uuid` — joining the same room merges CRDT state automatically

---

## API Contracts

### Server
```
WS /sync/:docId        — Yjs WebSocket room
GET /docs              — list all documents
GET /docs/:docId       — fetch document metadata
POST /docs             — create new document
DELETE /docs/:docId    — delete document
GET /health            — health check
```

### Compile Service
```
POST /compile
  Body: { source: string, format?: "pdf" | "dvi" }
  Response (200): application/pdf binary
  Response (422): { error: string, log: string }
```

---

## Docker Setup

Infrastructure and app services are split into two Compose files sharing an external `willowtex` network.

### Infrastructure (`docker-compose.infra.yml`)
- **postgres** — document metadata + y-redis CRDT metadata (`yhub_ydoc_v1`)
- **valkey** — Redis-compatible; real-time Yjs update distribution via streams
- **localstack** — S3-compatible (LocalStack 4.x); durable Yjs update blob storage (bucket: `yhub`, auto-created via `docker/localstack/init-s3.sh`)

### Production App Services (`docker-compose.yml`)
- **compiler** — LaTeX → PDF via Tectonic
- **server** — y-redis WebSocket server + REST API (uWebSockets.js)
- **worker** — y-redis persistence worker (flushes Valkey → LocalStack S3 + Postgres)
- **web** — React frontend (nginx serving static build, proxies `/api/` → server and `/compiler/` → compiler)

### Production build

```bash
docker compose -f docker-compose.yml --env-file .env up -d
```

---

## Conventions

- All async errors from the compile service must surface in the editor UI — never silently fail
- CRDT document updates must be debounced before triggering persistence writes (default: 500ms)
- Never store raw LaTeX source separately from Yjs state — Yjs is the source of truth
- Compilation is stateless: the compile service receives full source on every request
- Use structured logging (JSON) in all backend services
- All user-facing error messages from LaTeX compilation should show the Tectonic error log verbatim

---

## Future Considerations

- **Binary assets**: images/figures via `y-map` storing asset references + S3 upload
- **Version history**: periodic Yjs state snapshots stored in Postgres
- **Auth**: JWT-based, room access controlled by document ownership
- **Multi-file projects**: `Y.Map` of `Y.Text` per file, compile service accepts a tarball
- **Typst support**: Typst binary can replace Tectonic with minimal compile service changes
