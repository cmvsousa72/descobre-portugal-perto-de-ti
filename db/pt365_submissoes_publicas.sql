-- Restore the established registration and contribution forms, without permitting
-- anonymous publication of guide listings, arbitrary affiliate profiles or updates.
ALTER POLICY "Permitir insert publico comercio_local_sugestoes" ON public.comercio_local_sugestoes TO anon,authenticated
WITH CHECK (
  (estado='pendente' AND tipo IN ('loja_tradicional','artesanato','produtos_regionais','restaurante','pastelaria','recurso','comercio','sugestao_comunidade','afiliado_ficha','afiliado_foto','parceiro_qr_gratis','partilha_qr_pessoal'))
  OR (estado='ativo' AND tipo='afiliado_parceiro'
      AND slug ~ '^afiliado-[a-z0-9-]{1,40}$'
      AND fonte ~ '^afiliado-email-sha256:[0-9a-f]{64}$'
      AND descricao_pt = 'Afiliado Portugal365 (ref: ' || substr(slug,10) || ')'
      AND email_contacto IS NULL AND telefone IS NULL AND imagem_url IS NULL AND bio_embaixador IS NULL)
);
ALTER POLICY "public_insert_sugestoes_e_afiliados" ON public.comercio_local_sugestoes TO authenticated
WITH CHECK ((SELECT public.pt365_is_admin()));
GRANT INSERT ON public.comercio_local_sugestoes TO anon,authenticated;
-- An approval on the site remains restricted to the administrator. No public UPDATE granted.
