# Build from the repository root.
FROM node:22-slim

# Render mounts persistent disks at runtime. The entrypoint fixes ownership
# of the mounted data directory before dropping privileges to the node user.
RUN apt-get update \
    && apt-get install -y --no-install-recommends gosu \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --chown=node:node server.mjs package.json ./
COPY --chown=node:node index.html ./index.html
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 0755 /usr/local/bin/docker-entrypoint.sh

ENV PORT=8080 \
    DB_FILE=/data/farm.db \
    TRUST_PROXY=1 \
    NODE_NO_WARNINGS=1

# This declares a container mount point; Render still needs its own
# Persistent Disk attached at /data to preserve the SQLite database.
VOLUME /data
EXPOSE 8080

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.mjs"]
