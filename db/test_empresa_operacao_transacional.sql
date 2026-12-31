-- No external calls, committed records, emails or charges. Runs after migration.
BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SELECT set_config('pt365.qa_empresa','qa-operacao-'||gen_random_uuid()::text,true);
SET LOCAL ROLE anon;
DO $test$
BEGIN
 IF has_function_privilege('anon','public.aprovar_empresa(text,uuid)','EXECUTE') OR has_function_privilege('anon','public.pt365_admin_ativar_empresa(uuid)','EXECUTE') OR has_function_privilege('anon','public.pt365_admin_renovar_empresa(uuid,timestamptz)','EXECUTE') THEN RAISE EXCEPTION 'Public activation or renewal accessible'; END IF;
 INSERT INTO public.empresas(nome,slug,area,categoria,distrito,concelho,email,plano,periodo,estado,origem,pt365_bonus_lancamento)
 VALUES ('QA registada',current_setting('pt365.qa_empresa')||'-public','comercio_local','gastronomy','faro','Silves','qa@example.invalid','comercio_local','anual','ativo','organica',true);
 IF EXISTS(SELECT 1 FROM public.empresas WHERE slug=current_setting('pt365.qa_empresa')||'-public') THEN RAISE EXCEPTION 'Public insert published without approval'; END IF;
END $test$;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE rec record; v_id uuid; validity timestamptz; next_validity timestamptz; old_validity timestamptz; v_bonus boolean; expected integer; n int;
BEGIN
 IF public.pt365_is_admin() IS DISTINCT FROM true THEN RAISE EXCEPTION 'Admin role missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.empresas WHERE slug=current_setting('pt365.qa_empresa')||'-public' AND estado='pendente' AND NOT pt365_bonus_lancamento AND token_aprovacao IS NULL) THEN RAISE EXCEPTION 'Registration guard failed'; END IF;
 FOR rec IN SELECT * FROM (VALUES('comercio_local','anual',18),('comercio_local','semestral',6),('operador_turistico','anual',12),('operador_turistico','semestral',6),('multi_experiencia','anual',12),('multi_experiencia','semestral',6)) p(plano,periodo,meses)
 LOOP
   expected:=rec.meses;
   IF rec.plano='comercio_local' AND rec.periodo='anual' AND (SELECT count(*) FROM public.empresas WHERE pt365_bonus_lancamento)>=20 THEN expected:=12; END IF;
   INSERT INTO public.empresas(nome,slug,area,categoria,distrito,concelho,email,plano,periodo,estado,origem)
   VALUES ('QA plano',current_setting('pt365.qa_empresa')||'-'||rec.plano||'-'||rec.periodo,'comercio_local','gastronomy','faro','Silves','qa@example.invalid',rec.plano,rec.periodo,'pendente','pre_carregada') RETURNING id INTO v_id;
   validity:=public.pt365_admin_ativar_empresa(v_id);
   IF validity IS DISTINCT FROM now()+make_interval(months=>expected) THEN RAISE EXCEPTION 'Unexpected expiry: %/%',rec.plano,rec.periodo; END IF;
   SELECT pt365_bonus_lancamento INTO v_bonus FROM public.empresas WHERE id=v_id;
   IF v_bonus IS DISTINCT FROM (expected=18) THEN RAISE EXCEPTION 'Launch bonus unexpected'; END IF;
   next_validity:=public.pt365_admin_renovar_empresa(v_id,validity);
   IF next_validity IS DISTINCT FROM validity+make_interval(months=>CASE WHEN rec.periodo='anual' THEN 12 ELSE 6 END) THEN RAISE EXCEPTION 'Renewal length invalid'; END IF;
   BEGIN
     PERFORM public.pt365_admin_renovar_empresa(v_id,validity);
     RAISE EXCEPTION 'Stale renewal accepted' USING ERRCODE='XX000';
   EXCEPTION WHEN raise_exception THEN NULL; END;
   UPDATE public.empresas SET estado='expirado' WHERE id=v_id;
   IF public.pt365_admin_renovar_empresa(v_id,next_validity)<=next_validity THEN RAISE EXCEPTION 'Expired renewal did not reactivate'; END IF;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 BEGIN
  PERFORM public.pt365_admin_ativar_empresa(v_id);
  RAISE EXCEPTION 'Non-admin activated' USING ERRCODE='XX000';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
RESET ROLE;
ROLLBACK;
