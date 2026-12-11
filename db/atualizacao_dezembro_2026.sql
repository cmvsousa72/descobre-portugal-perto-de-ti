-- Portugal365 — atualização de dezembro de 2026
-- Executar uma vez no SQL Editor do Supabase. Pode ser repetido sem duplicar nada.
-- 1) novos planos, período, código de fundador e aprovação num clique em public.empresas
-- 2) recomendações positivas dos visitantes
-- 3) sugestões editoriais de Comércio Local (os dados entram com db/comercio_local_lote_1.sql)

BEGIN;

-- 1. EMPRESAS -----------------------------------------------------------------------------
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS periodo text,
  ADD COLUMN IF NOT EXISTS codigo_fundador text,
  ADD COLUMN IF NOT EXISTS token_aprovacao uuid;

ALTER TABLE public.empresas DROP CONSTRAINT IF EXISTS empresas_plano_check;
ALTER TABLE public.empresas ADD CONSTRAINT empresas_plano_check CHECK (
  plano IN ('gratuito', 'profissional', 'destaque',
            'comercio_local', 'operador_turistico', 'multi_experiencia')
);
ALTER TABLE public.empresas DROP CONSTRAINT IF EXISTS empresas_periodo_check;
ALTER TABLE public.empresas ADD CONSTRAINT empresas_periodo_check CHECK (
  periodo IS NULL OR periodo IN ('anual', 'semestral')
);

-- Quantas fichas já usaram um código de fundador (o site só vê o número).
CREATE OR REPLACE FUNCTION public.contar_codigo_fundador(p_codigo text)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::integer FROM public.empresas WHERE codigo_fundador = upper(trim(p_codigo));
$$;

-- Limite de 20 utilizações garantido na base de dados, mesmo com registos em simultâneo.
CREATE OR REPLACE FUNCTION public.limitar_codigo_fundador()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.codigo_fundador IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('codigo_fundador:' || NEW.codigo_fundador));
    IF (SELECT count(*) FROM public.empresas WHERE codigo_fundador = NEW.codigo_fundador) >= 20 THEN
      RAISE EXCEPTION 'Este código já foi usado pelos 20 primeiros negócios.';
    END IF;
  END IF;
  -- Nada fica público sem aprovação, seja qual for o valor enviado.
  NEW.estado := 'pendente';
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS empresas_limitar_codigo_fundador ON public.empresas;
CREATE TRIGGER empresas_limitar_codigo_fundador
  BEFORE INSERT ON public.empresas
  FOR EACH ROW EXECUTE FUNCTION public.limitar_codigo_fundador();

-- Aprovação num clique: só funciona com o token único enviado no email de alerta.
CREATE OR REPLACE FUNCTION public.aprovar_empresa(p_slug text, p_token uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  linhas integer;
BEGIN
  UPDATE public.empresas
     SET estado = 'ativo',
         token_aprovacao = NULL,
         data_expiracao = CASE
           WHEN codigo_fundador IS NOT NULL THEN now() + interval '6 months'
           WHEN periodo = 'semestral' THEN now() + interval '6 months'
           ELSE now() + interval '1 year'
         END
   WHERE slug = p_slug AND token_aprovacao = p_token AND estado = 'pendente';
  GET DIAGNOSTICS linhas = ROW_COUNT;
  RETURN linhas > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.contar_codigo_fundador(text) FROM public;
REVOKE ALL ON FUNCTION public.aprovar_empresa(text, uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.contar_codigo_fundador(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aprovar_empresa(text, uuid) TO anon, authenticated;

-- 2. RECOMENDAÇÕES POSITIVAS ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recomendacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id text NOT NULL CHECK (char_length(local_id) BETWEEN 1 AND 200),
  selo text CHECK (selo IS NULL OR selo IN ('vista', 'familias', 'joia')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recomendacoes_local_idx ON public.recomendacoes (local_id);
ALTER TABLE public.recomendacoes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Visitantes recomendam" ON public.recomendacoes;
CREATE POLICY "Visitantes recomendam" ON public.recomendacoes
  FOR INSERT TO anon, authenticated WITH CHECK (true);
GRANT INSERT ON public.recomendacoes TO anon, authenticated;

-- Só os totais são públicos: contador por local e o selo mais votado.
CREATE OR REPLACE FUNCTION public.contagem_recomendacoes()
RETURNS TABLE (local_id text, total bigint, selo_top text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.local_id,
         count(*) AS total,
         (SELECT s.selo FROM public.recomendacoes s
           WHERE s.local_id = r.local_id AND s.selo IS NOT NULL
           GROUP BY s.selo ORDER BY count(*) DESC, s.selo LIMIT 1) AS selo_top
    FROM public.recomendacoes r
   GROUP BY r.local_id;
$$;
REVOKE ALL ON FUNCTION public.contagem_recomendacoes() FROM public;
GRANT EXECUTE ON FUNCTION public.contagem_recomendacoes() TO anon, authenticated;

-- 3. SUGESTÕES EDITORIAIS DE COMÉRCIO LOCAL ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.comercio_local_sugestoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('restaurante', 'pastelaria', 'artesanato', 'produtos_regionais', 'loja_tradicional')),
  distrito text NOT NULL,
  concelho text NOT NULL,
  morada text,
  latitude double precision,
  longitude double precision,
  descricao_pt text,
  descricao_en text,
  website text,
  fonte text,
  foto_capa text,
  localizacao_aproximada boolean NOT NULL DEFAULT false,
  estado text NOT NULL DEFAULT 'ativo' CHECK (estado IN ('ativo', 'oculto')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.comercio_local_sugestoes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Leitura pública das sugestões ativas" ON public.comercio_local_sugestoes;
CREATE POLICY "Leitura pública das sugestões ativas" ON public.comercio_local_sugestoes
  FOR SELECT TO anon, authenticated USING (estado = 'ativo');
GRANT SELECT ON public.comercio_local_sugestoes TO anon, authenticated;

COMMIT;
