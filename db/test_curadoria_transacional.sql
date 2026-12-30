-- Test only: creates fictional data inside a transaction, and rolls everything back.
BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE v_id uuid; r public.pt365_foto_revisoes; n int; old_url text;
BEGIN
  IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'admin test: denied'; END IF;
  INSERT INTO public.recursos_turisticos(slug,nome,categoria,distrito,concelho,fonte_oficial,estado_funcionamento,verificado)
    VALUES ('crm-test-'||gen_random_uuid(),'TESTE TRANSACIONAL','monumentos','faro','Silves','Teste isolado','pendente_confirmacao',false) RETURNING id INTO v_id;
  r:=public.pt365_rever_foto('recursos_turisticos',v_id,NULL,'https://example.com/fixture.jpg','substituir','TESTE SEM PUBLICAÇÃO');
  IF r.estado <> 'validada' THEN RAISE EXCEPTION 'substitution failed'; END IF;
  r:=public.pt365_rever_foto('recursos_turisticos',v_id,'https://example.com/fixture.jpg','https://example.com/fixture.jpg','incorreta','Teste');
  IF r.estado <> 'incorreta' THEN RAISE EXCEPTION 'rejection failed'; END IF;
  r:=public.pt365_rever_foto('recursos_turisticos',v_id,'https://example.com/fixture.jpg','https://example.com/fixture.jpg','validar','Teste');
  IF r.estado <> 'validada' THEN RAISE EXCEPTION 'validation failed'; END IF;
  BEGIN
    PERFORM public.pt365_rever_foto('recursos_turisticos',v_id,NULL,NULL,'reabrir','stale');
    RAISE EXCEPTION 'stale update accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  r:=public.pt365_rever_foto('recursos_turisticos',v_id,'https://example.com/fixture.jpg',NULL,'repor','Teste');
  SELECT imagem_url INTO old_url FROM public.recursos_turisticos WHERE id=v_id;
  IF r.estado <> 'por_rever' OR old_url IS NOT NULL THEN RAISE EXCEPTION 'restore failed'; END IF;
  SELECT count(*) INTO n FROM public.pt365_foto_revisoes WHERE local_id=v_id;
  IF n <> 4 THEN RAISE EXCEPTION 'history test failed'; END IF;
  UPDATE public.empresas SET estado=estado WHERE false;
  UPDATE public.comercio_local_sugestoes SET estado=estado WHERE false;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
  IF public.pt365_is_admin() THEN RAISE EXCEPTION 'nonadmin incorrectly allowed'; END IF;
  SELECT count(*) INTO n FROM public.pt365_foto_revisoes WHERE local_id=v_id;
  IF n <> 0 THEN RAISE EXCEPTION 'nonadmin can read history'; END IF;
  BEGIN
    PERFORM public.pt365_rever_foto('recursos_turisticos',v_id,NULL,NULL,'reabrir','unauthorized');
    RAISE EXCEPTION 'unauthorized write accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL; END;
END $test$;
ROLLBACK;
