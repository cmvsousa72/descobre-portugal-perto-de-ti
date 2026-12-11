-- Portugal365 — Parques & Crianças, fotografia própria e bónus do Comércio Local Anual
-- Executar uma vez no SQL Editor do Supabase. Pode ser repetido sem duplicar nada.
-- 1) recursos_turisticos aceita as novas categorias e ganha 3 colunas opcionais
-- 2) comercio_local_sugestoes ganha a coluna imagem_url
-- 3) empresas aceita os 18 distritos
-- 4) a aprovação dá 18 meses ao Comércio Local Anual (12 + 6 de oferta)

BEGIN;

-- 1. RECURSOS TURÍSTICOS ------------------------------------------------------------------
-- Novas categorias aceites pelo site (escrever exatamente assim na coluna "categoria"):
--   parques_tematicos · zoos_aquarios · parques_aquaticos · praias · parques_infantis · quintas_pedagogicas
-- Se a tabela tiver uma regra que limita a categoria às 4 antigas, é retirada.
DO $$
DECLARE
  regra record;
BEGIN
  FOR regra IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'public.recursos_turisticos'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%categoria%'
  LOOP
    EXECUTE format('ALTER TABLE public.recursos_turisticos DROP CONSTRAINT %I', regra.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.recursos_turisticos
  ADD COLUMN IF NOT EXISTS acessivel_carrinhos boolean,
  ADD COLUMN IF NOT EXISTS casas_de_banho boolean,
  ADD COLUMN IF NOT EXISTS imagem_url text;

COMMENT ON COLUMN public.recursos_turisticos.acessivel_carrinhos IS
  'true = acessível a carrinhos de bebé; false = não; vazio = desconhecido (não aparece no site).';
COMMENT ON COLUMN public.recursos_turisticos.casas_de_banho IS
  'true = tem casas de banho; false = não tem; vazio = desconhecido (não aparece no site).';
COMMENT ON COLUMN public.recursos_turisticos.imagem_url IS
  'Fotografia real própria (https://...). Sem ela, o site mostra a capa atribuída ou o azulejo Portugal365.';

-- 2. COMÉRCIO LOCAL -----------------------------------------------------------------------
ALTER TABLE public.comercio_local_sugestoes
  ADD COLUMN IF NOT EXISTS imagem_url text;

-- 3. EMPRESAS: os 18 distritos ---------------------------------------------------------------
DO $$
DECLARE
  regra record;
BEGIN
  FOR regra IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'public.empresas'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%distrito%'
  LOOP
    EXECUTE format('ALTER TABLE public.empresas DROP CONSTRAINT %I', regra.conname);
  END LOOP;
END;
$$;

-- 4. APROVAÇÃO: 18 meses no Comércio Local Anual -----------------------------------------------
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
           WHEN plano = 'comercio_local' THEN now() + interval '18 months'
           ELSE now() + interval '1 year'
         END
   WHERE slug = p_slug AND token_aprovacao = p_token AND estado = 'pendente';
  GET DIAGNOSTICS linhas = ROW_COUNT;
  RETURN linhas > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.aprovar_empresa(text, uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.aprovar_empresa(text, uuid) TO anon, authenticated;

COMMIT;

-- Exemplo de um novo registo (substituir pelos dados reais e retirar os "--"):
-- INSERT INTO public.recursos_turisticos
--   (slug, nome, categoria, distrito, concelho, morada, latitude, longitude, descricao, horarios,
--    preco_entrada, duracao_estimada, acessivel_carrinhos, casas_de_banho, website, fonte_oficial,
--    estado_funcionamento, verificado)
-- VALUES
--   ('nome-do-parque-concelho', 'Nome do Parque', 'parques_infantis', 'Distrito', 'Concelho',
--    'Morada', 00.0000, -0.0000, 'Descrição curta.', 'Todos os dias: 09:00 – 19:00',
--    '0', '60', true, true, 'https://...', 'https://...', 'ativo', true);
