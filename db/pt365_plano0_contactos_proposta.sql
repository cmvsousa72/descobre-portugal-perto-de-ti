-- PROPOSTA para a base Supabase externa. Aplicar apenas após aprovação do proprietário,
-- backup e teste transacional. Não executar como migração Lovable automática.
-- Preserva identificadores, empresa, origem do afiliado, métricas e QR previamente emitidos.
-- As fichas públicas ficam sem contactos após 30 dias. Não se reinicia a oferta por repetição da adesão.
begin;
-- Metadados opcionais para novas empresas pagas, sem alterar códigos ou planos existentes.
alter table public.empresas add column if not exists freguesia text check(freguesia is null or char_length(freguesia)<=120);
alter table public.empresas add column if not exists categoria_comercial text check(categoria_comercial is null or categoria_comercial in ('atividades','gastronomia_comercio','alojamento','mobilidade','outros'));
create table if not exists public.pt365_qr_contactos (
 parceiro_id uuid primary key references public.pt365_qr_parceiros(id) on delete cascade,
 categoria_fixa text not null check(categoria_fixa in ('atividades','gastronomia_comercio','alojamento','mobilidade','outros')),
 freguesia text not null default '' check(char_length(freguesia)<=120),
 email text not null default '' check(char_length(email)<=254),
 telefone text not null default '' check(char_length(telefone)<=20),
 website text not null default '' check(char_length(website)<=500),
 contactos_autorizados boolean not null default false,
 contactos_expiram_em timestamptz not null,
 criado_em timestamptz not null default now()
);
alter table public.pt365_qr_contactos enable row level security;
revoke all on public.pt365_qr_contactos from public,anon,authenticated;
grant select on public.pt365_qr_contactos to authenticated;
drop policy if exists pt365_qr_contactos_admin on public.pt365_qr_contactos;
create policy pt365_qr_contactos_admin on public.pt365_qr_contactos for select to authenticated using((select public.pt365_is_admin()));
comment on table public.pt365_qr_contactos is 'Contactos comerciais submetidos com consentimento; leitura direta apenas por administrador. A projeção pública omite contactos após o prazo original.';
-- Atualiza a compatibilidade das versões antigas sem alterar os registos existentes.
create or replace function pt365_internal.criar_qr_parceiro(p_nome text,p_categoria text,p_area text,p_autorizado boolean,p_ref text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 caller_role text:=pg_catalog.current_setting('role',true);
 caller_uid uuid:=auth.uid();
 clean_nome text:=pg_catalog.regexp_replace(pg_catalog.btrim(p_nome),'[[:space:]]+',' ','g');
 clean_categoria text:=pg_catalog.regexp_replace(pg_catalog.btrim(p_categoria),'[[:space:]]+',' ','g');
 item public.pt365_qr_parceiros%rowtype;
 ref_validado text:='';
 ts timestamptz:=pg_catalog.clock_timestamp();
 day_start timestamptz;
begin
 if not coalesce((caller_role='anon' and caller_uid is null) or (caller_role='authenticated' and caller_uid is not null),false) then raise exception 'Autorização inválida' using errcode='42501'; end if;
 if p_autorizado is distinct from true or p_nome is null or p_categoria is null or p_area is null or char_length(p_nome)>60 or char_length(p_categoria)>60 or char_length(p_area)>100 or char_length(clean_nome)<2 or char_length(clean_categoria)<2 or p_nome ~ '[[:cntrl:]<>@]' or p_categoria ~ '[[:cntrl:]<>@]' or p_nome ~* 'https?://' or p_categoria ~* 'https?://' then raise exception 'Dados comerciais ou autorização inválidos' using errcode='22023'; end if;
 if p_ref is not null and char_length(p_ref)<=40 and lower(p_ref) ~ '^[a-z0-9-]+$' and exists(
   select 1 from public.comercio_local_sugestoes where slug='afiliado-'||lower(p_ref) and tipo='afiliado_parceiro' and estado='ativo'
 ) then ref_validado:=lower(p_ref); end if;
 if not pg_catalog.pg_try_advisory_xact_lock(36520261230) then raise exception 'Tenta novamente em instantes' using errcode='55P03'; end if;
 select * into item from public.pt365_qr_parceiros where lower(nome)=lower(clean_nome) and area=p_area;
 if found then
   if item.oculto then raise exception 'Ficha indisponível. Contacta Portugal365.' using errcode='42501'; end if;
   return pg_catalog.jsonb_build_object('id',item.id,'expira_em',item.expira_em,'existente',true,'afiliado_ref',item.afiliado_ref);
 end if;
 day_start:=((ts at time zone 'Europe/Lisbon')::date::timestamp at time zone 'Europe/Lisbon');
 if (select count(*) from public.pt365_qr_parceiros where ativado_em>=day_start)>=150 or
    (select count(*) from public.pt365_qr_parceiros where ativado_em>=ts-interval '1 minute')>=15 then
    raise exception 'Limite de novas fichas atingido. O QR continua gratuito.' using errcode='54000';
 end if;
 insert into public.pt365_qr_parceiros(nome,categoria,area,afiliado_ref,criado_em,ativado_em,expira_em)
 values(clean_nome,clean_categoria,p_area,ref_validado,ts,ts,ts+interval '30 days') returning * into item;
 return pg_catalog.jsonb_build_object('id',item.id,'expira_em',item.expira_em,'existente',false,'afiliado_ref',item.afiliado_ref);
end $$;

-- Reutiliza a validação de concelho, referência, limitação de pedidos e deduplicação da versão original.
create or replace function pt365_internal.criar_plano0(p_nome text,p_categoria text,p_area text,p_freguesia text,p_autorizado boolean,p_ref text,p_email text,p_telefone text,p_website text,p_contactos_autorizados boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 reg jsonb;
 id_parceiro uuid;
 categoria_label text;
 nome_limpo text:=pg_catalog.regexp_replace(pg_catalog.btrim(p_nome),'[[:space:]]+',' ','g');
 freg text:=pg_catalog.btrim(coalesce(p_freguesia,''));
 em text:=pg_catalog.btrim(coalesce(p_email,''));
 tel text:=pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_telefone,'')),'[ .()-]','','g');
 web text:=pg_catalog.btrim(coalesce(p_website,''));
 contactos boolean;
