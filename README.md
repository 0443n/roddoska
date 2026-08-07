# roddoska

Inspired by [@milanjrodd](https://github.com/milanjrodd), whose handle gave this
half its name: rodd + doska (доска, "board").

A minimal self-hosted kanban board. Projects, cards, four fixed columns, one
label per card. One password, one container.

Rust (axum 0.8, sqlx 0.9) on PostgreSQL 18, with a Svelte 5 frontend built by
Bun: 29 KB of gzipped JS including its Lucide icons, mobile-first,
light/dark/system themes. It installs to a home screen and runs as a fixed app
shell, no page scroll and no pinch zoom.

![A board with cards spread across the four columns, light theme](docs/board-light.png)

<p align="center">
  <img src="docs/board-dark.png" width="74%" alt="The same board in the dark theme" />
  <img src="docs/mobile-dark.png" width="17%" alt="On a phone, one column at a time behind a tab bar" />
</p>

## Install

```sh
docker run -d --name roddoska \
  -p 8080:8080 \
  -e RODD_PASSWORD='choose-a-real-password' \
  -v roddoska-data:/var/lib/postgresql \
  ghcr.io/milanjrodd/roddoska:latest
```

Open <http://localhost:8080> and enter the password. That is the whole install.

Until the image is published, build it yourself for an identical result:

```sh
git clone https://github.com/milanjrodd/roddoska && cd roddoska
docker build -t ghcr.io/milanjrodd/roddoska:latest .
```

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `RODD_PASSWORD` | *required* | The shared password. The container refuses to start without it. |
| `DATABASE_URL` | bundled socket | Point at your own Postgres to skip the built-in one. |
| `RODD_BIND` | `0.0.0.0:8080` | Listen address. |
| `RODD_SESSION_DAYS` | `30` | How long a login lasts. |
| `RODD_SECURE_COOKIE` | `false` | Set to `1` behind TLS, so the cookie never travels in clear. |

Set `DATABASE_URL` and the bundled server never starts. `docker-compose.yml`
wires up that two-container arrangement if you prefer it.

Otherwise all state lives in the `roddoska-data` volume, under a Postgres with
no TCP listener at all, only a unix socket. Back it up with:

```sh
docker exec roddoska pg_dump -U postgres roddoska > roddoska.sql
```

## How it works

One password, hashed and compared in constant time. A session is a stateless
`<expiry>.<hmac>` cookie, so there is no session table. The signing key comes
from a per-install secret plus the password, so changing `RODD_PASSWORD` logs
everyone out.

Cards carry a sparse float position, so a drag rewrites one row. When two
neighbours get too close to halve again, the server renumbers that column and
the client resyncs.

Dragging runs on pointer events rather than HTML5 drag-and-drop, which never
fires on touch. A 220 ms hold starts a touch drag so ordinary scrolling still
works, and pulling a card to the screen edge pages between columns. Every drag
has an equivalent in the card dialog.

Each column scrolls inside itself while the header, the project name and the
tabs stay put. During a drag the column under the pointer gets first refusal on
that scroll, so a tall column reaches its own end before anything else moves.

The label filter is a view, not a query: it hides cards client-side, and a drop
made while it is on is widened from the visible slot back to an index over the
whole column before it reaches the server.

## Development

Needs Bun, a Rust toolchain and a Postgres you can write to.

```sh
createdb roddoska

cd backend
DATABASE_URL=postgres://postgres@localhost/roddoska RODD_PASSWORD=dev cargo run

cd ../frontend
bun install
bun run dev          # http://localhost:5173, proxies /api to :8080
```

Also `bun run build`, `bun run check`, `cargo check`. The `typescript: ~6` line
in `package.json` is misleading: svelte-check cannot drive TS 7 alone yet, so
TS 6 sits there as a language-service shim while `@typescript/native` and
`--tsgo` do the checking on TS 7. Vite strips types without checking them.

## API

Everything sits under `/api` and needs the session cookie, except the auth
routes.

```
POST   /api/auth/login          {password}
POST   /api/auth/logout
GET    /api/auth/me

GET    /api/projects            list with per-column counts
POST   /api/projects            {name, description?}
GET    /api/projects/:id        project + all its tasks
PATCH  /api/projects/:id        {name?, description?}
DELETE /api/projects/:id        cascades to its tasks

POST   /api/projects/:id/tasks  {title, description?, label?, status?}
PATCH  /api/tasks/:id           {title?, description?, label?}
POST   /api/tasks/:id/move      {status, index}
DELETE /api/tasks/:id
```

`status` is `backlog | todo | doing | done`, `label` is `bug | feature | chore`
or `null`. CHECK constraints enforce both.

## License

MIT
