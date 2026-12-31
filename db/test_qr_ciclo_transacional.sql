-- Testa o fluxo real sem publicar dados nem enviar emails/efetuar pagamentos.
BEGIN;
SELECT set_config('request.jwt.claim.sub','',true);
SELECT set_config('request.jwt.claims','{}',true);
SELECT set_config('pt365.qa_name','QA QR '||substr(translate(gen_random_uuid()::text,'0123456789','abcdefghij'),1,12),true);
SET LOCAL ROLE anon;
DO $test$
DECLARE q jsonb; q2 jsonb; v_id uuid; fixture text:=current_setting('pt365.qa_name');
BEGIN
  BEGIN
    PERFORM public.pt365_criar_qr_parceiro(fixture,'Teste','faro|Silves',false,'');
    RAISE EXCEPTION 'QR without publication consent accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.pt365_criar_qr_parceiro(fixture||' 912 345 678','Teste','faro|Silves',true,'');
    RAISE EXCEPTION 'Phone-like data accepted in public QR name' USING ERRCODE='XX000';
  EXCEPTION WHEN check_violation OR invalid_parameter_value THEN NULL; END;
  q:=public.pt365_criar_qr_parceiro(fixture,'Teste','faro|Silves',true,'invalid-qa-ref');
  v_id:=(q->>'id')::uuid;
  PERFORM set_config('pt365.qa_qr_id',v_id::text,true);
  IF (q->>'afiliado_ref')<>'' THEN RAISE EXCEPTION 'Unknown referral accepted'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.pt365_qr_parceiros WHERE id=v_id AND expira_em>=now()+interval '29 days') THEN RAISE EXCEPTION 'Public 30 day record missing'; END IF;
  q2:=public.pt365_criar_qr_parceiro(fixture,'Teste','faro|Silves',true,'');
  IF (q2->>'id')::uuid<>v_id OR NOT (q2->>'existente')::boolean OR q2->>'expira_em'<>q->>'expira_em' THEN RAISE EXCEPTION 'Duplicate renewed early'; END IF;
  PERFORM public.pt365_registar_qr_parceiro(v_id,'qr_download');
  PERFORM public.pt365_registar_qr_parceiro(v_id,'qr_open');
  PERFORM public.pt365_registar_qr_parceiro(v_id,'qr_share');
  PERFORM public.pt365_registar_qr_parceiro(v_id,'qr_print');
  IF has_table_privilege('anon','public.pt365_qr_metricas','SELECT') THEN RAISE EXCEPTION 'Private metrics readable'; END IF;
END $test$;
RESET ROLE;
UPDATE public.pt365_qr_parceiros SET expira_em=now()-interval '1 day' WHERE id=current_setting('pt365.qa_qr_id')::uuid;
SET LOCAL ROLE anon;
DO $test$ DECLARE q jsonb; v_id uuid:=current_setting('pt365.qa_qr_id')::uuid; BEGIN
 IF EXISTS(SELECT 1 FROM public.pt365_qr_parceiros WHERE id=v_id) THEN RAISE EXCEPTION 'Expired record public'; END IF;
 q:=public.pt365_criar_qr_parceiro(current_setting('pt365.qa_name'),'Teste','faro|Silves',true,'');
 IF (q->>'id')::uuid<>v_id OR (q->>'existente')::boolean THEN RAISE EXCEPTION 'Reactivation failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pt365_qr_parceiros WHERE id=v_id AND expira_em>=now()+interval '29 days') THEN RAISE EXCEPTION 'Reactivation missing'; END IF;
END $test$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE v_id uuid:=current_setting('pt365.qa_qr_id')::uuid; e_id uuid; n int; fixture text:=current_setting('pt365.qa_name');
BEGIN
  IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'Missing admin'; END IF;
  SELECT count(*) INTO n FROM public.pt365_qr_metricas WHERE parceiro_id=v_id AND total=1;
  IF n<>4 THEN RAISE EXCEPTION 'QR events not recorded'; END IF;
  INSERT INTO public.empresas(nome,slug,area,categoria,distrito,concelho,email,plano,periodo,estado,origem)
  VALUES (fixture,'qa-qr-'||gen_random_uuid(),'comercio_local','gastronomy','faro','Silves','teste@example.invalid','comercio_local','anual','pendente','pre_carregada') RETURNING id INTO e_id;
  BEGIN
    PERFORM public.pt365_confirmar_qr_conversao(v_id,e_id);
    RAISE EXCEPTION 'Unapproved conversion accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception OR insufficient_privilege OR invalid_parameter_value THEN NULL; END;
  UPDATE public.empresas SET estado='ativo' WHERE id=e_id;
  PERFORM public.pt365_confirmar_qr_conversao(v_id,e_id);
  IF NOT EXISTS(SELECT 1 FROM public.pt365_qr_conversoes WHERE parceiro_id=v_id AND empresa_id=e_id) OR NOT EXISTS(SELECT 1 FROM public.pt365_qr_parceiros WHERE id=v_id AND oculto) THEN RAISE EXCEPTION 'Conversion failed'; END IF;
END $test$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
SET LOCAL ROLE anon;
DO $test$ BEGIN
 IF EXISTS(SELECT 1 FROM public.pt365_qr_parceiros WHERE id=current_setting('pt365.qa_qr_id')::uuid) THEN RAISE EXCEPTION 'Converted record public'; END IF;
END $test$;
ROLLBACK;
