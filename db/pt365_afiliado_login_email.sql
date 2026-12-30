-- Passwordless links: private hashes only, single-use 15 minute links and 12 hour sessions.
-- Configure the server secret hash through the owner-only connection, never commit it.
BEGIN;
CREATE TABLE pt365_private.afiliado_login_config (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  segredo_hash text NOT NULL CHECK (segredo_hash ~ '^[0-9a-f]{64}$')
);
CREATE TABLE pt365_private.afiliado_login_pedidos (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  afiliado_id uuid NOT NULL REFERENCES public.comercio_local_sugestoes(id) ON DELETE CASCADE,
  contacto_hash text NOT NULL CHECK (contacto_hash ~ '^[0-9a-f]{64}$'),
  criado_em timestamptz NOT NULL DEFAULT now(),
  utilizado_em timestamptz
);
CREATE INDEX pt365_afiliado_login_pedidos_por_afiliado ON pt365_private.afiliado_login_pedidos(afiliado_id,criado_em);
CREATE INDEX pt365_afiliado_login_pedidos_por_data ON pt365_private.afiliado_login_pedidos(criado_em);
CREATE TABLE pt365_private.afiliado_sessoes (
  chave_hash text PRIMARY KEY CHECK (chave_hash ~ '^[0-9a-f]{64}$'),
  afiliado_id uuid NOT NULL REFERENCES public.comercio_local_sugestoes(id) ON DELETE CASCADE,
  criado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz NOT NULL DEFAULT (now()+interval '12 hours')
);
CREATE INDEX pt365_afiliado_sessoes_por_expiracao ON pt365_private.afiliado_sessoes(expira_em);
ALTER TABLE pt365_private.afiliado_login_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE pt365_private.afiliado_login_pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pt365_private.afiliado_sessoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pt365_private.afiliado_login_config,pt365_private.afiliado_login_pedidos,pt365_private.afiliado_sessoes FROM PUBLIC,anon,authenticated;

CREATE FUNCTION pt365_private.login_server_valido(p_segredo text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(p_segredo ~ '^[0-9a-f]{64}$',false) AND EXISTS (
 SELECT 1 FROM pt365_private.afiliado_login_config WHERE segredo_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_segredo,'UTF8')),'hex'))
$$;
REVOKE ALL ON FUNCTION pt365_private.login_server_valido(text) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION pt365_private.afiliado_autenticado(p_code text,p_chave text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT a.id FROM public.comercio_local_sugestoes a
 WHERE a.slug='afiliado-'||p_code AND a.tipo='afiliado_parceiro' AND a.estado='ativo' AND p_code ~ '^[a-z0-9-]{2,80}$' AND p_chave ~ '^[0-9a-f]{64}$'
 AND (
 EXISTS(SELECT 1 FROM pt365_private.afiliado_acessos k WHERE k.afiliado_id=a.id AND k.chave_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_chave,'UTF8')),'hex'))
 OR EXISTS(SELECT 1 FROM pt365_private.afiliado_sessoes s WHERE s.afiliado_id=a.id AND s.chave_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_chave,'UTF8')),'hex') AND s.expira_em>now()
 AND s.criado_em>=coalesce((SELECT k.atualizado_em FROM pt365_private.afiliado_acessos k WHERE k.afiliado_id=a.id),'-infinity'::timestamptz))
 )
$$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_autenticado(text,text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION pt365_private.afiliado_pedir_login(p_query text,p_token_hash text,p_segredo text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id uuid; v_email text; v_query text:=lower(trim(p_query));
BEGIN
 IF NOT pt365_private.login_server_valido(p_segredo) OR coalesce(length(v_query),0) NOT BETWEEN 2 AND 160 OR coalesce(p_token_hash,'') !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 SELECT a.id,c.email INTO v_id,v_email FROM public.comercio_local_sugestoes a JOIN pt365_private.afiliado_contactos c ON c.afiliado_id=a.id
 WHERE a.tipo='afiliado_parceiro' AND a.estado='ativo'
 AND ((position('@' IN v_query)>0 AND lower(c.email)=v_query) OR (position('@' IN v_query)=0 AND a.slug='afiliado-'||regexp_replace(v_query,'^afiliado-','')))
 LIMIT 1;
 IF v_id IS NULL OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN RETURN NULL; END IF;
 -- Serialise request generation: throttle both individual accounts and aggregate mail volume.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pt365-login-mail',0));
 IF EXISTS(SELECT 1 FROM pt365_private.afiliado_login_pedidos WHERE afiliado_id=v_id AND criado_em>now()-interval '2 minutes')
 OR (SELECT count(*) FROM pt365_private.afiliado_login_pedidos WHERE afiliado_id=v_id AND criado_em>now()-interval '1 hour')>=5
 OR (SELECT count(*) FROM pt365_private.afiliado_login_pedidos WHERE criado_em>now()-interval '1 hour')>=100 THEN RETURN NULL; END IF;
 DELETE FROM pt365_private.afiliado_login_pedidos WHERE criado_em<now()-interval '24 hours';
 DELETE FROM pt365_private.afiliado_sessoes WHERE expira_em<now();
 INSERT INTO pt365_private.afiliado_login_pedidos(token_hash,afiliado_id,contacto_hash) VALUES(p_token_hash,v_id,pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(v_email),'UTF8')),'hex'));
 RETURN v_email;
