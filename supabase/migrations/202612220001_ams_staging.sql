create table public.ams_workspaces (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 160),
 snapshot uuid not null,
 revision bigint not null default 1 check(revision > 0),
 primary key(owner_id,name)
);
alter table public.ams_workspaces enable row level security;
revoke all on public.ams_workspaces from public,anon,authenticated;
grant select,insert(name,snapshot),update(snapshot,revision) on public.ams_workspaces to authenticated;
create policy ams_owner on public.ams_workspaces for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
insert into storage.buckets(id,name,public) values ('ams-staging','ams-staging',false);
create policy ams_private_read on storage.objects for select to authenticated
 using(bucket_id='ams-staging' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy ams_private_write on storage.objects for insert to authenticated
 with check(bucket_id='ams-staging' and (storage.foldername(name))[1]=(select auth.uid())::text);
