-- PT A keeps ams_live and existing private storage paths.
create table public.ams_companies (
 id text primary key check(id='primary' or id ~ '^[a-f0-9-]{36}$'),
 name text not null check(length(trim(name)) between 1 and 80),
 payload jsonb, revision integer not null default 1,
 plan jsonb, patrol_summary jsonb, plan_rev integer not null default 0,
 check((id='primary' and payload is null) or (id<>'primary' and payload is not null and jsonb_typeof(payload->'rows')='array'))
);
create unique index ams_company_name on public.ams_companies(lower(trim(name)));
insert into public.ams_companies(id,name) values ('primary','PT A');
create table public.ams_feature_access(
 company text references public.ams_companies(id),email text references public.ams_access(email) on delete cascade,
 features text[] not null check(features <@ array['documents','tracker','una','audit','patrol']::text[]),
 primary key(company,email)
);
alter table public.ams_companies enable row level security;
alter table public.ams_feature_access enable row level security;
revoke all on public.ams_companies,public.ams_feature_access from public,anon,authenticated;
grant select,insert,update on public.ams_companies to authenticated;
grant select,insert,update,delete on public.ams_feature_access to authenticated;
create policy company_owner on public.ams_companies for all to authenticated using ((select ams_private.role_now())='owner') with check ((select ams_private.role_now())='owner');
create policy feature_owner on public.ams_feature_access for all to authenticated using ((select ams_private.role_now())='owner') with check ((select ams_private.role_now())='owner' and exists(select 1 from public.ams_access a where a.email=ams_feature_access.email and a.role='viewer'));
create function public.ams_viewer_features() returns table(data jsonb)
language sql stable security definer set search_path='' as $$
with permitted as (
 select c.id,c.name,f.features,c.plan,c.patrol_summary,case when c.id='primary' then (select payload from public.ams_live where owner_id=ams_private.owner_id()) else c.payload end payload
 from public.ams_access a join public.ams_feature_access f using(email) join public.ams_companies c on c.id=f.company
 where a.member_id=auth.uid() and a.role='viewer' and ams_private.role_now()='viewer' and cardinality(f.features)>0
)
select jsonb_build_object('id',p.id,'name',p.name,'features',p.features,'docs','[]'::jsonb,'links','[]'::jsonb)
|| case when 'documents'=any(p.features) then (
 with docs as (select r->>'id' id,r->'v' v from jsonb_array_elements(p.payload->'rows') r where r->>'kind'='document' and r#>>'{v,status}'='Aktif')
 select jsonb_build_object('docs',coalesce((select jsonb_agg(jsonb_build_object('id',id,'code',v->>'number','title',v->>'name','rev',v->>'revision')) from docs),'[]'),
 'links',coalesce((select jsonb_agg(jsonb_build_object('from',a.id,'to',b.id,'kind',l->>'kind','note','')) from jsonb_array_elements(p.payload#>'{mapping,links}') l join docs a on a.id=l->>'from' join docs b on b.id=l->>'to'),'[]'))
 ) else '{}'::jsonb end
|| case when 'tracker'=any(p.features) then jsonb_build_object('tracker',(select jsonb_agg(jsonb_build_array(r->>'code',r->>'revision',r->>'status',r->>'updated',r->>'target')) from jsonb_array_elements(p.payload->'changes') r)) else '{}'::jsonb end
|| case when 'audit'=any(p.features) then jsonb_build_object('audit',(select jsonb_agg(jsonb_build_array(r#>>'{v,name}',r#>>'{v,status}')) from jsonb_array_elements(p.payload->'rows') r where r->>'kind'='program')) else '{}'::jsonb end
|| case when 'una'=any(p.features) then jsonb_build_object('una',case when p.plan is null then null else jsonb_build_array(jsonb_build_array(p.plan#>>'{config,scheme}',p.plan#>>'{config,auditType}',p.plan#>>'{config,start}',p.plan#>>'{config,end}',p.plan#>>'{config,status}',(select string_agg(b->>'date',', ') from jsonb_array_elements(p.plan->'blackouts') b))) end) else '{}'::jsonb end
|| case when 'patrol'=any(p.features) then jsonb_build_object('patrol',p.patrol_summary) else '{}'::jsonb end
from permitted p order by p.name
$$;
revoke all on function public.ams_viewer_features() from public,anon;
grant execute on function public.ams_viewer_features() to authenticated;
