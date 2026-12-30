-- PROPOSTA PARA REVISÃO E TESTE. Não executada na produção.
-- Usar o projeto externo; não altera tabelas ou registos preexistentes.
BEGIN;

-- A conta já utilizada pela configuração administrativa existente.
-- Relacionar a autorização com o UUID imutável, não com metadados editáveis.
DO $$
DECLARE admin_id uuid;
BEGIN
  SELECT id INTO STRICT admin_id
  FROM auth.users WHERE lower(email) = 'geral@portugal365.pt';
  EXECUTE format(
    'CREATE FUNCTION public.pt365_is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '''' AS %L',
    format('SELECT coalesce((SELECT auth.uid()) = %L::uuid, false)', admin_id::text)
  );
END $$;
REVOKE ALL ON FUNCTION public.pt365_is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_is_admin() TO authenticated;

CREATE TABLE public.pt365_crm_oportunidades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entidade text NOT NULL CHECK (char_length(btrim(entidade)) BETWEEN 1 AND 160),
  tipo text NOT NULL CHECK (tipo IN ('municipio','empresa','parceiro')),
  concelho text NOT NULL DEFAULT '',
  contacto text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  telefone text NOT NULL DEFAULT '',
  estado text NOT NULL DEFAULT 'identificado'
    CHECK (estado IN ('identificado','contactado','reuniao','proposta','negociacao','ganho','perdido')),
  valor numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor >= 0),
  proxima_acao text NOT NULL DEFAULT '',
  data_seguimento date,
  notas text NOT NULL DEFAULT '',
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pt365_crm_seguimento_idx ON public.pt365_crm_oportunidades (data_seguimento)
  WHERE data_seguimento IS NOT NULL;
ALTER TABLE public.pt365_crm_oportunidades ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pt365_crm_oportunidades FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pt365_crm_oportunidades TO authenticated;
CREATE POLICY pt365_crm_admin ON public.pt365_crm_oportunidades
  FOR ALL TO authenticated USING ((SELECT public.pt365_is_admin()))
  WITH CHECK ((SELECT public.pt365_is_admin()));

-- Os rascunhos e o historial não são públicos. Apenas a versão em vigor é pública.
CREATE TABLE public.pt365_cms_rascunhos (
  chave text PRIMARY KEY CHECK (chave = 'home_hero'),
  conteudo jsonb NOT NULL CHECK (jsonb_typeof(conteudo) = 'object' AND octet_length(conteudo::text) <= 12000),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.pt365_cms_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave text NOT NULL CHECK (chave = 'home_hero'),
  conteudo jsonb NOT NULL CHECK (jsonb_typeof(conteudo) = 'object' AND octet_length(conteudo::text) <= 12000),
  publicado_em timestamptz NOT NULL DEFAULT now(),
  publicado_por uuid NOT NULL DEFAULT auth.uid()
);
CREATE INDEX pt365_cms_historico_idx ON public.pt365_cms_historico (chave, publicado_em DESC);
CREATE TABLE public.pt365_cms_publicado (
  chave text PRIMARY KEY CHECK (chave = 'home_hero'),
  conteudo jsonb NOT NULL CHECK (jsonb_typeof(conteudo) = 'object' AND octet_length(conteudo::text) <= 12000),
  publicado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pt365_cms_rascunhos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pt365_cms_historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pt365_cms_publicado ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pt365_cms_rascunhos, public.pt365_cms_historico, public.pt365_cms_publicado FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pt365_cms_rascunhos TO authenticated;
GRANT SELECT, INSERT ON public.pt365_cms_historico TO authenticated;
GRANT SELECT ON public.pt365_cms_publicado TO anon, authenticated;
GRANT INSERT, UPDATE ON public.pt365_cms_publicado TO authenticated;

CREATE POLICY pt365_cms_rascunho_admin ON public.pt365_cms_rascunhos
  FOR ALL TO authenticated USING ((SELECT public.pt365_is_admin()))
  WITH CHECK ((SELECT public.pt365_is_admin()));
CREATE POLICY pt365_cms_historico_admin_select ON public.pt365_cms_historico FOR SELECT TO authenticated
  USING ((SELECT public.pt365_is_admin()));
CREATE POLICY pt365_cms_historico_admin_insert ON public.pt365_cms_historico FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.pt365_is_admin()) AND publicado_por = (SELECT auth.uid()));
CREATE POLICY pt365_cms_public_read ON public.pt365_cms_publicado FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY pt365_cms_admin_insert ON public.pt365_cms_publicado FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.pt365_is_admin()));
CREATE POLICY pt365_cms_admin_update ON public.pt365_cms_publicado FOR UPDATE TO authenticated
  USING ((SELECT public.pt365_is_admin())) WITH CHECK ((SELECT public.pt365_is_admin()));

-- Publicação atómica: histórico + versão pública + remoção do rascunho correspondente.
CREATE FUNCTION public.pt365_publicar_home(p_conteudo jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'Sem autorização'; END IF;
  IF p_conteudo IS NULL OR jsonb_typeof(p_conteudo) <> 'object'
    OR jsonb_typeof(p_conteudo->'titulo') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_conteudo->'subtitulo') IS DISTINCT FROM 'object'
    OR coalesce(char_length(btrim(p_conteudo->'titulo'->>'pt')),0) NOT BETWEEN 1 AND 180
    OR coalesce(char_length(btrim(p_conteudo->'titulo'->>'en')),0) NOT BETWEEN 1 AND 180
    OR coalesce(char_length(btrim(p_conteudo->'subtitulo'->>'pt')),0) NOT BETWEEN 1 AND 500
    OR coalesce(char_length(btrim(p_conteudo->'subtitulo'->>'en')),0) NOT BETWEEN 1 AND 500
    THEN RAISE EXCEPTION 'Conteúdo inválido';
  END IF;
  INSERT INTO public.pt365_cms_historico (chave,conteudo) VALUES ('home_hero',p_conteudo);
  INSERT INTO public.pt365_cms_publicado (chave,conteudo) VALUES ('home_hero',p_conteudo)
    ON CONFLICT (chave) DO UPDATE SET conteudo=excluded.conteudo, publicado_em=now();
  DELETE FROM public.pt365_cms_rascunhos WHERE chave='home_hero' AND conteudo=p_conteudo;
END $$;
REVOKE ALL ON FUNCTION public.pt365_publicar_home(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_publicar_home(jsonb) TO authenticated;
COMMIT;
