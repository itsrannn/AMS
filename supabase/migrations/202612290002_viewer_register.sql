create or replace function public.ams_viewer_features() returns table(data jsonb)
language sql stable security definer set search_path='' as $$
with permitted as (
 select c.id,c.name,f.features,c.plan,c.patrol_summary,case when c.id='primary' then (select payload from public.ams_live where owner_id=ams_private.owner_id()) else c.payload end payload
 from public.ams_access a join public.ams_feature_access f using(email) join public.ams_companies c on c.id=f.company
 where a.member_id=auth.uid() and a.role='viewer' and ams_private.role_now()='viewer' and cardinality(f.features)>0
)
select jsonb_build_object('id',p.id,'name',p.name,'features',p.features,'docs','[]'::jsonb,'links','[]'::jsonb)
|| case when 'documents'=any(p.features) then (
 with depts as (select r->>'id' id,coalesce(nullif(r#>>'{v,abbr}',''),r#>>'{v,name}') dept from jsonb_array_elements(p.payload->'rows') r where r->>'kind'='department'), docs as (select r->>'id' id,r->'v' v from jsonb_array_elements(p.payload->'rows') r where r->>'kind'='document' and r#>>'{v,status}'='Aktif')
 select jsonb_build_object('docs',coalesce((select jsonb_agg(jsonb_build_object('id',docs.id,'code',v->>'number','title',v->>'name','rev',v->>'revision','dept',coalesce(depts.dept,v->>'registryDept',''))) from docs left join depts on depts.id=v->>'department'),'[]'),
 'checked',coalesce((select jsonb_agg(id) from docs where (p.payload#>'{mapping,checked}') ? id),'[]'), 'links',coalesce((select jsonb_agg(jsonb_build_object('from',a.id,'to',b.id,'kind',l->>'kind','note','')) from jsonb_array_elements(p.payload#>'{mapping,links}') l join docs a on a.id=l->>'from' join docs b on b.id=l->>'to'),'[]'))
 ) else '{}'::jsonb end
|| case when 'tracker'=any(p.features) then jsonb_build_object('tracker',(select jsonb_agg(jsonb_build_array(r->>'code',r->>'revision',r->>'status',r->>'updated',r->>'target')) from jsonb_array_elements(p.payload->'changes') r)) else '{}'::jsonb end
|| case when 'audit'=any(p.features) then jsonb_build_object('audit',(select jsonb_agg(jsonb_build_array(r#>>'{v,name}',r#>>'{v,status}')) from jsonb_array_elements(p.payload->'rows') r where r->>'kind'='program')) else '{}'::jsonb end
|| case when 'una'=any(p.features) then jsonb_build_object('una',case when p.plan is null then null else jsonb_build_array(jsonb_build_array(p.plan#>>'{config,scheme}',p.plan#>>'{config,auditType}',p.plan#>>'{config,start}',p.plan#>>'{config,end}',p.plan#>>'{config,status}',(select string_agg(b->>'date',', ') from jsonb_array_elements(p.plan->'blackouts') b))) end) else '{}'::jsonb end
|| case when 'patrol'=any(p.features) then jsonb_build_object('patrol',p.patrol_summary) else '{}'::jsonb end
from permitted p order by p.name
$$;
revoke all on function public.ams_viewer_features() from public,anon;
grant execute on function public.ams_viewer_features() to authenticated;
