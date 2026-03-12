# WillowTeX

A real-time collaborative LaTeX editor. Multiple users can edit documents simultaneously with CRDT-based conflict-free merging, and compile to PDF on demand.

## Features

- Real-time collaboration via Yjs CRDTs
- CodeMirror 6 editor with LaTeX syntax highlighting
- PDF compilation via Tectonic (no TeX Live required)
- Offline editing with local IndexedDB cache
- Light/dark theme (follows system preference, manually overridable)
- Document list — create, open, delete

## Services & Ports

| Service    | Port | Description                       |
|------------|------|-----------------------------------|
| web        | 5173 | React frontend (Vite dev server)  |
| server     | 1234 | WebSocket sync + REST API         |
| compiler   | 3001 | LaTeX → PDF compile service       |
| postgres   | 5432 | Document metadata                 |
| valkey     | 6379 | Redis-compatible (CRDT transport) |
| localstack | 4566 | S3-compatible blob storage        |

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and Docker Compose
- [pnpm](https://pnpm.io/installation)
- Node.js ≥ 20
- [Tectonic](https://tectonic-typesetting.github.io/en-US/install.html) (for the compiler service)

## Local Development

1. Install dependencies
    ```bash
    pnpm install
    ```
2. Start infrastructure
    ```bash
    docker compose -f docker-compose.infra.yml --env-file .env.local up -d
    ```
3. Load environment variables
    ```bash
    set -a && source .env.local && set +a
    ```
4. Run services (each in its own terminal)
    ```bash
    # Server (WebSocket + REST API)
    pnpm --filter @willowtex/server dev:server
    
    # y-redis persistence worker
    pnpm --filter @willowtex/server dev:worker
    
    # Compiler
    pnpm --filter @willowtex/compiler dev
    
    # Frontend
    pnpm --filter @willowtex/web dev
    ```
The app is now live at [http://localhost:5173](http://localhost:5173). All services watch for file changes and reload automatically.

## Production

1. Build images
    ```bash
    docker build -t willowtex/server:latest   -f apps/server/Dockerfile   --target prod --platform=linux/amd64 . 
    docker build -t willowtex/compiler:latest -f apps/compiler/Dockerfile --target prod .
    docker build -t willowtex/web:latest      -f apps/web/Dockerfile      --target prod .
    ```
2. Start infrastructure
    ```bash
    docker compose -f docker-compose.infra.yml --env-file .env up -d
    ```
3. Start app services
    ```bash
    docker compose -f docker-compose.yml --env-file .env up -d
    ```
