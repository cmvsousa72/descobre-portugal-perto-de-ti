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
- [x] Cores da marca, logótipo em estrela de azulejo e favicon.
- [x] Página inicial: pesquisa, Distrito/Concelho, Perto de Mim, chips de contexto, intenções e 5 categorias temáticas.
- [x] Cartões: preço real / Acesso Livre, "Aberto agora", fusão de duplicados, informação não publicada oculta, pins do mapa.
- [x] Visitante: Estive Aqui e níveis, recomendações positivas, O Meu Roteiro, Sugerir correção, rotação justa e parceiros próximos.
- [x] Para Empresas: 3 planos anual/semestral, botões `#stripe-placeholder`, regresso em `/empresas?pagamento=sucesso`, código FUNDADOR2026, fichas pendentes e alerta Resend com aprovação num clique.
- [x] SQL preparado: `db/atualizacao_dezembro_2026.sql` e `db/comercio_local_lote_1.sql` (194 fichas).
- [ ] Executar os dois SQL no Supabase — aguarda o utilizador.
- [ ] Substituir `#stripe-placeholder` pelos 6 links reais — aguarda o utilizador.
- [ ] Testar uma submissão real de ficha e o email de alerta — depois do SQL.
- [ ] Fotos de capa para as 194 fichas de Comércio Local (hoje sem foto).
- [ ] Confirmar as 14 moradas POR CONFIRMAR e os 18 pins aproximados do lote de Comércio Local.
- [ ] Número real de WhatsApp em Para Empresas (ainda `351910000000`).