begin
 -- A função original confirma role/auth.uid, consentimento e concelho real.
 if p_categoria is null or p_categoria not in ('atividades','gastronomia_comercio','alojamento','mobilidade','outros') then
   raise exception 'Categoria inválida' using errcode='22023';
 end if;
 if nome_limpo is null or nome_limpo ~ '[0-9]([ .()+-]*[0-9]){8,}' or
    char_length(freg)>120 or freg ~ '[[:cntrl:]<>@]' or freg ~* 'https?://' or freg ~ '[0-9]([ .()+-]*[0-9]){8,}' then
   raise exception 'Dados da ficha inválidos' using errcode='22023';
 end if;
 contactos:=em<>'' or tel<>'' or web<>'';
 if contactos and p_contactos_autorizados is distinct from true then
   raise exception 'Confirma a autorização dos contactos' using errcode='22023';
 end if;
 if (em<>'' and (char_length(em)>254 or em !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$'))
 or (tel<>'' and (char_length(tel)>16 or tel !~ '^[+]?[0-9]{9,15}$'))
 or (web<>'' and (char_length(web)>500 or web !~* '^https?://[A-Za-z0-9.-]+[.][A-Za-z]{2,}([:/?#][^[:space:]<>@]*)?$')) then
   raise exception 'Contactos comerciais inválidos' using errcode='22023';
 end if;
 categoria_label:=case p_categoria when 'atividades' then 'Atividades Turísticas' when 'gastronomia_comercio' then 'Gastronomia & Comércio Local' when 'alojamento' then 'Alojamento' when 'mobilidade' then 'Mobilidade (Táxis e Transfers)' else 'Outros' end;
 reg:=pt365_internal.criar_qr_parceiro(p_nome,categoria_label,p_area,p_autorizado,p_ref);
 id_parceiro:=(reg->>'id')::uuid;
 -- Um terceiro não pode alterar contactos, freguesia, identidade ou prazo de uma ficha já existente.
 if not (reg->>'existente')::boolean then
   insert into public.pt365_qr_contactos(parceiro_id,categoria_fixa,freguesia,email,telefone,website,contactos_autorizados,contactos_expiram_em)
   values(id_parceiro,p_categoria,freg,em,tel,web,contactos and p_contactos_autorizados,(reg->>'expira_em')::timestamptz);
 end if;
 return reg || pg_catalog.jsonb_build_object('versao',2,'contactos_registados',
   exists(select 1 from public.pt365_qr_contactos c where c.parceiro_id=id_parceiro and c.contactos_autorizados and c.contactos_expiram_em>pg_catalog.now()));
end $$;
revoke all on function pt365_internal.criar_plano0(text,text,text,text,boolean,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function pt365_internal.criar_plano0(text,text,text,text,boolean,text,text,text,text,boolean) to anon,authenticated;
create or replace function public.pt365_criar_plano0(p_nome text,p_categoria text,p_area text,p_freguesia text,p_autorizado boolean,p_ref text,p_email text,p_telefone text,p_website text,p_contactos_autorizados boolean)
returns jsonb language sql security invoker set search_path='' as $$
 select pt365_internal.criar_plano0(p_nome,p_categoria,p_area,p_freguesia,p_autorizado,p_ref,p_email,p_telefone,p_website,p_contactos_autorizados);
$$;
revoke all on function public.pt365_criar_plano0(text,text,text,text,boolean,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.pt365_criar_plano0(text,text,text,text,boolean,text,text,text,text,boolean) to anon,authenticated;

-- Normalização de rótulos antigos apenas para o filtro: não reclassifica a base original.
create or replace function pt365_internal.plano0_categoria(valor text)
returns text language sql immutable security invoker set search_path='' as $$
 select case
 when t ~ '(^|[^a-z])(taxis?|transfers?|mobilidade|chauffeur|transportes?|motorista|rent a car)([^a-z]|$)' then 'mobilidade'
 when t ~ '(^|[^a-z])(alojamento|accommodation|hoteis|hotel|hostel|pousada|guesthouse|guest house|turismo rural|resort|campismo)([^a-z]|$)' then 'alojamento'
 when t ~ '(^|[^a-z])(atividades|actividades|tours?|operador turistico|passeios?|excursao|excursoes|barcos?|experiencias?|guias?|kayak|caiaque)([^a-z]|$)' then 'atividades'
 when t ~ '(^|[^a-z])(gastronomia|gastronomy|restaurantes?|restauracao|cafes?|pastelarias?|comercio|lojas?|markets?|mercados?|artesanato|mercearia|snack|taverna|vinhos?|food|retail|padarias?)([^a-z]|$)' then 'gastronomia_comercio'
 else 'outros' end
 from (select pg_catalog.translate(pg_catalog.lower(coalesce(valor,'')), 'áàãâäéèêëíìîïóòõôöúùûüç_-','aaaaaeeeeiiiiooooouuuuc  ') as t) normalized;
$$;
revoke all on function pt365_internal.plano0_categoria(text) from public,anon,authenticated;

-- Única projeção pública de contactos. O prazo é calculado no servidor em cada leitura.
-- Evita expor contactos antigos que tenham sido inseridos indevidamente no nome da ficha.
create or replace function pt365_internal.listar_plano0(p_distrito text,p_area text,p_freguesia text,p_categoria text,p_query text,p_offset integer,p_limit integer)
returns jsonb language sql stable security definer set search_path='' as $$
 with fichas as (
   select p.id,
      coalesce(nullif(pg_catalog.btrim(pg_catalog.regexp_replace(p.nome,'[0-9]([ .()+-]*[0-9]){8,}','','g')),''),'Estabelecimento local') as nome,
      coalesce(nullif(pg_catalog.btrim(pg_catalog.regexp_replace(p.categoria,'[0-9]([ .()+-]*[0-9]){8,}','','g')),''),'Outros') as categoria,
      p.area, p.afiliado_ref,p.criado_em,p.ativado_em,p.expira_em,p.oculto,p.imagem_url,
      coalesce(c.categoria_fixa,pt365_internal.plano0_categoria(p.categoria)) as categoria_fixa,
      coalesce(c.freguesia,'') as freguesia,
      case when c.contactos_autorizados and c.contactos_expiram_em>pg_catalog.now() and p.expira_em>pg_catalog.now() then c.email else '' end as email,
      case when c.contactos_autorizados and c.contactos_expiram_em>pg_catalog.now() and p.expira_em>pg_catalog.now() then c.telefone else '' end as telefone,
      case when c.contactos_autorizados and c.contactos_expiram_em>pg_catalog.now() and p.expira_em>pg_catalog.now() then c.website else '' end as website
   from public.pt365_qr_parceiros p left join public.pt365_qr_contactos c on c.parceiro_id=p.id
   where not p.oculto and not exists(select 1 from public.pt365_qr_conversoes v where v.parceiro_id=p.id)
     and ((pg_catalog.current_setting('role',true)='anon' and auth.uid() is null) or (pg_catalog.current_setting('role',true)='authenticated' and auth.uid() is not null))
     and (coalesce(p_distrito,'')='' or pg_catalog.split_part(p.area,'|',1)=p_distrito)
     and (coalesce(p_area,'')='' or p.area=p_area)
 ), pagina as (
   select f.* from fichas f
   where (coalesce(p_freguesia,'')='' or pg_catalog.lower(f.freguesia)=pg_catalog.lower(p_freguesia))
     and (coalesce(p_categoria,'')='' or f.categoria_fixa=p_categoria)
     and (coalesce(p_query,'')='' or pg_catalog.strpos(pg_catalog.translate(pg_catalog.lower(pg_catalog.concat_ws(' ',f.nome,f.categoria,f.area,f.freguesia)), 'áàãâäéèêëíìîïóòõôöúùûüç','aaaaaeeeeiiiiooooouuuuc'), pg_catalog.translate(pg_catalog.lower(pg_catalog.left(p_query,120)), 'áàãâäéèêëíìîïóòõôöúùûüç','aaaaaeeeeiiiiooooouuuuc'))>0)
   order by f.ativado_em desc,f.id
   offset greatest(0,least(coalesce(p_offset,0),100000))
   limit greatest(1,least(coalesce(p_limit,13),25))
 )
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(pagina) order by pagina.ativado_em desc,pagina.id),'[]'::jsonb) from pagina;
$$;
revoke all on function pt365_internal.listar_plano0(text,text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function pt365_internal.listar_plano0(text,text,text,text,text,integer,integer) to anon,authenticated;
create or replace function public.pt365_listar_plano0(p_distrito text,p_area text,p_freguesia text,p_categoria text,p_query text,p_offset integer,p_limit integer)
returns jsonb language sql stable security invoker set search_path='' as $$
 select pt365_internal.listar_plano0(p_distrito,p_area,p_freguesia,p_categoria,p_query,p_offset,p_limit);
$$;
revoke all on function public.pt365_listar_plano0(text,text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.pt365_listar_plano0(text,text,text,text,text,integer,integer) to anon,authenticated;
commit;
