BEGIN;
SELECT set_config('pt365.test_code','qa-'||replace(gen_random_uuid()::text,'-',''),true);
SELECT set_config('pt365.test_key',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true);
SELECT set_config('pt365.test_reset',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true);
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SET LOCAL ROLE anon;
DO $$ DECLARE c text:=current_setting('pt365.test_code'); k text:=current_setting('pt365.test_key'); h text:=encode(sha256(convert_to(k,'UTF8')),'hex'); n integer; BEGIN
 IF public.pt365_afiliado_registar(c,'Teste acesso','Silves','faro',c||'@example.invalid',h) IS DISTINCT FROM true THEN RAISE EXCEPTION 'registration failed'; END IF;
 IF public.pt365_afiliado_registar(c||'x','Teste acesso','Silves','faro',c||'@example.invalid',h) IS DISTINCT FROM false THEN RAISE EXCEPTION 'duplicate accepted'; END IF;
 IF public.pt365_afiliado_progresso(c,k) IS NULL THEN RAISE EXCEPTION 'valid key denied'; END IF;
 IF public.pt365_afiliado_progresso(c,repeat('0',64)) IS NOT NULL THEN RAISE EXCEPTION 'wrong key accepted'; END IF;
 IF public.pt365_afiliado_guardar_perfil(c,k,'Teste','Portugal','','') IS DISTINCT FROM false THEN RAISE EXCEPTION 'unearned ambassador'; END IF;
 IF public.pt365_afiliado_contribuir(c,repeat('0',64),'Teste','Silves','faro','afiliado_ficha','','') IS DISTINCT FROM false THEN RAISE EXCEPTION 'forged contribution'; END IF;
 IF public.pt365_afiliado_contribuir(c,k,'Teste foto','Silves','faro','afiliado_foto','','') IS DISTINCT FROM false THEN RAISE EXCEPTION 'photo missing'; END IF;
 FOR n IN 1..5 LOOP
  IF public.pt365_afiliado_contribuir(c,k,'Teste '||n,'Silves','faro','afiliado_ficha','','') IS DISTINCT FROM true THEN RAISE EXCEPTION 'contribution rejected'; END IF;
 END LOOP;
 IF jsonb_array_length(public.pt365_afiliado_progresso(c,k)->'contributions')<>5 THEN RAISE EXCEPTION 'pending progress invisible'; END IF;
 IF has_table_privilege('anon','pt365_private.afiliado_acessos','SELECT') OR has_table_privilege('anon','pt365_private.afiliado_contactos','SELECT') THEN RAISE EXCEPTION 'private table leaked'; END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$ DECLARE c text:=current_setting('pt365.test_code'); k text:=current_setting('pt365.test_key'); r text:=current_setting('pt365.test_reset'); v_id uuid; BEGIN
 IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'test admin not recognized'; END IF;
 SELECT id INTO v_id FROM public.comercio_local_sugestoes WHERE slug='afiliado-'||c;
 UPDATE public.comercio_local_sugestoes SET estado='aprovado' WHERE fonte='afiliado-ref:'||c;
 IF public.pt365_afiliado_contacto(v_id) IS DISTINCT FROM c||'@example.invalid' THEN RAISE EXCEPTION 'contact unavailable'; END IF;
 IF public.pt365_afiliado_guardar_perfil(c,k,'Teste perfil','Portugal','Bio teste','https://example.invalid/photo.jpg') IS DISTINCT FROM true THEN RAISE EXCEPTION 'earned profile refused'; END IF;
 IF public.pt365_afiliado_guardar_perfil(c,repeat('0',64),'Intruso','Portugal','','') IS DISTINCT FROM false THEN RAISE EXCEPTION 'wrong key edits profile'; END IF;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 IF public.pt365_afiliado_contacto(v_id) IS NOT NULL OR public.pt365_afiliado_repor_chave(v_id,encode(sha256(convert_to(r,'UTF8')),'hex')) IS DISTINCT FROM false THEN RAISE EXCEPTION 'non-admin recovery'; END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE c text:=current_setting('pt365.test_code'); k text:=current_setting('pt365.test_key'); r text:=current_setting('pt365.test_reset'); v_id uuid; BEGIN
 SELECT id INTO v_id FROM public.comercio_local_sugestoes WHERE slug='afiliado-'||c;
 IF public.pt365_afiliado_repor_chave(v_id,encode(sha256(convert_to(r,'UTF8')),'hex')) IS DISTINCT FROM true THEN RAISE EXCEPTION 'admin reset failed'; END IF;
 IF public.pt365_afiliado_progresso(c,k) IS NOT NULL OR public.pt365_afiliado_progresso(c,r) IS NULL THEN RAISE EXCEPTION 'revocation failed'; END IF;
END $$;
ROLLBACK;
