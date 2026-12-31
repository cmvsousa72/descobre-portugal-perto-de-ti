-- Executar após pt365_plano0_contactos_proposta.sql, numa base de teste. Todos os registos do teste são revertidos.
begin;
select set_config('request.jwt.claim.sub','',true);
select set_config('pt365.qa_name','QA Plano Zero '||substr(gen_random_uuid()::text,1,6),true);
insert into public.pt365_qr_parceiros(nome,categoria,area,expira_em)
values('QA legado 912 345 678','Táxi','faro|Silves',now()-interval '1 day');
select set_config('pt365.qa_legacy_id',(select id::text from public.pt365_qr_parceiros where nome='QA legado 912 345 678' and area='faro|Silves'),true);
set local role anon;
do $test$
declare r jsonb; dup jsonb; listing jsonb; fixture text:=current_setting('pt365.qa_name');
begin
 if has_table_privilege('anon','public.pt365_qr_contactos','SELECT') then raise exception 'Raw contacts available to anon'; end if;
 begin
  perform public.pt365_criar_plano0(fixture,'alojamento','faro|Silves','Algoz',true,'qa-origem','qa@example.test','+351912345678','https://example.test',false);
  raise exception 'Contacts accepted without consent' using errcode='XX000';
 exception when invalid_parameter_value then null; end;
 r:=public.pt365_criar_plano0(fixture,'alojamento','faro|Silves','Algoz',true,'qa-origem','qa@example.test','+351912345678','https://example.test',true);
 perform set_config('pt365.qa_qr_id',r->>'id',true);
 if not (r->>'contactos_registados')::boolean then raise exception 'Contacts were not saved'; end if;
 dup:=public.pt365_criar_plano0(fixture,'outros','faro|Silves','Outra',true,'outro','other@example.test','','',true);
 if dup->>'id'<>r->>'id' or dup->>'expira_em'<>r->>'expira_em' or dup->>'afiliado_ref'<>r->>'afiliado_ref' or not (dup->>'existente')::boolean then raise exception 'Duplicate changed identity, affiliate or deadline'; end if;
 listing:=public.pt365_listar_plano0('faro','faro|Silves','Algoz','alojamento',fixture,0,13);
 if jsonb_array_length(listing)<>1 or listing->0->>'email'<>'qa@example.test' or listing->0->>'telefone'<>'+351912345678' or listing->0->>'website'<>'https://example.test' then raise exception 'Active authorised contact / filtering failed: %',listing; end if;
 if jsonb_array_length(public.pt365_listar_plano0('faro','faro|Silves','Outra','outros',fixture,0,13))<>0 then raise exception 'Duplicate changed category/parish'; end if;
 listing:=public.pt365_listar_plano0('faro','faro|Silves','','mobilidade','QA legado',0,13);
 if jsonb_array_length(listing)<>1 or listing->0->>'nome' like '%912%' or listing->0->>'email'<>'' then raise exception 'Legacy phone leaked'; end if;
end $test$;
reset role;
update public.pt365_qr_parceiros set expira_em=now()-interval '1 day' where id=current_setting('pt365.qa_qr_id')::uuid;
update public.pt365_qr_contactos set contactos_expiram_em=now()-interval '1 day' where parceiro_id=current_setting('pt365.qa_qr_id')::uuid;
set local role anon;
do $test$
declare listing jsonb; dup jsonb; fixture text:=current_setting('pt365.qa_name'); id text:=current_setting('pt365.qa_qr_id');
begin
 listing:=public.pt365_listar_plano0('faro','faro|Silves','Algoz','alojamento',fixture,0,13);
 if jsonb_array_length(listing)<>1 or listing->0->>'id'<>id or listing->0->>'email'<>'' or listing->0->>'telefone'<>'' or listing->0->>'website'<>'' then raise exception 'Expired public projection exposes contact or loses listing'; end if;
 dup:=public.pt365_criar_plano0(fixture,'alojamento','faro|Silves','Algoz',true,'qa-origem','other@example.test','','',true);
 if dup->>'id'<>id or (dup->>'expira_em')::timestamptz>now() or (dup->>'contactos_registados')::boolean then raise exception 'V2 duplicate reactivated contacts'; end if;
 dup:=public.pt365_criar_qr_parceiro(fixture,'Alojamento','faro|Silves',true,'qa-origem');
 if dup->>'id'<>id or (dup->>'expira_em')::timestamptz>now() then raise exception 'Legacy endpoint reactivated the expired offer'; end if;
 perform public.pt365_registar_qr_parceiro(id::uuid,'qr_open');
end $test$;
reset role;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
set local role authenticated;
do $test$ begin
 if exists(select 1 from public.pt365_qr_contactos where parceiro_id=current_setting('pt365.qa_qr_id')::uuid) then raise exception 'Non-admin can read private contacts';end if;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
set local role authenticated;
do $test$ declare listing jsonb; begin
 if not exists(select 1 from public.pt365_qr_contactos where parceiro_id=current_setting('pt365.qa_qr_id')::uuid and email='qa@example.test') then raise exception 'Original contact deleted or overwritten';end if;
 listing:=public.pt365_listar_plano0('faro','faro|Silves','','',current_setting('pt365.qa_name'),0,13);
 if listing->0->>'email'<>'' then raise exception 'Expired contact leaked in admin public projection';end if;
 update public.pt365_qr_parceiros set oculto=true where id=current_setting('pt365.qa_qr_id')::uuid;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $test$ begin
 if jsonb_array_length(public.pt365_listar_plano0('faro','faro|Silves','','',current_setting('pt365.qa_name'),0,13))<>0 then raise exception 'Hidden partner still public';end if;
end $test$;
reset role;
rollback;
