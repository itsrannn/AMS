create table public.ams_live (
 owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 payload jsonb not null check(payload->>'version'='1' and jsonb_typeof(payload->'rows')='array')
);
alter table public.ams_live enable row level security;
revoke all on public.ams_live from public,anon,authenticated;
grant select,insert(payload),update(payload,revision) on public.ams_live to authenticated;
create policy ams_live_owner on public.ams_live for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create function public.ams_check_live() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and new.revision<>old.revision+1 then raise exception 'Stale version'; end if;
 if new.payload->>'version' is distinct from '1' or jsonb_typeof(new.payload->'rows') is distinct from 'array' then raise exception 'Invalid workspace'; end if;
 if exists (select 1 from jsonb_array_elements(new.payload->'rows') r where r->>'kind'='document'
 group by upper(regexp_replace(coalesce(r#>>'{v,number}',''),'[[:space:]]','','g'))
 having count(*)>1 or min(regexp_replace(coalesce(r#>>'{v,number}',''),'[[:space:]]','','g'))='') then raise exception 'Duplicate or missing document number'; end if;
 return new;
end $$;
revoke execute on function public.ams_check_live() from public,anon,authenticated;
create trigger ams_live_validate before insert or update on public.ams_live for each row execute function public.ams_check_live();