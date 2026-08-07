# Deliberately free of BuildKit-only features, so it builds on any Docker.

# ---------------------------------------------------------------- frontend
FROM oven/bun:canary AS web
WORKDIR /web

COPY frontend/package.json frontend/bun.lock ./
RUN bun install --frozen-lockfile

COPY frontend/ ./
RUN bun run build

# ----------------------------------------------------------------- backend
FROM rust:1.97-trixie AS server
WORKDIR /src

# Compile the dependency tree against a stub first: this layer is reused for
# every later build that does not touch Cargo.toml.
COPY backend/Cargo.toml backend/Cargo.lock ./
RUN mkdir src \
    && echo 'fn main() {}' > src/main.rs \
    && cargo build --release \
    && rm -rf src

COPY backend/ ./
RUN touch src/main.rs \
    && cargo build --release \
    && cp target/release/roddoska /roddoska

# ----------------------------------------------------------------- runtime
# Postgres ships inside the image so `docker run` needs nothing else. Point
# DATABASE_URL at your own server and the bundled one is never started.
FROM postgres:18-trixie

# Attaches the published package to the repo on GHCR, which is also what makes
# the repo's readme show up on the package page.
LABEL org.opencontainers.image.source=https://github.com/milanjrodd/roddoska \
      org.opencontainers.image.licenses=MIT

ENV PGDATA=/var/lib/postgresql/data \
    RODD_STATIC_DIR=/app/static \
    RODD_BIND=0.0.0.0:8080

COPY --from=server /roddoska /usr/local/bin/roddoska
COPY --from=web /web/dist /app/static
COPY docker/entrypoint.sh /usr/local/bin/roddoska-entrypoint

RUN chmod +x /usr/local/bin/roddoska-entrypoint /usr/local/bin/roddoska

# The whole directory, matching the Postgres 18 convention and the volume the
# base image already declares. PGDATA lives in a subdirectory of it.
VOLUME /var/lib/postgresql
EXPOSE 8080

# Probes the app itself, so it stays meaningful when DATABASE_URL is external
# and the bundled Postgres never starts.
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
    CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8080' || exit 1

ENTRYPOINT ["/usr/local/bin/roddoska-entrypoint"]
