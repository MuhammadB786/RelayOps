-- RelayOps schema for Supabase (Postgres). Applied to project "RelayOps".
-- The app's server routes connect as `relayops_app` through the Supavisor
-- pooler (DATABASE_URL). The tables are closed to the public Data API.

create table public.workspaces (
  id text primary key,
  name text not null,
  created text not null
);
create table public.members (
  id text primary key,
  workspace text not null references public.workspaces(id),
  user_id text not null,
  email text not null,
  name text not null,
  role text not null
);
create unique index membership_unique on public.members (workspace, user_id);
create table public.records (
  id text primary key,
  workspace text not null references public.workspaces(id),
  kind text not null,
  data text not null,
  version integer not null default 1,
  created text not null,
  updated text not null
);
create index workspace_kind on public.records (workspace, kind);
create unique index one_active_source on public.records (workspace, ((data::jsonb ->> 'sourceId')))
  where kind = 'order' and (data::jsonb ->> 'sourceId') <> '' and (data::jsonb ->> 'status') <> 'Done';
create table public.events (
  id text primary key,
  workspace text not null references public.workspaces(id),
  actor text not null,
  action text not null,
  target text not null,
  detail text not null,
  created text not null
);
create index workspace_events on public.events (workspace, created);
create table public.invites (
  id text primary key,
  workspace text not null references public.workspaces(id),
  email text not null,
  role text not null,
  expires text not null
);
