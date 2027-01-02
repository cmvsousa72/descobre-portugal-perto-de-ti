BEGIN;
-- Reuse the existing CRM: prospects entered here are the same opportunities the administrator sees.
ALTER TABLE public.pt365_crm_oportunidades
 ADD COLUMN afiliado_id uuid REFERENCES public.comercio_local_sugestoes(id) ON DELETE SET NULL,
 ADD COLUMN morada_comercial text NOT NULL DEFAULT '',
 ADD COLUMN local_lat double precision,
 ADD COLUMN local_lng double precision,
 ADD CONSTRAINT pt365_crm_local_coords CHECK ((local_lat IS NULL AND local_lng IS NULL) OR
 (local_lat IS NOT NULL AND local_lng IS NOT NULL AND local_lat BETWEEN -90 AND 90 AND local_lng BETWEEN -180 AND 180));
CREATE INDEX pt365_crm_por_afiliado ON public.pt365_crm_oportunidades(afiliado_id,atualizado_em DESC) WHERE afiliado_id IS NOT NULL;
-- The existing authenticated-admin RLS policy remains unchanged.
CREATE TABLE pt365_private.afiliado_documentos (
 tipo text PRIMARY KEY CHECK(tipo IN ('guia','apresentacao')),
 conteudo text NOT NULL CHECK(length(conteudo)<=1500000 AND conteudo LIKE 'JVBERi0%'),
 atualizado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE pt365_private.afiliado_documentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pt365_private.afiliado_documentos FROM PUBLIC,anon,authenticated;
-- Preserve actual paid amounts without exposing them on public company rows or retroactively estimating them.
CREATE TABLE pt365_private.afiliado_comissao_liquidacoes (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 empresa_id uuid UNIQUE REFERENCES public.empresas(id) ON DELETE SET NULL,
 afiliado_id uuid REFERENCES public.comercio_local_sugestoes(id) ON DELETE SET NULL,
 empresa_nome text NOT NULL,
 valor numeric(12,2) NOT NULL CHECK(valor>0),
 pago_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pt365_comissao_por_afiliado ON pt365_private.afiliado_comissao_liquidacoes(afiliado_id);
ALTER TABLE pt365_private.afiliado_comissao_liquidacoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pt365_private.afiliado_comissao_liquidacoes FROM PUBLIC,anon,authenticated;

-- The cabinet requires the existing 12-hour passwordless session; a public ref or initial registration key alone is insufficient.
CREATE FUNCTION pt365_private.afiliado_gabinete_autenticado(p_code text,p_chave text) RETURNS uuid
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT a FROM pt365_private.afiliado_autenticado(p_code,p_chave) AS a
 WHERE EXISTS(SELECT 1 FROM pt365_private.afiliado_sessoes s WHERE s.afiliado_id=a AND s.expira_em>now()
 AND s.chave_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_chave,'UTF8')),'hex'))
 $$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_gabinete_autenticado(text,text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION pt365_private.afiliado_gabinete(p_code text,p_chave text) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE v_id uuid:=pt365_private.afiliado_gabinete_autenticado(p_code,p_chave);
 BEGIN
  IF v_id IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
   'contactos',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'entidade',entidade,'concelho',concelho,'contacto',contacto,'email',email,'telefone',telefone,'estado',estado,'proxima_acao',proxima_acao,'data_seguimento',data_seguimento,'notas',notas,'morada_comercial',morada_comercial,'local_lat',local_lat,'local_lng',local_lng,'atualizado_em',atualizado_em) ORDER BY atualizado_em DESC) FROM public.pt365_crm_oportunidades WHERE afiliado_id=v_id),'[]'::jsonb),
   'qrs',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'nome',nome,'categoria',categoria,'area',area,'criado_em',criado_em,'expira_em',expira_em,'oculto',oculto) ORDER BY criado_em DESC) FROM public.pt365_qr_parceiros WHERE afiliado_ref=p_code),'[]'::jsonb),
   'empresas',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'nome',nome,'slug',slug,'estado',estado,'plano',plano,'periodo',periodo,'data_expiracao',data_expiracao,'codigo_fundador',codigo_fundador,'ativado_em',pt365_ativado_em) ORDER BY criado_em DESC)
    FROM public.empresas WHERE lower(trim(regexp_replace(regexp_replace(trim(coalesce(codigo_fundador,'')),'\[PAGO\]','','gi'),'^ref:','','i')))=p_code AND slug NOT IN ('passeios-teste-algarve','passeios-teste-algarve-b51p')),'[]'::jsonb),
   'liquidacoes',coalesce((SELECT jsonb_agg(jsonb_build_object('empresa_id',empresa_id,'empresa_nome',empresa_nome,'valor',valor,'pago_em',pago_em) ORDER BY pago_em DESC) FROM pt365_private.afiliado_comissao_liquidacoes WHERE afiliado_id=v_id),'[]'::jsonb),
   'documentos',coalesce((SELECT jsonb_agg(jsonb_build_object('tipo',tipo,'atualizado_em',atualizado_em)) FROM pt365_private.afiliado_documentos),'[]'::jsonb)
  );
 END $$;
