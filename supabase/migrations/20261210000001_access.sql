-- Access rules (Supabase-specific: anon/authenticated roles, Storage, auth.uid()).

alter table public.workspaces enable row level security;
alter table public.members enable row level security;
alter table public.records enable row level security;
alter table public.events enable row level security;
alter table public.invites enable row level security;
revoke all on public.workspaces, public.members, public.records, public.events, public.invites from anon, authenticated;

-- Server role. Set its password out of band (never commit it):
--   alter role relayops_app password '...';
-- DATABASE_URL = postgresql://relayops_app.<project-ref>:<password>@<pooler-host>:6543/postgres
create role relayops_app login;
grant usage on schema public to relayops_app;
grant select, insert, update, delete on public.workspaces, public.members, public.records, public.events, public.invites to relayops_app;
create policy app_all on public.workspaces for all to relayops_app using (true) with check (true);
create policy app_all on public.members for all to relayops_app using (true) with check (true);
create policy app_all on public.records for all to relayops_app using (true) with check (true);
create policy app_all on public.events for all to relayops_app using (true) with check (true);
create policy app_all on public.invites for all to relayops_app using (true) with check (true);

-- Attachments: private bucket, objects stored under <workspace>/<uuid>/<name>.
-- Uploads and downloads run with the signed-in user's session, so Storage
-- checks workspace membership itself (viewers can read but not write).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf','text/plain']);

create function public.is_workspace_member(ws text, writer boolean)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.members m
    where m.workspace = ws
      and m.user_id = (select auth.uid())::text
      and (not writer or m.role <> 'viewer')
  );
$$;
revoke execute on function public.is_workspace_member(text, boolean) from public, anon;
grant execute on function public.is_workspace_member(text, boolean) to authenticated;

create policy files_read on storage.objects for select to authenticated
  using (bucket_id = 'files' and public.is_workspace_member((storage.foldername(name))[1], false));
create policy files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and public.is_workspace_member((storage.foldername(name))[1], true));
create policy files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and public.is_workspace_member((storage.foldername(name))[1], true));
