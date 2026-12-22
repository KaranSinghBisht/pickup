# The voice server. Build it from the top of the repo: see docs/DEPLOY.md.
FROM node:22-bookworm-slim
ENV NODE_ENV=production
RUN corepack enable
WORKDIR /pickup

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/voice/package.json apps/voice/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
RUN pnpm install --frozen-lockfile --prod --filter @pickup/voice...

COPY packages/core/src packages/core/src
COPY apps/voice/src apps/voice/src

WORKDIR /pickup/apps/voice
ENV DATA_DIR=/data
EXPOSE 8787
# The host attaches its disk at /data as root, so hand it over, then run without root's rights.
CMD ["sh", "-c", "mkdir -p /data && chown -R node:node /data && exec setpriv --reuid=node --regid=node --init-groups node --import tsx src/server.ts"]
