# syntax=docker/dockerfile:1.6
FROM node:20-alpine AS base
WORKDIR /app
ENV PNPM_HOME="/root/.local/share/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS install
COPY pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/engine/package.json packages/engine/package.json
RUN pnpm install --filter @wintrbetter/web... --frozen-lockfile --prefer-offline || pnpm install --filter @wintrbetter/web...

FROM install AS build
COPY . .
RUN pnpm --filter @wintrbetter/shared build || true
RUN pnpm --filter @wintrbetter/web build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /root/.local/share/pnpm /root/.local/share/pnpm
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps ./apps
COPY --from=build /app/packages ./packages
COPY package.json pnpm-workspace.yaml ./
EXPOSE 3000
CMD ["pnpm", "--filter", "@wintrbetter/web", "start"]
