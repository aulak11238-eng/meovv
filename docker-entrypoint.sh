#!/bin/sh
set -eu

DB_PATH="${DB_FILE:-/data/farm.db}"
DB_DIR="$(dirname "$DB_PATH")"

# A Render disk is mounted after the image is built, so build-time chown is
# not enough. Fix the live mount and any existing SQLite/WAL files at startup.
mkdir -p "$DB_DIR"
chown node:node "$DB_DIR"
for suffix in '' '-wal' '-shm' '-journal'; do
  file="${DB_PATH}${suffix}"
  if [ -e "$file" ]; then
    chown node:node "$file"
  fi
done

# Keep the application itself non-root.
exec gosu node "$@"
