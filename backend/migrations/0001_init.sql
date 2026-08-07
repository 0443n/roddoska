-- Internal key/value store: session signing secret, schema-independent settings.
create table if not exists app_meta (
    key   text primary key,
    value text not null
);

create table if not exists projects (
    id         uuid primary key default gen_random_uuid(),
    name       text not null check (length(btrim(name)) between 1 and 120),
    position   double precision not null,
    created_at timestamptz not null default now()
);

create table if not exists tasks (
    id          uuid primary key default gen_random_uuid(),
    project_id  uuid not null references projects (id) on delete cascade,
    title       text not null check (length(btrim(title)) between 1 and 200),
    description text not null default '',
    label       text check (label in ('bug', 'feature', 'chore')),
    status      text not null default 'backlog'
                check (status in ('backlog', 'todo', 'doing', 'done')),
    position    double precision not null,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

-- Every board read is (project, status) ordered by position.
create index if not exists tasks_board_idx on tasks (project_id, status, position);
