#!/usr/bin/env bash
# Starts the bundled Postgres, then the app, and shuts both down on a signal.
# Setting DATABASE_URL skips Postgres entirely and just runs the app.
set -euo pipefail

PGDATA="${PGDATA:-/var/lib/postgresql/data}"
SOCKET_DIR=/var/run/postgresql
# PGUSER is a belt-and-braces default for any client that has to guess.
export PGDATA PGUSER="${PGUSER:-postgres}"

if [ -z "${RODD_PASSWORD:-}" ]; then
    echo "roddoska: RODD_PASSWORD is required (docker run -e RODD_PASSWORD=...)" >&2
    exit 1
fi

# Drop from root to postgres once the writable paths are in place.
if [ "$(id -u)" = '0' ]; then
    mkdir -p "$PGDATA" "$SOCKET_DIR"
    chown postgres:postgres "$SOCKET_DIR" "$(dirname "$PGDATA")"
    chown -R postgres:postgres "$PGDATA"
    chmod 0700 "$PGDATA"
    exec gosu postgres "$0" "$@"
fi

if [ -n "${DATABASE_URL:-}" ]; then
    echo "roddoska: using external database"
    exec roddoska
fi

if [ ! -s "$PGDATA/PG_VERSION" ]; then
    echo "roddoska: initialising database in $PGDATA"
    initdb --username=postgres --auth=trust --encoding=UTF8 >/dev/null
fi

# No TCP listener: the app and Postgres only ever talk over the unix socket,
# so the database is unreachable from outside the container by construction.
pg_ctl -D "$PGDATA" -w -o "-c listen_addresses='' -c unix_socket_directories=$SOCKET_DIR" start

if ! psql -tAc "select 1 from pg_database where datname = 'roddoska'" | grep -q 1; then
    createdb roddoska
fi

roddoska &
app=$!

stop() {
    kill -TERM "$app" 2>/dev/null || true
    wait "$app" 2>/dev/null || true
    pg_ctl -D "$PGDATA" -m fast -w stop || true
    exit 0
}
trap stop TERM INT

# `|| status=$?` so a crashing app does not trip `set -e` and skip the
# clean database shutdown below.
status=0
wait "$app" || status=$?
pg_ctl -D "$PGDATA" -m fast -w stop || true
exit "$status"
