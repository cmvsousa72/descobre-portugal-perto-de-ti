-- Portugal365: créditos fotográficos públicos apenas para imagens publicadas;
-- intervenção editorial por acesso SQL administrativo já existente, sem simular uma sessão de utilizador.
BEGIN;
CREATE TABLE public.pt365_creditos_foto (
  imagem_url text PRIMARY KEY CHECK (imagem_url ~ '^https://[^[:space:]@]+$'),
  autor text NOT NULL CHECK (length(btrim(autor)) BETWEEN 1 AND 300),
  titulo text NOT NULL CHECK (length(btrim(titulo)) BETWEEN 1 AND 500),
  fonte text NOT NULL CHECK (fonte ~ '^https://[^[:space:]@]+$'),
  licenca text NOT NULL CHECK (length(btrim(licenca)) BETWEEN 1 AND 120),
  licenca_url text NOT NULL CHECK (licenca_url ~ '^https://[^[:space:]@]+$')
);
ALTER TABLE public.pt365_creditos_foto ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pt365_creditos_foto FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.pt365_creditos_foto TO anon, authenticated;
CREATE POLICY pt365_creditos_foto_publicados ON public.pt365_creditos_foto FOR SELECT TO anon, authenticated
USING (
 EXISTS (SELECT 1 FROM public.recursos_turisticos r WHERE r.imagem_url=pt365_creditos_foto.imagem_url AND r.estado_funcionamento='ativo' AND r.verificado IS TRUE)
 OR EXISTS (SELECT 1 FROM public.monumentos m WHERE m.imagem_url=pt365_creditos_foto.imagem_url AND m.estado_funcionamento='ativo' AND m.verificado IS TRUE)
 OR EXISTS (SELECT 1 FROM public.miradouros v WHERE v.imagem_url=pt365_creditos_foto.imagem_url AND v.estado_funcionamento='ativo' AND v.verificado IS TRUE)
);
-- Mantém a trilha de auditoria existente: o administrador da aplicação continua identificado por UUID.
-- A curadoria pelo SQL administrativo tem origem própria e não atribui falsamente o ato a essa pessoa.
ALTER TABLE public.pt365_foto_revisoes ADD COLUMN origem_revisao text NOT NULL DEFAULT 'admin_app';
ALTER TABLE public.pt365_foto_revisoes ALTER COLUMN criado_por DROP NOT NULL;
ALTER TABLE public.pt365_foto_revisoes ADD CONSTRAINT pt365_foto_revisoes_actor_check CHECK (
  (origem_revisao='admin_app' AND criado_por IS NOT NULL)
  OR (origem_revisao='editorial_sql' AND criado_por IS NULL)
);
ALTER POLICY pt365_foto_revisoes_admin_insert ON public.pt365_foto_revisoes
WITH CHECK ((SELECT public.pt365_is_admin()) AND criado_por=(SELECT auth.uid()) AND origem_revisao='admin_app');

CREATE SCHEMA pt365_editorial_private;
REVOKE ALL ON SCHEMA pt365_editorial_private FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION pt365_editorial_private.registar_foto_rascunho(
 p_tabela text,p_local_id uuid,p_atual text,p_imagem text,p_autor text,p_titulo text,
 p_fonte text,p_licenca text,p_licenca_url text,p_evidencia text
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $f$
DECLARE atual text; n integer; registo uuid;
BEGIN
 IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'Acesso reservado à sessão SQL administrativa'; END IF;
 IF p_tabela IS NULL OR p_tabela NOT IN ('recursos_turisticos','monumentos','miradouros')
    OR p_local_id IS NULL OR p_imagem IS NULL OR p_imagem !~ '^https://[^[:space:]@]+$'
    OR p_fonte IS NULL OR p_fonte !~ '^https://[^[:space:]@]+$'
    OR p_licenca_url IS NULL OR p_licenca_url !~ '^https://[^[:space:]@]+$'
    OR p_autor IS NULL OR btrim(p_autor)='' OR p_titulo IS NULL OR btrim(p_titulo)=''
    OR p_licenca IS NULL OR btrim(p_licenca)=''
    OR p_evidencia IS NULL OR length(btrim(p_evidencia)) NOT BETWEEN 20 AND 1000
 THEN RAISE EXCEPTION 'Identidade, autoria, licença, fonte e evidência obrigatórias'; END IF;
 EXECUTE format('SELECT imagem_url FROM public.%I WHERE id=$1 AND estado_funcionamento=''pendente_confirmacao'' AND verificado IS FALSE FOR UPDATE',p_tabela)
 INTO atual USING p_local_id;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 OR atual IS DISTINCT FROM p_atual OR p_imagem IS NOT DISTINCT FROM atual THEN RAISE EXCEPTION 'Rascunho mudou ou não existe; não são alteradas fichas publicadas'; END IF;
 INSERT INTO public.pt365_creditos_foto(imagem_url,autor,titulo,fonte,licenca,licenca_url)
 VALUES(p_imagem,p_autor,p_titulo,p_fonte,p_licenca,p_licenca_url)
 ON CONFLICT(imagem_url) DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM public.pt365_creditos_foto c WHERE c.imagem_url=p_imagem AND c.autor=p_autor AND c.titulo=p_titulo AND c.fonte=p_fonte AND c.licenca=p_licenca AND c.licenca_url=p_licenca_url)
 THEN RAISE EXCEPTION 'Já existe crédito divergente para esta fotografia'; END IF;
 EXECUTE format('UPDATE public.%I SET imagem_url=$1,updated_at=now() WHERE id=$2',p_tabela) USING p_imagem,p_local_id;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'Alteração não confirmada'; END IF;
 INSERT INTO public.pt365_foto_revisoes(tabela,local_id,imagem_url,anterior_url,estado,acao,nota,criado_por,origem_revisao)
 VALUES (p_tabela,p_local_id,p_imagem,atual,'validada','substituir',p_evidencia,NULL,'editorial_sql') RETURNING id INTO registo;
 RETURN registo;
END $f$;
REVOKE ALL ON FUNCTION pt365_editorial_private.registar_foto_rascunho(text,uuid,text,text,text,text,text,text,text,text) FROM PUBLIC, anon, authenticated, service_role;
-- Sem SECURITY DEFINER, sem novo token, sem privilégios de escrita no cliente público.
-- A aprovação fotográfica NÃO publica a ficha; a curadoria valida todos os outros critérios primeiro.
COMMIT;
