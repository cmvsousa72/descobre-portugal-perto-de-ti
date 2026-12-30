BEGIN;
SELECT set_config('pt365.test_code','qa-'||replace(gen_random_uuid()::text,'-',''),true);
SELECT set_config('pt365.test_key',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true);
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SET LOCAL ROLE anon;
DO $$ DECLARE c text:=current_setting('pt365.test_code'); k text:=current_setting('pt365.test_key'); h text:=encode(sha256(convert_to(k,'UTF8')),'hex'); f text:='data:image/png;base64,iVBORw0KGgoAAAAAAA=='; BEGIN
 INSERT INTO public.sugestoes_comunidade(tipo_submissao,estado,nome_local,distrito,concelho,categoria_sugerida,descricao,foto_original,foto_declaracao) VALUES ('novo_local','pendente',c,'faro','Silves','A confirmar','Teste',f,true);
 IF has_table_privilege('anon','public.sugestoes_comunidade','SELECT') THEN RAISE EXCEPTION 'foto acessível ao público'; END IF;
 IF public.pt365_afiliado_registar(c,'Teste foto','Silves','faro',c||'@example.invalid',h) IS DISTINCT FROM true THEN RAISE EXCEPTION 'registo falhou'; END IF;
 IF public.pt365_afiliado_contribuir_foto(c,repeat('0',64),c,'Silves','faro','afiliado_ficha','',null,f,true) IS DISTINCT FROM false THEN RAISE EXCEPTION 'credencial inválida aceite'; END IF;
 IF public.pt365_afiliado_contribuir_foto(c,k,c,'Silves','faro','afiliado_ficha','',null,f,true) IS DISTINCT FROM true THEN RAISE EXCEPTION 'contribuição com foto falhou'; END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$ DECLARE c text:=current_setting('pt365.test_code'); k text:=current_setting('pt365.test_key'); v_id uuid; n integer; BEGIN
 IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'admin não reconhecido'; END IF;
 SELECT count(*) INTO n FROM public.sugestoes_comunidade WHERE nome_local=c AND foto_sha256 IS NOT NULL;
 IF n<>2 THEN RAISE EXCEPTION 'fotografia ou impressão digital em falta'; END IF;
 SELECT id INTO v_id FROM public.sugestoes_comunidade WHERE nome_local=c AND contribuicao_slug IS NOT NULL;
 IF public.pt365_rever_sugestao_comunidade(v_id,true) IS DISTINCT FROM true THEN RAISE EXCEPTION 'revisão falhou'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.comercio_local_sugestoes WHERE fonte='afiliado-ref:'||c AND estado='aprovado' AND imagem_url IS NULL) THEN RAISE EXCEPTION 'aprovação não sincronizada'; END IF;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 IF EXISTS(SELECT 1 FROM public.sugestoes_comunidade WHERE nome_local=c) THEN RAISE EXCEPTION 'utilizador não administrador leu fotografia'; END IF;
END $$;
ROLLBACK;
SELECT 'Envios, hash, privacidade, autenticação e revisão: OK' AS resultado;