END $$;
CREATE FUNCTION pt365_private.afiliado_confirmar_login(p_token_hash text,p_sessao_hash text,p_segredo text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE pedido pt365_private.afiliado_login_pedidos; v_perfil jsonb;
BEGIN
 IF NOT pt365_private.login_server_valido(p_segredo) OR coalesce(p_token_hash,'') !~ '^[0-9a-f]{64}$' OR coalesce(p_sessao_hash,'') !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 SELECT * INTO pedido FROM pt365_private.afiliado_login_pedidos WHERE token_hash=p_token_hash AND utilizado_em IS NULL AND criado_em>now()-interval '15 minutes' FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('code',regexp_replace(a.slug,'^afiliado-',''),'nome',a.nome,'localidade',a.concelho) INTO v_perfil
 FROM public.comercio_local_sugestoes a JOIN pt365_private.afiliado_contactos c ON c.afiliado_id=a.id
 WHERE a.id=pedido.afiliado_id AND a.tipo='afiliado_parceiro' AND a.estado='ativo'
 AND pedido.contacto_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(c.email),'UTF8')),'hex')
 AND pedido.criado_em>=coalesce((SELECT k.atualizado_em FROM pt365_private.afiliado_acessos k WHERE k.afiliado_id=a.id),'-infinity'::timestamptz);
 IF v_perfil IS NULL THEN RETURN NULL; END IF;
 UPDATE pt365_private.afiliado_login_pedidos SET utilizado_em=now() WHERE token_hash=p_token_hash;
 INSERT INTO pt365_private.afiliado_sessoes(chave_hash,afiliado_id) VALUES(p_sessao_hash,pedido.afiliado_id);
 RETURN v_perfil;
END $$;
CREATE FUNCTION pt365_private.afiliado_terminar_sessao(p_sessao_hash text,p_segredo text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pt365_private.login_server_valido(p_segredo) OR coalesce(p_sessao_hash,'') !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
 DELETE FROM pt365_private.afiliado_sessoes WHERE chave_hash=p_sessao_hash;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_pedir_login(text,text,text),pt365_private.afiliado_confirmar_login(text,text,text),pt365_private.afiliado_terminar_sessao(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_pedir_login(text,text,text),pt365_private.afiliado_confirmar_login(text,text,text),pt365_private.afiliado_terminar_sessao(text,text) TO anon,authenticated;
CREATE FUNCTION public.pt365_afiliado_pedir_login(p_query text,p_token_hash text,p_segredo text) RETURNS text LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_pedir_login(p_query,p_token_hash,p_segredo) $$;
CREATE FUNCTION public.pt365_afiliado_confirmar_login(p_token_hash text,p_sessao_hash text,p_segredo text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_confirmar_login(p_token_hash,p_sessao_hash,p_segredo) $$;
CREATE FUNCTION public.pt365_afiliado_terminar_sessao(p_sessao_hash text,p_segredo text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_terminar_sessao(p_sessao_hash,p_segredo) $$;
REVOKE ALL ON FUNCTION public.pt365_afiliado_pedir_login(text,text,text),public.pt365_afiliado_confirmar_login(text,text,text),public.pt365_afiliado_terminar_sessao(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_pedir_login(text,text,text),public.pt365_afiliado_confirmar_login(text,text,text),public.pt365_afiliado_terminar_sessao(text,text) TO anon,authenticated;
COMMIT;
