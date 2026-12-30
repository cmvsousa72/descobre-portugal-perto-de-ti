-- Pré-adesões de parceiros QR: apenas informação comercial que o visitante autoriza publicar.
-- Conserva empresas, pagamentos, inventário, afiliados e os indicadores anteriores.
-- As fichas são não verificadas, expiram ao fim de 30 dias e podem ser ocultadas pelo administrador.
create table public.pt365_qr_parceiros (
 id uuid primary key default gen_random_uuid(),
 nome text not null check (char_length(nome) between 2 and 60 and nome !~ '[[:cntrl:]<>@]' and nome !~* 'https?://'),
 categoria text not null check (char_length(categoria) between 2 and 60 and categoria !~ '[[:cntrl:]<>@]' and categoria !~* 'https?://'),
 area text not null check (area in (

    'aveiro|Águeda',
    'aveiro|Albergaria-a-Velha',
    'aveiro|Anadia',
    'aveiro|Arouca',
    'aveiro|Aveiro',
    'aveiro|Castelo de Paiva',
    'aveiro|Espinho',
    'aveiro|Estarreja',
    'aveiro|Ílhavo',
    'aveiro|Mealhada',
    'aveiro|Murtosa',
    'aveiro|Oliveira de Azeméis',
    'aveiro|Oliveira do Bairro',
    'aveiro|Ovar',
    'aveiro|Santa Maria da Feira',
    'aveiro|São João da Madeira',
    'aveiro|Sever do Vouga',
    'aveiro|Vagos',
    'aveiro|Vale de Cambra',
    'beja|Aljustrel',
    'beja|Almodôvar',
    'beja|Alvito',
    'beja|Barrancos',
    'beja|Beja',
    'beja|Castro Verde',
    'beja|Cuba',
    'beja|Ferreira do Alentejo',
    'beja|Mértola',
    'beja|Moura',
    'beja|Odemira',
    'beja|Ourique',
    'beja|Serpa',
    'beja|Vidigueira',
    'braga|Amares',
    'braga|Barcelos',
    'braga|Braga',
    'braga|Cabeceiras de Basto',
    'braga|Celorico de Basto',
    'braga|Esposende',
    'braga|Fafe',
    'braga|Guimarães',
    'braga|Póvoa de Lanhoso',
    'braga|Terras de Bouro',
    'braga|Vieira do Minho',
    'braga|Vila Nova de Famalicão',
    'braga|Vila Verde',
    'braga|Vizela',
    'braganca|Alfândega da Fé',
    'braganca|Bragança',
    'braganca|Carrazeda de Ansiães',
    'braganca|Freixo de Espada à Cinta',
    'braganca|Macedo de Cavaleiros',
    'braganca|Miranda do Douro',
    'braganca|Mirandela',
    'braganca|Mogadouro',
    'braganca|Torre de Moncorvo',
    'braganca|Vila Flor',
    'braganca|Vimioso',
    'braganca|Vinhais',
    'castelo_branco|Belmonte',
    'castelo_branco|Castelo Branco',
    'castelo_branco|Covilhã',
    'castelo_branco|Fundão',
    'castelo_branco|Idanha-a-Nova',
    'castelo_branco|Oleiros',
    'castelo_branco|Penamacor',
    'castelo_branco|Proença-a-Nova',
    'castelo_branco|Sertã',
    'castelo_branco|Vila de Rei',
    'castelo_branco|Vila Velha de Ródão',
    'coimbra|Arganil',
    'coimbra|Cantanhede',
    'coimbra|Coimbra',
    'coimbra|Condeixa-a-Nova',
    'coimbra|Figueira da Foz',
    'coimbra|Góis',
    'coimbra|Lousã',
    'coimbra|Mira',
    'coimbra|Miranda do Corvo',
    'coimbra|Montemor-o-Velho',
    'coimbra|Oliveira do Hospital',
    'coimbra|Pampilhosa da Serra',
    'coimbra|Penacova',
    'coimbra|Penela',
    'coimbra|Soure',
    'coimbra|Tábua',
    'coimbra|Vila Nova de Poiares',
    'evora|Alandroal',
    'evora|Arraiolos',
    'evora|Borba',
    'evora|Estremoz',
    'evora|Évora',
    'evora|Montemor-o-Novo',
    'evora|Mora',
    'evora|Mourão',
    'evora|Portel',
    'evora|Redondo',
    'evora|Reguengos de Monsaraz',
    'evora|Vendas Novas',
    'evora|Viana do Alentejo',
    'evora|Vila Viçosa',
    'faro|Albufeira',
    'faro|Alcoutim',
    'faro|Aljezur',
    'faro|Castro Marim',
    'faro|Faro',
    'faro|Lagoa',
    'faro|Lagos',
    'faro|Loulé',
    'faro|Monchique',
    'faro|Olhão',
    'faro|Portimão',
    'faro|São Brás de Alportel',
    'faro|Silves',
    'faro|Tavira',
    'faro|Vila do Bispo',
    'faro|Vila Real de Santo António',
    'guarda|Aguiar da Beira',
    'guarda|Almeida',
    'guarda|Celorico da Beira',
    'guarda|Figueira de Castelo Rodrigo',
    'guarda|Fornos de Algodres',
    'guarda|Gouveia',
    'guarda|Guarda',
    'guarda|Manteigas',
    'guarda|Mêda',
    'guarda|Pinhel',
    'guarda|Sabugal',
    'guarda|Seia',
    'guarda|Trancoso',
    'guarda|Vila Nova de Foz Côa',
    'leiria|Alcobaça',
    'leiria|Alvaiázere',
    'leiria|Ansião',
    'leiria|Batalha',
    'leiria|Bombarral',
    'leiria|Caldas da Rainha',
    'leiria|Castanheira de Pera',
    'leiria|Figueiró dos Vinhos',
    'leiria|Leiria',
    'leiria|Marinha Grande',
    'leiria|Nazaré',
    'leiria|Óbidos',
    'leiria|Pedrógão Grande',
    'leiria|Peniche',
    'leiria|Pombal',
    'leiria|Porto de Mós',
    'lisboa|Alenquer',
    'lisboa|Amadora',
    'lisboa|Arruda dos Vinhos',
    'lisboa|Azambuja',
    'lisboa|Cadaval',
    'lisboa|Cascais',
    'lisboa|Lisboa',
    'lisboa|Loures',
    'lisboa|Lourinhã',
    'lisboa|Mafra',
    'lisboa|Odivelas',
    'lisboa|Oeiras',
    'lisboa|Sintra',
    'lisboa|Sobral de Monte Agraço',
    'lisboa|Torres Vedras',
    'lisboa|Vila Franca de Xira',
    'portalegre|Alter do Chão',
    'portalegre|Arronches',
    'portalegre|Avis',
    'portalegre|Campo Maior',
    'portalegre|Castelo de Vide',
    'portalegre|Crato',
    'portalegre|Elvas',
    'portalegre|Fronteira',
    'portalegre|Gavião',
    'portalegre|Marvão',
    'portalegre|Monforte',
    'portalegre|Nisa',
    'portalegre|Ponte de Sor',
    'portalegre|Portalegre',
    'portalegre|Sousel',
    'porto|Amarante',
    'porto|Baião',
    'porto|Felgueiras',
    'porto|Gondomar',
    'porto|Lousada',
    'porto|Maia',
    'porto|Marco de Canaveses',
    'porto|Matosinhos',
    'porto|Paços de Ferreira',
    'porto|Paredes',
    'porto|Penafiel',
    'porto|Porto',
    'porto|Póvoa de Varzim',
    'porto|Santo Tirso',
    'porto|Trofa',
    'porto|Valongo',
    'porto|Vila do Conde',
    'porto|Vila Nova de Gaia',
    'santarem|Abrantes',
    'santarem|Alcanena',
    'santarem|Almeirim',
    'santarem|Alpiarça',
    'santarem|Benavente',
    'santarem|Cartaxo',
    'santarem|Chamusca',
    'santarem|Constância',
    'santarem|Coruche',
    'santarem|Entroncamento',
    'santarem|Ferreira do Zêzere',
    'santarem|Golegã',
    'santarem|Mação',
    'santarem|Ourém',
    'santarem|Rio Maior',
    'santarem|Salvaterra de Magos',
    'santarem|Santarém',
    'santarem|Sardoal',
    'santarem|Tomar',
    'santarem|Torres Novas',
    'santarem|Vila Nova da Barquinha',
    'setubal|Alcácer do Sal',
    'setubal|Alcochete',
    'setubal|Almada',
    'setubal|Barreiro',
    'setubal|Grândola',
    'setubal|Moita',
    'setubal|Montijo',
    'setubal|Palmela',
    'setubal|Santiago do Cacém',
    'setubal|Seixal',
    'setubal|Sesimbra',
    'setubal|Setúbal',
    'setubal|Sines',
    'viana_do_castelo|Arcos de Valdevez',
    'viana_do_castelo|Caminha',
    'viana_do_castelo|Melgaço',
    'viana_do_castelo|Monção',
    'viana_do_castelo|Paredes de Coura',
    'viana_do_castelo|Ponte da Barca',
    'viana_do_castelo|Ponte de Lima',
    'viana_do_castelo|Valença',
    'viana_do_castelo|Viana do Castelo',
    'viana_do_castelo|Vila Nova de Cerveira',
    'vila_real|Alijó',
    'vila_real|Boticas',
    'vila_real|Chaves',
    'vila_real|Mesão Frio',
    'vila_real|Mondim de Basto',
    'vila_real|Montalegre',
    'vila_real|Murça',
    'vila_real|Peso da Régua',
    'vila_real|Ribeira de Pena',
    'vila_real|Sabrosa',
    'vila_real|Santa Marta de Penaguião',
    'vila_real|Valpaços',
    'vila_real|Vila Pouca de Aguiar',
    'vila_real|Vila Real',
    'viseu|Armamar',
    'viseu|Carregal do Sal',
    'viseu|Castro Daire',
    'viseu|Cinfães',
    'viseu|Lamego',
    'viseu|Mangualde',
    'viseu|Moimenta da Beira',
    'viseu|Mortágua',
    'viseu|Nelas',
    'viseu|Oliveira de Frades',
    'viseu|Penalva do Castelo',
    'viseu|Penedono',
    'viseu|Resende',
    'viseu|Santa Comba Dão',
    'viseu|São João da Pesqueira',
    'viseu|São Pedro do Sul',
    'viseu|Sátão',
    'viseu|Sernancelhe',
    'viseu|Tabuaço',
    'viseu|Tarouca',
    'viseu|Tondela',
    'viseu|Vila Nova de Paiva',
    'viseu|Viseu',
    'viseu|Vouzela',
    'madeira|Calheta',
    'madeira|Câmara de Lobos',
    'madeira|Funchal',
    'madeira|Machico',
    'madeira|Ponta do Sol',
    'madeira|Porto Moniz',
    'madeira|Porto Santo',
    'madeira|Ribeira Brava',
    'madeira|Santa Cruz',
    'madeira|Santana',
    'madeira|São Vicente',
    'acores|Angra do Heroísmo',
    'acores|Calheta (São Jorge)',
    'acores|Corvo',
    'acores|Horta',
    'acores|Lagoa (Açores)',
    'acores|Lajes das Flores',
    'acores|Lajes do Pico',
    'acores|Madalena',
    'acores|Nordeste',
    'acores|Ponta Delgada',
    'acores|Povoação',
    'acores|Praia da Vitória',
    'acores|Ribeira Grande',
    'acores|Santa Cruz da Graciosa',
    'acores|Santa Cruz das Flores',
    'acores|São Roque do Pico',
    'acores|Velas',
    'acores|Vila do Porto',
    'acores|Vila Franca do Campo'
 )),
 criado_em timestamptz not null default now(),
 ativado_em timestamptz not null default now(),
 expira_em timestamptz not null default now()+interval '30 days',
 oculto boolean not null default false,
 afiliado_ref text not null default '' check (char_length(afiliado_ref)<=40 and afiliado_ref ~ '^[a-z0-9-]*$'),
 imagem_url text not null default '' check (char_length(imagem_url)<=500 and (imagem_url='' or imagem_url ~ '^https://iqzrbkqbueheumabtbuk[.]supabase[.]co/storage/v1/object/public/fotos-oficiais/[a-zA-Z0-9_/%.-]+$'))
);
create unique index pt365_qr_parceiro_dedup on public.pt365_qr_parceiros (lower(nome),area);
create index pt365_qr_parceiro_ativacao on public.pt365_qr_parceiros (ativado_em);
create index pt365_qr_parceiro_publico on public.pt365_qr_parceiros (area,expira_em,ativado_em desc) where not oculto;
alter table public.pt365_qr_parceiros enable row level security;
revoke all on public.pt365_qr_parceiros from public,anon,authenticated;
grant select on public.pt365_qr_parceiros to anon,authenticated;
grant update (oculto,imagem_url) on public.pt365_qr_parceiros to authenticated;
create policy pt365_qr_parceiros_publicos on public.pt365_qr_parceiros for select to anon,authenticated using(not oculto and expira_em>now());
create policy pt365_qr_parceiros_admin_read on public.pt365_qr_parceiros for select to authenticated using((select public.pt365_is_admin()));
create policy pt365_qr_parceiros_admin_update on public.pt365_qr_parceiros for update to authenticated using((select public.pt365_is_admin())) with check((select public.pt365_is_admin()));

