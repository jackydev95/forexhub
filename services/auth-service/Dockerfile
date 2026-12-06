FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY services/auth-service ./services/auth-service
RUN pnpm install --filter @btf/auth-service... --no-frozen-lockfile
RUN pnpm --filter @btf/shared build && pnpm --filter @btf/auth-service build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=4001 DATA_DIR=/data
RUN mkdir -p /data && chown -R node:node /data
COPY --from=builder --chown=node:node /app/packages/shared ./packages/shared
COPY --from=builder --chown=node:node /app/services/auth-service ./services/auth-service
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
WORKDIR /app/services/auth-service
USER node
EXPOSE 4001
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1:4001/healthz || exit 1
CMD ["node", "dist/index.js"]