CREATE FUNCTION pt365_private.afiliado_contacto_guardar(p_code text,p_chave text,p_id uuid,p_dados jsonb) RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 DECLARE v_id uuid:=pt365_private.afiliado_gabinete_autenticado(p_code,p_chave); v_contacto uuid; v_nome text:=trim(coalesce(p_dados->>'entidade','')); v_estado text:=p_dados->>'estado'; v_lat double precision; v_lng double precision; v_data date;
 BEGIN
 IF v_id IS NULL OR length(v_nome) NOT BETWEEN 1 AND 160 OR coalesce(v_estado,'') NOT IN ('identificado','contactado','reuniao','proposta','negociacao','ganho','perdido') THEN RETURN NULL; END IF;
 IF length(coalesce(p_dados->>'concelho',''))>120 OR length(coalesce(p_dados->>'contacto',''))>120 OR length(coalesce(p_dados->>'email',''))>160 OR length(coalesce(p_dados->>'telefone',''))>40 OR length(coalesce(p_dados->>'proxima_acao',''))>240 OR length(coalesce(p_dados->>'notas',''))>3000 OR length(coalesce(p_dados->>'morada_comercial',''))>240 THEN RETURN NULL; END IF;
 v_lat:=(p_dados->>'local_lat')::double precision; v_lng:=(p_dados->>'local_lng')::double precision; v_data:=nullif(p_dados->>'data_seguimento','')::date;
 IF (v_lat IS NULL) IS DISTINCT FROM (v_lng IS NULL) OR (v_lat IS NOT NULL AND NOT (v_lat BETWEEN -90 AND 90 AND v_lng BETWEEN -180 AND 180)) THEN RETURN NULL; END IF;
 IF p_id IS NULL THEN
  INSERT INTO public.pt365_crm_oportunidades(entidade,tipo,concelho,contacto,email,telefone,estado,valor,proxima_acao,data_seguimento,notas,afiliado_id,morada_comercial,local_lat,local_lng)
   VALUES(v_nome,'empresa',trim(coalesce(p_dados->>'concelho','')),trim(coalesce(p_dados->>'contacto','')),trim(coalesce(p_dados->>'email','')),trim(coalesce(p_dados->>'telefone','')),v_estado,0,trim(coalesce(p_dados->>'proxima_acao','')),v_data,coalesce(p_dados->>'notas',''),v_id,trim(coalesce(p_dados->>'morada_comercial','')),v_lat,v_lng) RETURNING id INTO v_contacto;
 ELSE
  UPDATE public.pt365_crm_oportunidades SET entidade=v_nome,concelho=trim(coalesce(p_dados->>'concelho','')),contacto=trim(coalesce(p_dados->>'contacto','')),email=trim(coalesce(p_dados->>'email','')),telefone=trim(coalesce(p_dados->>'telefone','')),estado=v_estado,proxima_acao=trim(coalesce(p_dados->>'proxima_acao','')),data_seguimento=v_data,notas=coalesce(p_dados->>'notas',''),morada_comercial=trim(coalesce(p_dados->>'morada_comercial','')),local_lat=v_lat,local_lng=v_lng,atualizado_em=now()
   WHERE id=p_id AND afiliado_id=v_id AND tipo='empresa' AND atualizado_em=(p_dados->>'atualizado_em')::timestamptz RETURNING id INTO v_contacto;
 END IF;
 RETURN v_contacto;
 EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RETURN NULL;
 END $$;
