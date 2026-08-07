-- A line or two about what a project is for. Also the second field the
-- project list searches, next to the name.
alter table projects
    add column if not exists description text not null default ''
        check (length(description) <= 2000);