create table public.pt365_qr_metricas (
 parceiro_id uuid not null references public.pt365_qr_parceiros(id),
 dia date not null,
 evento text not null check(evento in ('qr_open','qr_download','qr_print','qr_share')),
 total integer not null check(total between 1 and 10000),
 janela_minuto timestamptz not null,
 janela_total smallint not null check(janela_total between 1 and 60),
 primary key(parceiro_id,dia,evento)
);
alter table public.pt365_qr_metricas enable row level security;
revoke all on public.pt365_qr_metricas from public,anon,authenticated;
grant select on public.pt365_qr_metricas to authenticated;
create policy pt365_qr_metricas_admin on public.pt365_qr_metricas for select to authenticated using((select public.pt365_is_admin()));

-- Public writes only through validated, size-bounded RPCs. Privileged implementations stay private.
create function pt365_internal.criar_qr_parceiro(p_nome text,p_categoria text,p_area text,p_autorizado boolean,p_ref text)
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
   if item.expira_em>ts then return pg_catalog.jsonb_build_object('id',item.id,'expira_em',item.expira_em,'existente',true,'afiliado_ref',item.afiliado_ref); end if;
 end if;
 day_start:=((ts at time zone 'Europe/Lisbon')::date::timestamp at time zone 'Europe/Lisbon');
 if (select count(*) from public.pt365_qr_parceiros where ativado_em>=day_start)>=150 or
    (select count(*) from public.pt365_qr_parceiros where ativado_em>=ts-interval '1 minute')>=15 then
    raise exception 'Limite de novas fichas atingido. O QR continua gratuito.' using errcode='54000';
 end if;
 if item.id is null then
  insert into public.pt365_qr_parceiros(nome,categoria,area,afiliado_ref,criado_em,ativado_em,expira_em)
  values(clean_nome,clean_categoria,p_area,ref_validado,ts,ts,ts+interval '30 days') returning * into item;
 else
  -- Same pre-listing: explicit new activation after expiry, no change of submitted identity.
  update public.pt365_qr_parceiros set ativado_em=ts,expira_em=ts+interval '30 days' where id=item.id returning * into item;
 end if;
 return pg_catalog.jsonb_build_object('id',item.id,'expira_em',item.expira_em,'existente',false,'afiliado_ref',item.afiliado_ref);
