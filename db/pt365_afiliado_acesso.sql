-- Separate the public referral from a private 256-bit access key. No email or paid auth dependency.
CREATE SCHEMA IF NOT EXISTS pt365_private;
REVOKE ALL ON SCHEMA pt365_private FROM PUBLIC;
GRANT USAGE ON SCHEMA pt365_private TO anon,authenticated;
CREATE TABLE IF NOT EXISTS pt365_private.afiliado_acessos (
  afiliado_id uuid PRIMARY KEY REFERENCES public.comercio_local_sugestoes(id) ON DELETE CASCADE,
  chave_hash text NOT NULL CHECK (chave_hash ~ '^[0-9a-f]{64}$'),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE pt365_private.afiliado_acessos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pt365_private.afiliado_acessos FROM PUBLIC,anon,authenticated;

CREATE TABLE IF NOT EXISTS pt365_private.afiliado_contactos (
  afiliado_id uuid PRIMARY KEY REFERENCES public.comercio_local_sugestoes(id) ON DELETE CASCADE,
  email text NOT NULL
);
ALTER TABLE pt365_private.afiliado_contactos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pt365_private.afiliado_contactos FROM PUBLIC,anon,authenticated;
-- Historic email values were stored in the publicly readable source column.
INSERT INTO pt365_private.afiliado_contactos(afiliado_id,email)
 SELECT id,lower(trim(fonte)) FROM public.comercio_local_sugestoes WHERE tipo='afiliado_parceiro' AND fonte ~ '^[^@[:space:]]+@[^@[:space:]]+$' ON CONFLICT DO NOTHING;
UPDATE public.comercio_local_sugestoes a SET fonte='afiliado-email-sha256:'||pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(c.email,'UTF8')),'hex')
 FROM pt365_private.afiliado_contactos c WHERE a.id=c.afiliado_id AND a.tipo='afiliado_parceiro' AND a.fonte ~ '^[^@[:space:]]+@[^@[:space:]]+$';

CREATE OR REPLACE FUNCTION pt365_private.registar_afiliado(p_code text,p_nome text,p_local text,p_distrito text,p_email text,p_chave_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id uuid; p_email_hash text;
BEGIN
 IF p_email IS NULL OR length(p_email)>160 OR lower(trim(p_email)) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN RETURN false; END IF;
 p_email_hash:='afiliado-email-sha256:'||pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(trim(p_email)),'UTF8')),'hex');
 IF p_code IS NULL OR p_code !~ '^[a-z0-9-]{2,40}$' OR p_email_hash IS NULL OR p_email_hash !~ '^afiliado-email-sha256:[0-9a-f]{64}$' OR p_chave_hash IS NULL OR p_chave_hash !~ '^[0-9a-f]{64}$' OR length(trim(coalesce(p_nome,''))) NOT BETWEEN 2 AND 120 OR length(coalesce(p_local,'')) > 100 OR length(coalesce(p_distrito,'')) NOT BETWEEN 1 AND 100 THEN RETURN false; END IF;
 -- Serialize signups for a given email fingerprint; never replace any existing secret.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_email_hash,0));
 IF EXISTS(SELECT 1 FROM public.comercio_local_sugestoes WHERE tipo='afiliado_parceiro' AND fonte=p_email_hash) THEN RETURN false; END IF;
 INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,pais,descricao_pt,fonte,estado)
 VALUES ('afiliado-'||p_code,trim(p_nome),'afiliado_parceiro',p_distrito,coalesce(nullif(trim(p_local),''),'Portugal'),'Portugal','Afiliado Portugal365 (ref: '||p_code||')',p_email_hash,'ativo') RETURNING id INTO v_id;
 INSERT INTO pt365_private.afiliado_acessos(afiliado_id,chave_hash) VALUES(v_id,p_chave_hash);
 INSERT INTO pt365_private.afiliado_contactos(afiliado_id,email) VALUES(v_id,lower(trim(p_email)));
 RETURN true;
EXCEPTION WHEN unique_violation THEN RETURN false;
END $$;

