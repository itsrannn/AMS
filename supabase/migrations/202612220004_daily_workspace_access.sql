create or replace function ams_private.role_now()
returns text language sql stable security definer set search_path='' as $$
 select a.role from public.ams_access a
 join auth.users u on a.member_id=u.id
 join auth.sessions s on s.user_id=u.id
 where u.id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=a.email
 and s.id::text=auth.jwt()->>'session_id'
 and (s.created_at at time zone 'Asia/Jakarta')::date=(statement_timestamp() at time zone 'Asia/Jakarta')::date
 and (s.not_after is null or s.not_after>statement_timestamp())
$$;
