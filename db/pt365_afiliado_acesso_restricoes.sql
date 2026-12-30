-- Apply only after the new site is live: use the protected registration and contribution RPCs.
ALTER POLICY "Permitir insert publico comercio_local_sugestoes" ON public.comercio_local_sugestoes TO anon,authenticated
WITH CHECK (estado='pendente' AND tipo IN ('loja_tradicional','artesanato','produtos_regionais','restaurante','pastelaria','recurso','comercio','sugestao_comunidade','parceiro_qr_gratis','partilha_qr_pessoal'));