CREATE FUNCTION pt365_private.afiliado_documento(p_code text,p_chave text,p_tipo text) RETURNS text
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT conteudo FROM pt365_private.afiliado_documentos WHERE tipo=p_tipo AND pt365_private.afiliado_gabinete_autenticado(p_code,p_chave) IS NOT NULL
 $$;
CREATE FUNCTION pt365_private.afiliado_docs_guardar(p_guia text,p_apresentacao text) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.pt365_is_admin(),false) THEN RETURN false; END IF;
  IF coalesce(length(p_guia),0) NOT BETWEEN 8 AND 1500000 OR coalesce(length(p_apresentacao),0) NOT BETWEEN 8 AND 1500000 OR p_guia NOT LIKE 'JVBERi0%' OR p_apresentacao NOT LIKE 'JVBERi0%' THEN RETURN false; END IF;
  IF substring(pg_catalog.decode(p_guia,'base64') FROM 1 FOR 5)<>pg_catalog.convert_to('%PDF-','UTF8') OR substring(pg_catalog.decode(p_apresentacao,'base64') FROM 1 FOR 5)<>pg_catalog.convert_to('%PDF-','UTF8') THEN RETURN false; END IF;
  INSERT INTO pt365_private.afiliado_documentos(tipo,conteudo) VALUES('guia',p_guia),('apresentacao',p_apresentacao)
  ON CONFLICT(tipo) DO UPDATE SET conteudo=excluded.conteudo,atualizado_em=now();
  RETURN true;
 EXCEPTION WHEN invalid_parameter_value THEN RETURN false;
 END $$;
CREATE FUNCTION pt365_private.afiliado_docs_estado() RETURNS jsonb
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN auth.uid() IS NOT NULL AND public.pt365_is_admin() THEN coalesce((SELECT jsonb_agg(jsonb_build_object('tipo',tipo,'atualizado_em',atualizado_em)) FROM pt365_private.afiliado_documentos),'[]'::jsonb) ELSE NULL END
 $$;
CREATE FUNCTION pt365_private.afiliado_docs_email(p_segredo text) RETURNS jsonb
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN pt365_private.login_server_valido(p_segredo) THEN (SELECT jsonb_object_agg(tipo,conteudo) FROM pt365_private.afiliado_documentos) ELSE NULL END
 $$;
