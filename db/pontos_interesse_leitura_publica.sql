-- Portugal365 — leitura pública da view unificada (dezembro 2026)
-- Executar uma vez no SQL Editor do Supabase.
--
-- A view public.vw_todos_pontos_interesse junta recursos_turisticos, monumentos e miradouros,
-- mas o site (chave pública) não a consegue ler: as tabelas monumentos e miradouros não dão
-- permissão de leitura ao visitante ("permission denied for table monumentos").
-- Este ficheiro só abre a LEITURA. Ninguém passa a poder escrever, alterar ou apagar.

grant select on public.monumentos to anon, authenticated;
grant select on public.miradouros to anon, authenticated;
grant select on public.vw_todos_pontos_interesse to anon, authenticated;

alter table public.monumentos enable row level security;
alter table public.miradouros enable row level security;

drop policy if exists "Leitura publica de monumentos" on public.monumentos;
create policy "Leitura publica de monumentos" on public.monumentos
  for select to anon, authenticated using (true);

drop policy if exists "Leitura publica de miradouros" on public.miradouros;
create policy "Leitura publica de miradouros" on public.miradouros
  for select to anon, authenticated using (true);

-- Atualiza de imediato o que a API conhece.
notify pgrst, 'reload schema';

-- Verificação: deve devolver o total de pontos de interesse (e não um erro de permissão).
select count(*) as pontos_de_interesse from public.vw_todos_pontos_interesse;
