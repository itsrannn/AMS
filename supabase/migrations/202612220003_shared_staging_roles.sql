create schema if not exists ams_private;
revoke all on schema ams_private from public,anon;
grant usage on schema ams_private to authenticated;
create table public.ams_access(
 email text primary key check(email=lower(trim(email)) and email like '%@%'),
 role text not null check(role in ('owner','admin','viewer')),
 member_id uuid unique references auth.users(id) on delete set null
);
create unique index ams_one_owner on public.ams_access(role) where role='owner';
alter table public.ams_access enable row level security;
revoke all on public.ams_access from public,anon,authenticated;
grant select,insert(email,role),delete on public.ams_access to authenticated;
create function ams_private.role_now() returns text language sql stable security definer set search_path='' as $$
 select a.role from public.ams_access a join auth.users u on a.member_id=u.id
 where u.id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=a.email
$$;
create function ams_private.owner_id() returns uuid language sql stable security definer set search_path='' as $$
 select member_id from public.ams_access where role='owner' and ams_private.role_now() is not null
$$;
create function ams_private.bind_member() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_schema='auth' then
  if new.email_confirmed_at is not null then
   update public.ams_access set member_id=new.id where member_id is null and email=lower(new.email);
  end if;
 else
  select id into new.member_id from auth.users where lower(email)=new.email and email_confirmed_at is not null;
 end if;
 return new;
end $$;
create trigger ams_bind_email before insert on public.ams_access for each row execute function ams_private.bind_member();
create trigger ams_bind_confirmed after insert or update of email_confirmed_at,email on auth.users for each row execute function ams_private.bind_member();
create policy ams_own_access on public.ams_access for select to authenticated using
 ((select ams_private.role_now())='owner' or (member_id=(select auth.uid()) and (select ams_private.role_now()) is not null));
create policy ams_assign on public.ams_access for insert to authenticated with check ((select ams_private.role_now())='owner' and role in ('viewer','admin'));
create policy ams_revoke on public.ams_access for delete to authenticated using ((select ams_private.role_now())='owner' and role<>'owner');
drop policy ams_live_owner on public.ams_live;
create policy ams_live_team on public.ams_live for all to authenticated using
 (owner_id=(select ams_private.owner_id()) and (select ams_private.role_now()) in ('admin','owner'))
 with check (owner_id=(select ams_private.owner_id()) and (select ams_private.role_now()) in ('admin','owner'));
create policy ams_backup_owner_only on public.ams_workspaces as restrictive for all to authenticated using ((select ams_private.role_now())='owner') with check ((select ams_private.role_now())='owner');
create policy ams_storage_owner_only on storage.objects as restrictive for all to authenticated using (bucket_id<>'ams-staging' or (select ams_private.role_now())='owner') with check (bucket_id<>'ams-staging' or (select ams_private.role_now())='owner');
create table public.ams_shared_docs(doc_id text primary key);
alter table public.ams_shared_docs enable row level security;
revoke all on public.ams_shared_docs from public,anon,authenticated;
grant select,insert,delete on public.ams_shared_docs to authenticated;
create policy ams_publish on public.ams_shared_docs for all to authenticated using ((select ams_private.role_now())='owner') with check ((select ams_private.role_now())='owner');
create function ams_private.viewer_data() returns jsonb language sql stable security definer set search_path='' as $$
 with live as (select payload from public.ams_live where owner_id=ams_private.owner_id() and ams_private.role_now()='viewer'),
 docs as (select r->>'id' id,r->'v' v from live, jsonb_array_elements(payload->'rows') r join public.ams_shared_docs s on s.doc_id=r->>'id'
 where r->>'kind'='document' and r#>>'{v,status}'='Aktif'),
 links as (select l from live,jsonb_array_elements(payload#>'{mapping,links}') l join docs a on a.id=l->>'from' join docs b on b.id=l->>'to'
 where l->>'kind' in ('Induk dari','Proses terkait','Menggunakan form','Mengacu pada','Menggunakan spesifikasi'))
 select jsonb_build_object('docs',coalesce((select jsonb_agg(jsonb_build_object('id',id,'code',v->>'number','title',v->>'name','rev',v->>'revision')) from docs),'[]'),
 'links',coalesce((select jsonb_agg(jsonb_build_object('from',l->>'from','to',l->>'to','kind',l->>'kind','note','')) from links),'[]'))
$$;
revoke all on all functions in schema ams_private from public,anon,authenticated;
grant execute on function ams_private.role_now(),ams_private.owner_id(),ams_private.viewer_data() to authenticated;
create view public.ams_viewer with(security_invoker=true) as select ams_private.viewer_data() as data where ams_private.role_now()='viewer';
revoke all on public.ams_viewer from public,anon;
grant select on public.ams_viewer to authenticated;