CREATE FUNCTION pt365_private.afiliado_comissao_registar(p_id uuid,p_codigo_anterior text,p_valor numeric) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 DECLARE e public.empresas%ROWTYPE; v_code text; v_af uuid;
 BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.pt365_is_admin(),false) OR p_valor IS NULL OR p_valor<=0 OR p_valor>100000 OR p_valor<>round(p_valor,2) THEN RETURN false; END IF;
  SELECT * INTO e FROM public.empresas WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR e.codigo_fundador IS DISTINCT FROM p_codigo_anterior OR e.codigo_fundador ILIKE '%[PAGO]%' OR e.estado<>'ativo' OR (e.data_expiracao IS NOT NULL AND e.data_expiracao<=now()) OR e.slug IN ('passeios-teste-algarve','passeios-teste-algarve-b51p') OR e.plano NOT IN ('comercio_local','operador_turistico','multi_experiencia','profissional','destaque') THEN RETURN false; END IF;
  v_code:=lower(trim(regexp_replace(trim(e.codigo_fundador),'^ref:','','i')));
  SELECT id INTO v_af FROM public.comercio_local_sugestoes WHERE slug='afiliado-'||v_code AND tipo='afiliado_parceiro' AND estado='ativo';
  IF v_af IS NULL THEN RETURN false; END IF;
  INSERT INTO pt365_private.afiliado_comissao_liquidacoes(empresa_id,afiliado_id,empresa_nome,valor) VALUES(e.id,v_af,e.nome,p_valor) ON CONFLICT(empresa_id) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.empresas SET codigo_fundador=v_code||' [PAGO]' WHERE id=e.id;
  RETURN true;
 END $$;
-- Public wrappers are invoker-only. Private functions explicitly validate either the existing
-- affiliate session, an authenticated administrator, or the pre-existing trusted server secret.
REVOKE ALL ON FUNCTION pt365_private.afiliado_gabinete(text,text),pt365_private.afiliado_contacto_guardar(text,text,uuid,jsonb),pt365_private.afiliado_documento(text,text,text),pt365_private.afiliado_docs_email(text),pt365_private.afiliado_docs_guardar(text,text),pt365_private.afiliado_docs_estado(),pt365_private.afiliado_comissao_registar(uuid,text,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_gabinete(text,text),pt365_private.afiliado_contacto_guardar(text,text,uuid,jsonb),pt365_private.afiliado_documento(text,text,text),pt365_private.afiliado_docs_email(text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_docs_guardar(text,text),pt365_private.afiliado_docs_estado(),pt365_private.afiliado_comissao_registar(uuid,text,numeric) TO authenticated;
CREATE FUNCTION public.pt365_afiliado_gabinete(p_code text,p_chave text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_gabinete(p_code,p_chave) $$;
CREATE FUNCTION public.pt365_afiliado_contacto_guardar(p_code text,p_chave text,p_id uuid,p_dados jsonb) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_contacto_guardar(p_code,p_chave,p_id,p_dados) $$;
CREATE FUNCTION public.pt365_afiliado_documento(p_code text,p_chave text,p_tipo text) RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_documento(p_code,p_chave,p_tipo) $$;
CREATE FUNCTION public.pt365_afiliado_docs_email(p_segredo text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_docs_email(p_segredo) $$;
CREATE FUNCTION public.pt365_afiliado_docs_guardar(p_guia text,p_apresentacao text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_docs_guardar(p_guia,p_apresentacao) $$;
CREATE FUNCTION public.pt365_afiliado_docs_estado() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_docs_estado() $$;
CREATE FUNCTION public.pt365_afiliado_comissao_registar(p_id uuid,p_codigo_anterior text,p_valor numeric) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT pt365_private.afiliado_comissao_registar(p_id,p_codigo_anterior,p_valor) $$;
REVOKE ALL ON FUNCTION public.pt365_afiliado_gabinete(text,text),public.pt365_afiliado_contacto_guardar(text,text,uuid,jsonb),public.pt365_afiliado_documento(text,text,text),public.pt365_afiliado_docs_email(text),public.pt365_afiliado_docs_guardar(text,text),public.pt365_afiliado_docs_estado(),public.pt365_afiliado_comissao_registar(uuid,text,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_gabinete(text,text),public.pt365_afiliado_contacto_guardar(text,text,uuid,jsonb),public.pt365_afiliado_documento(text,text,text),public.pt365_afiliado_docs_email(text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_docs_guardar(text,text),public.pt365_afiliado_docs_estado(),public.pt365_afiliado_comissao_registar(uuid,text,numeric) TO authenticated;
COMMIT;