CREATE OR REPLACE FUNCTION pt365_private.afiliado_autenticado(p_code text,p_chave text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT a.id FROM public.comercio_local_sugestoes a JOIN pt365_private.afiliado_acessos s ON s.afiliado_id=a.id
 WHERE a.slug='afiliado-'||p_code AND a.tipo='afiliado_parceiro' AND a.estado='ativo' AND p_code ~ '^[a-z0-9-]{2,80}$' AND p_chave ~ '^[0-9a-f]{64}$'
 AND s.chave_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_chave,'UTF8')),'hex')
$$;

CREATE OR REPLACE FUNCTION pt365_private.afiliado_progresso(p_code text,p_chave text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id uuid; v_total bigint; v_items jsonb; v_profile jsonb;
BEGIN
 v_id:=pt365_private.afiliado_autenticado(p_code,p_chave);
 IF v_id IS NULL THEN RETURN NULL; END IF;
 SELECT count(*) INTO v_total FROM public.comercio_local_sugestoes WHERE fonte='afiliado-ref:'||p_code AND tipo IN ('afiliado_foto','afiliado_ficha') AND estado IN ('aprovado','ativo');
 SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) INTO v_items FROM (SELECT slug,nome AS titulo,concelho AS localidade,estado,tipo FROM public.comercio_local_sugestoes WHERE fonte='afiliado-ref:'||p_code AND tipo IN ('afiliado_foto','afiliado_ficha') ORDER BY created_at DESC LIMIT 50) t;
 SELECT jsonb_build_object('nome',nome,'localidade',concelho,'pais',coalesce(pais,'Portugal'),'imagemUrl',coalesce(imagem_url,''),'bio',coalesce(bio_embaixador,'')) INTO v_profile FROM public.comercio_local_sugestoes WHERE id=v_id;
 RETURN jsonb_build_object('approvedCount',v_total,'contributions',v_items,'profile',v_profile);
END $$;

