# Build context is the REPO ROOT (see docker-compose.yml): the image bundles the
# online web build and the API together so one container serves both from one
# origin. Stage 1 compiles the JSX and vendors React/pdf.js (needs the network
# once); stage 2 is the runtime, production deps only, non-root.

FROM node:22-bookworm-slim AS bundle
WORKDIR /src
# Babel only (server/build-deps), installed where build-jsx.mjs resolves it;
# the test tooling in tests/package.json never enters the build.
COPY server/build-deps/package.json server/build-deps/package-lock.json tests/
RUN cd tests && npm ci --ignore-scripts
COPY webapp webapp
COPY online/src online/src
COPY tests/scripts/build-jsx.mjs tests/scripts/build-web.mjs tests/scripts/
RUN cd tests && node scripts/build-jsx.mjs && node scripts/build-web.mjs --online

FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3000 PUBLIC_DIR=/app/public
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server/src ./src
COPY server/db ./db
COPY --from=bundle /src/online/dist ./public
USER node
EXPOSE 3000
CMD ["node", "src/index.js"]
