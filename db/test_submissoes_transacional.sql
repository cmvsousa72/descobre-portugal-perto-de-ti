BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SELECT set_config('pt365.test_token',replace(gen_random_uuid()::text,'-',''),true);
SET LOCAL ROLE anon;
DO $test$
DECLARE token text:=current_setting('pt365.test_token');
BEGIN
  INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,descricao_pt,fonte,estado)
    VALUES('afiliado-test-'||token,'Teste','afiliado_parceiro','faro','Silves',
      'Afiliado Portugal365 (ref: test-'||token||')','afiliado-email-sha256:'||repeat('a',64),'ativo');
  INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,descricao_pt,fonte,estado)
    VALUES ('contrib-crm-test-'||token,'Teste','afiliado_ficha','faro','Silves','Teste isolado','afiliado-ref:test-'||token,'pendente');
  INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,estado)
    VALUES ('qr-crm-test-'||token,'Teste QR','parceiro_qr_gratis','faro','Silves','pendente');
  BEGIN
    INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,estado)
      VALUES ('crm-test-deny-'||token,'Teste','recurso','faro','Silves','ativo');
    RAISE EXCEPTION 'anonymous public publishing allowed' USING ERRCODE='XX000';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE token text:=current_setting('pt365.test_token'); v_id uuid; e_id uuid; state text; n int;
BEGIN
  IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'Admin not recognized'; END IF;
  SELECT id INTO v_id FROM public.comercio_local_sugestoes WHERE slug='contrib-crm-test-'||token;
  PERFORM public.pt365_aprovar_contribuicao(v_id,true);
  SELECT estado INTO state FROM public.comercio_local_sugestoes WHERE id=v_id;
  IF state<>'aprovado' THEN RAISE EXCEPTION 'Approval failed'; END IF;
  SELECT count(*) INTO n FROM public.recursos_turisticos WHERE slug='crm-test-'||token AND estado_funcionamento='pendente_confirmacao' AND imagem_url IS NULL;
  IF n<>1 THEN RAISE EXCEPTION 'Draft missing'; END IF;
  INSERT INTO public.empresas(nome,slug,area,categoria,distrito,concelho,email,plano,periodo,estado,origem)
   VALUES ('Teste CRM','crm-test-'||token,'comercio_local','gastronomy','faro','Silves','teste@example.invalid','comercio_local','anual','pendente','pre_carregada') RETURNING id INTO e_id;
  UPDATE public.empresas SET estado='ativo' WHERE id=e_id;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'Company approval failed'; END IF;
  UPDATE public.empresas SET estado='expirado' WHERE id=e_id;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'Company deactivation failed'; END IF;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
  UPDATE public.comercio_local_sugestoes SET estado='ativo' WHERE id=v_id;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'Nonadmin approved a contribution'; END IF;
  UPDATE public.empresas SET estado='ativo' WHERE id=e_id;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'Nonadmin approved a company'; END IF;
END $test$;
ROLLBACK;
