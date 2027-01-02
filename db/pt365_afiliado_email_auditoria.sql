-- Persistent, private email audit. No email address, message, token or plaintext credential is stored here.
BEGIN;
CREATE TABLE pt365_private.afiliado_email_eventos (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 afiliado_id uuid NOT NULL REFERENCES public.comercio_local_sugestoes(id) ON DELETE CASCADE,
 tipo text NOT NULL CHECK (tipo IN ('boas_vindas','aviso_empresa','acesso','acompanhamento')),
 estado text NOT NULL CHECK (estado IN ('em_envio','aceite','nao_confirmado','desconhecido')),
 modo text CHECK (modo IN ('afiliado','embaixador')),
 criado_em timestamptz NOT NULL DEFAULT now(),
 terminado_em timestamptz,
 login_hash text UNIQUE CHECK (login_hash ~ '^[0-9a-f]{64}$'),
 confirmado_em timestamptz
);
ALTER TABLE pt365_private.afiliado_email_eventos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pt365_private.afiliado_email_eventos FROM PUBLIC,anon,authenticated;
CREATE INDEX afiliado_email_eventos_historico ON pt365_private.afiliado_email_eventos(afiliado_id,tipo,criado_em DESC);
-- A follow-up can never be sent twice accidentally, including concurrent clicks.
CREATE UNIQUE INDEX afiliado_email_acompanhamento_unico ON pt365_private.afiliado_email_eventos(afiliado_id)
 WHERE tipo='acompanhamento';
-- Historical requests confirm token creation only, not email acceptance.
INSERT INTO pt365_private.afiliado_email_eventos(afiliado_id,tipo,estado,criado_em,login_hash,confirmado_em)
 SELECT afiliado_id,'acesso','desconhecido',criado_em,token_hash,utilizado_em FROM pt365_private.afiliado_login_pedidos;
CREATE FUNCTION pt365_private.afiliado_email_confirmar_acesso() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 BEGIN
  IF NEW.utilizado_em IS NOT NULL AND OLD.utilizado_em IS NULL THEN
   UPDATE pt365_private.afiliado_email_eventos SET confirmado_em=NEW.utilizado_em WHERE login_hash=NEW.token_hash;
  END IF;
  RETURN NEW;
 END $$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_email_confirmar_acesso() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER afiliado_email_acesso_confirmado AFTER UPDATE OF utilizado_em ON pt365_private.afiliado_login_pedidos
 FOR EACH ROW EXECUTE FUNCTION pt365_private.afiliado_email_confirmar_acesso();

CREATE FUNCTION pt365_private.afiliado_email_iniciar(p_query text,p_tipo text,p_modo text,p_login_hash text,p_segredo text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 DECLARE v_id uuid; v_email text; v_nome text; v_local text; v_code text; v_evento uuid; v_query text:=lower(trim(p_query));
 BEGIN
  IF NOT pt365_private.login_server_valido(p_segredo) OR coalesce(p_tipo,'') NOT IN ('boas_vindas','aviso_empresa','acesso','acompanhamento')
    OR coalesce(p_modo,'') NOT IN ('afiliado','embaixador') OR coalesce(length(v_query),0) NOT BETWEEN 2 AND 160 THEN RETURN NULL; END IF;
  SELECT a.id,c.email,a.nome,a.concelho,regexp_replace(a.slug,'^afiliado-','') INTO v_id,v_email,v_nome,v_local,v_code
   FROM public.comercio_local_sugestoes a JOIN pt365_private.afiliado_contactos c ON c.afiliado_id=a.id
   WHERE a.tipo='afiliado_parceiro' AND a.estado='ativo' AND
    ((position('@' IN v_query)>0 AND lower(c.email)=v_query) OR (position('@' IN v_query)=0 AND a.slug='afiliado-'||regexp_replace(v_query,'^afiliado-',''))) LIMIT 1;
  IF v_id IS NULL THEN RETURN NULL; END IF;
  IF p_login_hash IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pt365_private.afiliado_login_pedidos WHERE token_hash=p_login_hash AND afiliado_id=v_id) THEN RETURN NULL; END IF;
  IF p_tipo='acompanhamento' AND (p_login_hash IS NOT NULL OR p_modo<>'afiliado') THEN RETURN NULL; END IF;
  -- Email events for registration and login can be recorded only by the existing trusted server.
  -- For a follow-up, the server additionally verifies the administrator's session before this call.
  INSERT INTO pt365_private.afiliado_email_eventos(afiliado_id,tipo,estado,modo,login_hash)
   VALUES(v_id,p_tipo,'em_envio',p_modo,p_login_hash) ON CONFLICT DO NOTHING RETURNING id INTO v_evento;
  IF v_evento IS NULL THEN RETURN NULL; END IF;
  IF p_tipo='acompanhamento' THEN RETURN jsonb_build_object('id',v_evento,'email',v_email,'nome',v_nome,'localidade',v_local,'code',v_code); END IF;
  RETURN jsonb_build_object('id',v_evento);
 END $$;
