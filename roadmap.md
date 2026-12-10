# Tarefas

- [x] Preparar SQL de `public.recursos_turisticos` com GRANTs e RLS pública de leitura.
- [x] Adicionar os 18 distritos, 278 concelhos e 4 categorias sem alterar `empresas` ou Stripe.
- [x] Ligar o feed nacional à página inicial, filtros, mapa e detalhes compatíveis.
- [x] Expor coordenadas, duração e concelho na query de roteiros.
- [x] Testar regras, compilação e navegação sem inserir dados fictícios.
- [x] Tabela criada no projeto externo e leitura pública validada.
- [x] Lote de 14 distritos executado pelo utilizador (114 registos ativos na tabela).
- [ ] Confirmar horário/preço dos 27 recursos marcados POR CONFIRMAR — aguarda decisão do utilizador.
- [x] Links de pagamento Stripe de produção (39€, 79€, renovação 29€) em Para Empresas.
- [x] Fotos de capa únicas e coerentes para os 64 locais e os 119 recursos.
- [ ] Ligar portugal365.pt a este projeto — aguarda o utilizador (o domínio está alojado noutro serviço).

## Atualização de dezembro (pedido em 6 áreas)
- [ ] Cores da marca, logótipo em estrela de azulejo e favicon.
- [ ] Página inicial: pesquisa, Distrito/Concelho, Perto de Mim, 3 chips de contexto, 3 intenções, 5 categorias temáticas.
- [ ] Cartões: preço real / Acesso Livre, "Aberto agora", fusão de duplicados, ocultar informação não publicada, pins do mapa.
- [ ] Visitante: Estive Aqui e níveis, recomendações positivas, O Meu Roteiro, Sugerir correção, rotação justa e parceiros próximos.
- [ ] Para Empresas: 3 planos anual/semestral, botões Stripe com `#stripe-placeholder`, regresso do pagamento em `/empresas?pagamento=sucesso`, código FUNDADOR2026 (20 usos, 6 meses), fichas pendentes e alerta Resend com aprovação num clique.
- [ ] SQL para o utilizador executar (planos, recomendações, aprovação, sugestões editoriais).
- [ ] Lote 1 de Comércio Local: 2 fichas reais por concelho (97 concelhos) — pesquisa em curso.
- [ ] Substituir `#stripe-placeholder` pelos 6 links reais — aguarda o utilizador.