end $$;
revoke all on function pt365_internal.criar_qr_parceiro(text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function pt365_internal.criar_qr_parceiro(text,text,text,boolean,text) to anon,authenticated;
create function public.pt365_criar_qr_parceiro(p_nome text,p_categoria text,p_area text,p_autorizado boolean,p_ref text)
returns jsonb language sql security invoker set search_path='' as $$
 select pt365_internal.criar_qr_parceiro(p_nome,p_categoria,p_area,p_autorizado,p_ref);
$$;
revoke all on function public.pt365_criar_qr_parceiro(text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.pt365_criar_qr_parceiro(text,text,text,boolean,text) to anon,authenticated;

create function pt365_internal.registar_qr_parceiro(p_id uuid,p_evento text)
returns void language plpgsql security definer set search_path='' as $$
declare
 caller_role text:=pg_catalog.current_setting('role',true);
 caller_uid uuid:=auth.uid();
 ts timestamptz:=pg_catalog.clock_timestamp();
 minute_now timestamptz:=pg_catalog.date_trunc('minute',ts);
 day_now date:=(ts at time zone 'Europe/Lisbon')::date;
begin
 if not coalesce((caller_role='anon' and caller_uid is null) or (caller_role='authenticated' and caller_uid is not null),false) then raise exception 'Autorização inválida' using errcode='42501'; end if;
 if p_id is null or p_evento is null or p_evento not in ('qr_open','qr_download','qr_print','qr_share') then raise exception 'Ação inválida' using errcode='22023'; end if;
 if not exists(select 1 from public.pt365_qr_parceiros where id=p_id and not oculto) then return; end if;
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended(p_id::text||'|'||p_evento,1)) then return; end if;
 insert into public.pt365_qr_metricas as m (parceiro_id,dia,evento,total,janela_minuto,janela_total)
 values(p_id,day_now,p_evento,1,minute_now,1)
 on conflict (parceiro_id,dia,evento) do update set total=m.total+1,janela_minuto=minute_now,
 janela_total=case when m.janela_minuto=minute_now then m.janela_total+1 else 1 end
 where m.total<10000 and (m.janela_minuto<>minute_now or m.janela_total<60);
end $$;
revoke all on function pt365_internal.registar_qr_parceiro(uuid,text) from public,anon,authenticated;
grant execute on function pt365_internal.registar_qr_parceiro(uuid,text) to anon,authenticated;
create function public.pt365_registar_qr_parceiro(p_id uuid,p_evento text)
returns void language sql security invoker set search_path='' as $$
 select pt365_internal.registar_qr_parceiro(p_id,p_evento);
$$;
revoke all on function public.pt365_registar_qr_parceiro(uuid,text) from public,anon,authenticated;
grant execute on function public.pt365_registar_qr_parceiro(uuid,text) to anon,authenticated;
comment on table public.pt365_qr_parceiros is 'Pré-adesões comerciais não verificadas. Exposição pública de 30 dias, renovação explícita, ocultação pelo administrador. Sem contactos nem dados de visitantes.';
comment on table public.pt365_qr_metricas is 'Contagem indicativa por QR de parceiro, evento e dia; não visitantes únicos. Limite 60/minuto e 10000/dia.';

-- Manual confirmation of a real paid conversion. No automatic commission/payment or change to empresas.
create table public.pt365_qr_conversoes (
 parceiro_id uuid primary key references public.pt365_qr_parceiros(id),
 empresa_id uuid unique references public.empresas(id) on delete set null,
 confirmado_em timestamptz not null default now()
);
alter table public.pt365_qr_conversoes enable row level security;
revoke all on public.pt365_qr_conversoes from public,anon,authenticated;
grant select,insert,update on public.pt365_qr_conversoes to authenticated;
create policy pt365_qr_conversoes_admin on public.pt365_qr_conversoes for all to authenticated
using ((select public.pt365_is_admin())) with check ((select public.pt365_is_admin()));

-- Owner verifies payment in the existing workflow, then links and hides the temporary ficha atomically.
create function public.pt365_confirmar_qr_conversao(p_parceiro uuid,p_empresa uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.pt365_is_admin() then raise exception 'Acesso restrito' using errcode='42501'; end if;
 if not exists(select 1 from public.empresas where id=p_empresa and estado='ativo' and plano in ('comercio_local','operador_turistico','multi_experiencia','profissional','destaque')) then raise exception 'Confirma primeiro a adesão comercial ativa.' using errcode='22023'; end if;
 insert into public.pt365_qr_conversoes(parceiro_id,empresa_id) values(p_parceiro,p_empresa)
 on conflict(parceiro_id) do update set empresa_id=excluded.empresa_id,confirmado_em=now();
 update public.pt365_qr_parceiros set oculto=true where id=p_parceiro;
end $$;
revoke all on function public.pt365_confirmar_qr_conversao(uuid,uuid) from public,anon,authenticated;
grant execute on function public.pt365_confirmar_qr_conversao(uuid,uuid) to authenticated;
