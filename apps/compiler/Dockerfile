FROM node:25-bookworm-slim AS base
RUN apt-get update && apt-get install -y git curl ca-certificates --no-install-recommends && \
    curl -L https://github.com/tectonic-typesetting/tectonic/releases/download/tectonic%400.15.0/tectonic-0.15.0-x86_64-unknown-linux-musl.tar.gz \
    -o /tmp/tectonic.tar.gz && \
    tar -xzf /tmp/tectonic.tar.gz -C /usr/local/bin && \
    rm /tmp/tectonic.tar.gz && \
    rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm

FROM base AS installer
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml .npmrc ./
COPY apps/compiler/ ./apps/compiler/
RUN pnpm install --frozen-lockfile
WORKDIR /app/apps/compiler
RUN pnpm build
WORKDIR /app
RUN pnpm --filter @willowtex/compiler deploy /deploy/prod

FROM base AS prod
WORKDIR /app
COPY --from=installer /deploy/prod ./
EXPOSE 3001
CMD ["node", "dist/index.js"]