CREATE FUNCTION pt365_private.afiliado_email_terminar(p_id uuid,p_aceite boolean,p_segredo text) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 BEGIN
  IF NOT pt365_private.login_server_valido(p_segredo) OR p_aceite IS NULL THEN RETURN false; END IF;
  UPDATE pt365_private.afiliado_email_eventos SET estado=CASE WHEN p_aceite THEN 'aceite' ELSE 'nao_confirmado' END,terminado_em=now()
   WHERE id=p_id AND estado='em_envio';
  RETURN FOUND;
 END $$;
-- Read only one row for each affiliate, no recipient or login hash exposed.
CREATE FUNCTION pt365_private.afiliado_email_resumo() RETURNS jsonb
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN NOT coalesce(public.pt365_is_admin(),false) THEN NULL ELSE coalesce((
  SELECT jsonb_agg(jsonb_build_object('id',a.id,'boas_vindas',w.estado,'aviso_empresa',n.estado,
    'acesso',l.estado,'acompanhamento',f.estado,'acompanhamento_em',f.criado_em,'confirmado_em',c.confirmado_em,'modo',w.modo))
   FROM public.comercio_local_sugestoes a
   LEFT JOIN LATERAL (SELECT estado,modo FROM pt365_private.afiliado_email_eventos WHERE afiliado_id=a.id AND tipo='boas_vindas' ORDER BY criado_em DESC LIMIT 1) w ON true
   LEFT JOIN LATERAL (SELECT estado FROM pt365_private.afiliado_email_eventos WHERE afiliado_id=a.id AND tipo='aviso_empresa' ORDER BY criado_em DESC LIMIT 1) n ON true
   LEFT JOIN LATERAL (SELECT estado FROM pt365_private.afiliado_email_eventos WHERE afiliado_id=a.id AND tipo='acesso' ORDER BY criado_em DESC LIMIT 1) l ON true
   LEFT JOIN LATERAL (SELECT estado,criado_em FROM pt365_private.afiliado_email_eventos WHERE afiliado_id=a.id AND tipo='acompanhamento' ORDER BY criado_em DESC LIMIT 1) f ON true
   LEFT JOIN LATERAL (SELECT max(confirmado_em) AS confirmado_em FROM pt365_private.afiliado_email_eventos WHERE afiliado_id=a.id) c ON true
   WHERE a.tipo='afiliado_parceiro'
 ),'[]'::jsonb) END
 $$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_email_iniciar(text,text,text,text,text),pt365_private.afiliado_email_terminar(uuid,boolean,text),pt365_private.afiliado_email_resumo() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_email_iniciar(text,text,text,text,text),pt365_private.afiliado_email_terminar(uuid,boolean,text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_email_resumo() TO authenticated;
CREATE FUNCTION public.pt365_afiliado_email_iniciar(p_query text,p_tipo text,p_modo text,p_login_hash text,p_segredo text) RETURNS jsonb
 LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_email_iniciar(p_query,p_tipo,p_modo,p_login_hash,p_segredo) $$;
CREATE FUNCTION public.pt365_afiliado_email_terminar(p_id uuid,p_aceite boolean,p_segredo text) RETURNS boolean
 LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_email_terminar(p_id,p_aceite,p_segredo) $$;
CREATE FUNCTION public.pt365_afiliado_email_resumo() RETURNS jsonb
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_email_resumo() $$;
REVOKE ALL ON FUNCTION public.pt365_afiliado_email_iniciar(text,text,text,text,text),public.pt365_afiliado_email_terminar(uuid,boolean,text),public.pt365_afiliado_email_resumo() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_email_iniciar(text,text,text,text,text),public.pt365_afiliado_email_terminar(uuid,boolean,text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_email_resumo() TO authenticated;
COMMIT;