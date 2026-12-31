-- Isolated PostgreSQL CI fixture. NEVER run in the actual Supabase project.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
grant usage on schema auth to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
create schema pt365_internal;
grant usage on schema pt365_internal to anon,authenticated;
create function public.pt365_is_admin() returns boolean language sql stable as $$
 select coalesce(auth.uid()='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,false);
$$;
grant execute on function public.pt365_is_admin() to authenticated;
create table public.comercio_local_sugestoes(slug text,tipo text,estado text);
create table public.empresas(id uuid primary key default gen_random_uuid(),estado text,plano text);
grant select on public.empresas to authenticated;
insert into public.comercio_local_sugestoes values ('afiliado-qa-origem','afiliado_parceiro','ativo');