CREATE OR REPLACE FUNCTION pt365_private.afiliado_guardar_perfil(p_code text,p_chave text,p_nome text,p_pais text,p_bio text,p_imagem text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id uuid;
BEGIN
 v_id:=pt365_private.afiliado_autenticado(p_code,p_chave);
 IF v_id IS NULL OR length(trim(coalesce(p_nome,''))) NOT BETWEEN 2 AND 120 OR length(trim(coalesce(p_pais,''))) NOT BETWEEN 2 AND 80 OR length(coalesce(p_bio,''))>400 OR length(coalesce(p_imagem,''))>500 OR (coalesce(p_imagem,'')<>'' AND p_imagem !~ '^https://[^[:space:]]+$') THEN RETURN false; END IF;
 IF (SELECT count(*) FROM public.comercio_local_sugestoes WHERE fonte='afiliado-ref:'||p_code AND tipo IN ('afiliado_foto','afiliado_ficha') AND estado IN ('aprovado','ativo'))<5 THEN RETURN false; END IF;
 UPDATE public.comercio_local_sugestoes SET nome=trim(p_nome),pais=trim(p_pais),bio_embaixador=nullif(trim(p_bio),''),imagem_url=nullif(trim(p_imagem),'') WHERE id=v_id AND estado='ativo';
 RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION pt365_private.afiliado_contribuir(p_code text,p_chave text,p_titulo text,p_local text,p_distrito text,p_tipo text,p_desc text,p_imagem text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id uuid;
BEGIN
 v_id:=pt365_private.afiliado_autenticado(p_code,p_chave);
 IF v_id IS NULL OR p_tipo NOT IN ('afiliado_ficha','afiliado_foto') OR p_tipo IS NULL OR length(trim(coalesce(p_titulo,''))) NOT BETWEEN 2 AND 140 OR length(trim(coalesce(p_local,''))) NOT BETWEEN 2 AND 100 OR length(coalesce(p_distrito,'')) NOT BETWEEN 1 AND 100 OR length(coalesce(p_desc,''))>600 OR length(coalesce(p_imagem,''))>500 OR (coalesce(p_imagem,'')<>'' AND p_imagem !~ '^https://[^[:space:]]+$') OR (p_tipo='afiliado_foto' AND coalesce(p_imagem,'')='') THEN RETURN false; END IF;
 INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,descricao_pt,imagem_url,fonte,estado)
 VALUES('contrib-'||pg_catalog.gen_random_uuid()::text,trim(p_titulo),p_tipo,p_distrito,trim(p_local),coalesce(nullif(trim(p_desc),''),'Contribuição do afiliado '||p_code),nullif(trim(p_imagem),''),'afiliado-ref:'||p_code,'pendente');
 RETURN true;
END $$;

CREATE OR REPLACE FUNCTION pt365_private.afiliado_repor_chave(p_id uuid,p_chave_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT coalesce(public.pt365_is_admin(),false) THEN RETURN false; END IF;
 IF p_chave_hash IS NULL OR p_chave_hash !~ '^[0-9a-f]{64}$' OR NOT EXISTS(SELECT 1 FROM public.comercio_local_sugestoes WHERE id=p_id AND tipo='afiliado_parceiro') THEN RETURN false; END IF;
 INSERT INTO pt365_private.afiliado_acessos(afiliado_id,chave_hash) VALUES(p_id,p_chave_hash) ON CONFLICT(afiliado_id) DO UPDATE SET chave_hash=excluded.chave_hash,atualizado_em=now();
 RETURN true;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA pt365_private FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.registar_afiliado(text,text,text,text,text,text),pt365_private.afiliado_progresso(text,text),pt365_private.afiliado_guardar_perfil(text,text,text,text,text,text),pt365_private.afiliado_contribuir(text,text,text,text,text,text,text,text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_repor_chave(uuid,text) TO authenticated;

-- Exposed invoker-only wrappers; privileged code stays out of the API schema.
CREATE OR REPLACE FUNCTION public.pt365_afiliado_registar(p_code text,p_nome text,p_local text,p_distrito text,p_email text,p_chave_hash text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.registar_afiliado(p_code,p_nome,p_local,p_distrito,p_email,p_chave_hash) $$;
CREATE OR REPLACE FUNCTION public.pt365_afiliado_progresso(p_code text,p_chave text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_progresso(p_code,p_chave) $$;
CREATE OR REPLACE FUNCTION public.pt365_afiliado_guardar_perfil(p_code text,p_chave text,p_nome text,p_pais text,p_bio text,p_imagem text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_guardar_perfil(p_code,p_chave,p_nome,p_pais,p_bio,p_imagem) $$;
CREATE OR REPLACE FUNCTION public.pt365_afiliado_contribuir(p_code text,p_chave text,p_titulo text,p_local text,p_distrito text,p_tipo text,p_desc text,p_imagem text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_contribuir(p_code,p_chave,p_titulo,p_local,p_distrito,p_tipo,p_desc,p_imagem) $$;
CREATE OR REPLACE FUNCTION public.pt365_afiliado_repor_chave(p_id uuid,p_chave_hash text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_repor_chave(p_id,p_chave_hash) $$;
REVOKE ALL ON FUNCTION public.pt365_afiliado_registar(text,text,text,text,text,text),public.pt365_afiliado_progresso(text,text),public.pt365_afiliado_guardar_perfil(text,text,text,text,text,text),public.pt365_afiliado_contribuir(text,text,text,text,text,text,text,text),public.pt365_afiliado_repor_chave(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_registar(text,text,text,text,text,text),public.pt365_afiliado_progresso(text,text),public.pt365_afiliado_guardar_perfil(text,text,text,text,text,text),public.pt365_afiliado_contribuir(text,text,text,text,text,text,text,text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_repor_chave(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION pt365_private.afiliado_contacto(p_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT email FROM pt365_private.afiliado_contactos WHERE afiliado_id=p_id AND public.pt365_is_admin() $$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_contacto(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_contacto(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.pt365_afiliado_contacto(p_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_contacto(p_id) $$;
REVOKE ALL ON FUNCTION public.pt365_afiliado_contacto(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_contacto(uuid) TO authenticated;
