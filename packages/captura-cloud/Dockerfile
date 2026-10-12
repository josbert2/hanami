FROM node:24-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.mjs share-page.mjs ./
# The files volume takes this folder's owner when it is first created, so the API (user node) can write to it.
RUN mkdir -p /data/files && chown -R node:node /data
USER node
ENV CAPTURA_PORT=8090 CAPTURA_FILES=/data/files
EXPOSE 8090
CMD ["node", "server.mjs"]
