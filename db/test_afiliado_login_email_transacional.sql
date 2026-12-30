BEGIN;
SELECT set_config('pt365.qa.code','qa-'||replace(gen_random_uuid()::text,'-',''),true);
SELECT set_config('pt365.qa.old',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true);
SELECT set_config('pt365.qa.secret',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true);
SELECT set_config('pt365.qa.token',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true);
SELECT set_config('pt365.qa.session',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true);
UPDATE pt365_private.afiliado_login_config SET segredo_hash=encode(sha256(convert_to(current_setting('pt365.qa.secret'),'UTF8')),'hex');
SET LOCAL ROLE anon;
DO $$ DECLARE c text:=current_setting('pt365.qa.code'); old_key text:=current_setting('pt365.qa.old'); sec text:=current_setting('pt365.qa.secret'); tok text:=current_setting('pt365.qa.token'); sess text:=current_setting('pt365.qa.session'); th text:=encode(sha256(convert_to(tok,'UTF8')),'hex'); sh text:=encode(sha256(convert_to(sess,'UTF8')),'hex'); res jsonb;
BEGIN
 IF public.pt365_afiliado_registar(c,'Teste','Silves','faro',c||'@example.invalid',encode(sha256(convert_to(old_key,'UTF8')),'hex')) IS DISTINCT FROM true THEN RAISE EXCEPTION 'registration failed'; END IF;
 IF public.pt365_afiliado_pedir_login(c,th,repeat('0',64)) IS NOT NULL THEN RAISE EXCEPTION 'untrusted server got email'; END IF;
 IF public.pt365_afiliado_pedir_login(c,th,sec) IS DISTINCT FROM c||'@example.invalid' THEN RAISE EXCEPTION 'valid code lookup failed'; END IF;
 IF public.pt365_afiliado_pedir_login(c||'@example.invalid',repeat('1',64),sec) IS NOT NULL THEN RAISE EXCEPTION 'rate limit failed'; END IF;
 IF public.pt365_afiliado_confirmar_login(th,sh,repeat('0',64)) IS NOT NULL THEN RAISE EXCEPTION 'untrusted token accepted'; END IF;
 IF public.pt365_afiliado_confirmar_login(repeat('0',64),sh,sec) IS NOT NULL THEN RAISE EXCEPTION 'wrong token accepted'; END IF;
 res:=public.pt365_afiliado_confirmar_login(th,sh,sec);
 IF res->>'code' IS DISTINCT FROM c THEN RAISE EXCEPTION 'confirm failed'; END IF;
 IF public.pt365_afiliado_confirmar_login(th,repeat('1',64),sec) IS NOT NULL THEN RAISE EXCEPTION 'token replay'; END IF;
 IF public.pt365_afiliado_progresso(c,sess) IS NULL THEN RAISE EXCEPTION 'valid session denied'; END IF;
 IF public.pt365_afiliado_progresso(c||'x',sess) IS NOT NULL THEN RAISE EXCEPTION 'session accessed another code'; END IF;
 IF public.pt365_afiliado_terminar_sessao(sh,repeat('0',64)) IS DISTINCT FROM false THEN RAISE EXCEPTION 'unauthorized revoke'; END IF;
 IF public.pt365_afiliado_terminar_sessao(sh,sec) IS DISTINCT FROM true THEN RAISE EXCEPTION 'logout failed'; END IF;
 IF public.pt365_afiliado_progresso(c,sess) IS NOT NULL THEN RAISE EXCEPTION 'revoked session still valid'; END IF;
 IF public.pt365_afiliado_progresso(c,old_key) IS NULL THEN RAISE EXCEPTION 'existing key broken'; END IF;
 IF has_table_privilege('anon','pt365_private.afiliado_login_config','SELECT') OR has_table_privilege('anon','pt365_private.afiliado_login_pedidos','SELECT') OR has_table_privilege('anon','pt365_private.afiliado_sessoes','SELECT') THEN RAISE EXCEPTION 'private table leaked'; END IF;
END $$;
RESET ROLE;
-- Simulate an expired request and a fresh request looked up by email.
UPDATE pt365_private.afiliado_login_pedidos
SET criado_em=now()-interval '16 minutes'
WHERE token_hash=encode(sha256(convert_to(current_setting('pt365.qa.token'),'UTF8')),'hex');
SET LOCAL ROLE anon;
DO $$ DECLARE c text:=current_setting('pt365.qa.code'); sec text:=current_setting('pt365.qa.secret');
BEGIN
 IF public.pt365_afiliado_pedir_login(c||'@example.invalid',repeat('2',64),sec) IS DISTINCT FROM c||'@example.invalid' THEN RAISE EXCEPTION 'email lookup failed'; END IF;
END $$;
RESET ROLE;
UPDATE pt365_private.afiliado_login_pedidos SET criado_em=now()-interval '16 minutes' WHERE token_hash=repeat('2',64) AND afiliado_id IN (SELECT id FROM public.comercio_local_sugestoes WHERE slug='afiliado-'||current_setting('pt365.qa.code'));
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF public.pt365_afiliado_confirmar_login(repeat('2',64),repeat('3',64),current_setting('pt365.qa.secret')) IS NOT NULL THEN RAISE EXCEPTION 'expired token accepted'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'OK — autenticação, expiração, utilização única, proteção e revogação' AS resultado;
