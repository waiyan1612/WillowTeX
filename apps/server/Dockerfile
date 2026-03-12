FROM node:25-trixie AS base
RUN apt-get update && apt-get install -y git --no-install-recommends && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm

FROM base AS installer
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml .npmrc ./
COPY apps/server/ ./apps/server/
RUN pnpm install --frozen-lockfile
WORKDIR /app/apps/server
RUN pnpm build
WORKDIR /app
RUN pnpm --filter @willowtex/server deploy /deploy/prod

FROM base AS prod
WORKDIR /app
COPY --from=installer /deploy/prod ./
EXPOSE 1234
CMD ["node", "dist/server.js"]
