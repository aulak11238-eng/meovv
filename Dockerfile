# docker build -t pixel-veg-garden .   (run in this folder)
FROM node:22-slim
WORKDIR /app
COPY server.mjs package.json ./
COPY index.html ./index.html
ENV PORT=8080 DB_FILE=/data/farm.db TRUST_PROXY=1 NODE_NO_WARNINGS=1
VOLUME /data
EXPOSE 8080
USER node
CMD ["node", "server.mjs"]
