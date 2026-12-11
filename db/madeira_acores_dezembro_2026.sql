-- Portugal365 — Madeira e Açores
-- Executar uma vez no SQL Editor do Supabase. Pode ser repetido sem problema. Não insere nem altera dados.
-- Retira a regra que limita a coluna "distrito" aos 18 distritos do Continente, para as três
-- tabelas aceitarem também:  madeira  ·  acores
--
-- Concelhos (escrever exatamente assim na coluna "concelho"):
--   madeira: Calheta, Câmara de Lobos, Funchal, Machico, Ponta do Sol, Porto Moniz, Porto Santo,
--            Ribeira Brava, Santa Cruz, Santana, São Vicente
--   acores:  Angra do Heroísmo, Calheta (São Jorge), Corvo, Horta, Lagoa (Açores), Lajes das Flores,
--            Lajes do Pico, Madalena, Nordeste, Ponta Delgada, Povoação, Praia da Vitória,
--            Ribeira Grande, Santa Cruz da Graciosa, Santa Cruz das Flores, São Roque do Pico,
--            Velas, Vila do Porto, Vila Franca do Campo
--   (nos Açores, "Lagoa" e "Calheta" também são aceites: o site acrescenta o parêntesis.)

BEGIN;

DO $$
DECLARE
  tabela text;
  regra record;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['recursos_turisticos', 'comercio_local_sugestoes', 'empresas'] LOOP
    IF to_regclass('public.' || tabela) IS NULL THEN
      CONTINUE;
    END IF;
    FOR regra IN
      SELECT conname FROM pg_constraint
       WHERE conrelid = to_regclass('public.' || tabela)
         AND contype = 'c'
         AND pg_get_constraintdef(oid) ILIKE '%distrito%'
    LOOP
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', tabela, regra.conname);
    END LOOP;
  END LOOP;
END;
$$;

COMMIT;
