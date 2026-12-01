# Fly.io image for the API app: the web bundle and the API on one origin.
# Postgres is a second Fly app (server/fly/db). Build context is the repo
# root. Alpine, because the Debian images carried high/critical OS findings
# when scanned (docs/audits/fly-audit-2026-11-11.md). Stage 1 is the same bundle
# build as server/Dockerfile, which the compose deployment keeps using.

FROM node:22-bookworm-slim AS bundle
WORKDIR /src
COPY server/build-deps/package.json server/build-deps/package-lock.json tests/
RUN cd tests && npm ci --ignore-scripts
COPY webapp webapp
COPY online/src online/src
COPY tests/scripts/build-jsx.mjs tests/scripts/build-web.mjs tests/scripts/
RUN cd tests && node scripts/build-jsx.mjs && node scripts/build-web.mjs --online

FROM node:22-alpine AS deps
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

FROM node:22-alpine
# Take the OS fixes published since the base image was built; npm and yarn
# are not needed at run time.
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production PORT=3000 PUBLIC_DIR=/app/public
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY server/db ./db
COPY --from=bundle /src/online/dist ./public
USER node
EXPOSE 3000
CMD ["node", "src/index.js"]
