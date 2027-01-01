-- Portugal365: restrição de leitura pública ao estado ativo e verificado.
-- Não altera dados, contas, pagamentos ou políticas administrativas.
BEGIN;
ALTER POLICY "Leitura pública de miradouros ativos" ON public.miradouros TO anon, authenticated USING (estado_funcionamento = 'ativo' AND verificado IS TRUE);
ALTER POLICY "Leitura publica de monumentos ativos" ON public.monumentos TO anon, authenticated USING (estado_funcionamento = 'ativo' AND verificado IS TRUE);
ALTER POLICY "Leitura pública de monumentos ativos" ON public.monumentos TO anon, authenticated USING (estado_funcionamento = 'ativo' AND verificado IS TRUE);
ALTER POLICY "Leitura publica de recursos ativos" ON public.recursos_turisticos TO anon, authenticated USING (estado_funcionamento = 'ativo' AND verificado IS TRUE);
ALTER POLICY "Leitura publica de recursos turisticos" ON public.recursos_turisticos TO anon, authenticated USING (estado_funcionamento = 'ativo' AND verificado IS TRUE);
ALTER POLICY "Leitura publica recursos_turisticos" ON public.recursos_turisticos TO anon, authenticated USING (estado_funcionamento = 'ativo' AND verificado IS TRUE);
COMMIT;

-- Reversão (apenas se autorizada; repõe também a leitura ampla anterior):
-- ALTER POLICY "Leitura pública de miradouros ativos" ON public.miradouros TO anon, authenticated USING ((estado_funcionamento = 'ativo'::text));
-- ALTER POLICY "Leitura publica de monumentos ativos" ON public.monumentos TO anon, authenticated USING ((estado_funcionamento = 'ativo'::text));
-- ALTER POLICY "Leitura pública de monumentos ativos" ON public.monumentos TO anon, authenticated USING ((estado_funcionamento = 'ativo'::text));
-- ALTER POLICY "Leitura publica de recursos ativos" ON public.recursos_turisticos TO anon, authenticated USING ((estado_funcionamento = 'ativo'::text));
-- ALTER POLICY "Leitura publica de recursos turisticos" ON public.recursos_turisticos TO public USING (true);
-- ALTER POLICY "Leitura publica recursos_turisticos" ON public.recursos_turisticos TO public USING (true);
