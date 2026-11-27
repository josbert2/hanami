FROM node:24-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.mjs relay.mjs push.mjs blobs.mjs links.mjs artefactos.mjs migrate-blobs-r2.mjs ./
# The blobs volume takes this folder's owner when it is first created, so the API (user node) can write to it.
RUN mkdir -p /data/blobs && chown -R node:node /data
USER node
ENV LENS_SYNC_PORT=8090 LENS_SYNC_BLOBS=/data/blobs
EXPOSE 8090
CMD ["node", "server.mjs"]
