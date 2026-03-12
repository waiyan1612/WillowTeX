FROM node:25-bookworm-slim AS base
RUN npm install -g pnpm

FROM base AS installer
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml .npmrc ./
COPY apps/web/ ./apps/web/
RUN pnpm install --frozen-lockfile
WORKDIR /app/apps/web
RUN pnpm build

FROM nginx:alpine AS prod
COPY --from=installer /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
