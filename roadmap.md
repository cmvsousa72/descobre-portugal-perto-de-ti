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
- [x] Para Empresas: 3 planos anual/semestral, regresso em `/empresas?pagamento=sucesso`, fichas pendentes e alerta Resend com aprovação num clique.
- [x] SQL preparado: `db/atualizacao_dezembro_2026.sql` e `db/comercio_local_lote_1.sql` (194 fichas).
- [x] Os dois SQL foram executados pelo utilizador (194 fichas de Comércio Local ativas).
- [x] 6 links reais da Stripe nos botões de subscrição.
- [ ] Testar uma submissão real de ficha e o email de alerta — depois do SQL.
- [x] Fotos de capa para as 194 fichas de Comércio Local (banco de gastronomia e cafés, por hash do slug).
- [ ] Confirmar as 14 moradas POR CONFIRMAR e os 18 pins aproximados do lote de Comércio Local.
- [x] Botão de WhatsApp de suporte removido: contacto só por email.

## Ajustes cirúrgicos (11 dez)
- [x] Cartões de altura uniforme, blocos longos só nos detalhes, azulejo Portugal365 nas fichas sem foto.
- [x] Detalhes e mapa das fichas de Comércio Local com morada, website, coordenadas, Sugerir correção e ativação de ficha.
- [x] Filtro "Parques & Crianças", 6 novas categorias, opções a 25 km e "Sugere em 30s".
- [x] "Gerar Plano à Medida" em O Meu Roteiro, com troca de paragem, rota no Google Maps e partilha com link vivo.
- [x] Para Empresas: só email, oferta paga de 18 meses por 99€ (5,50€/mês) no Comércio Local Anual, nome e concelho pré-preenchidos.
- [x] Código FUNDADOR2026 e ativação gratuita removidos; todos os planos abrem a ficha apenas após pagamento Stripe.
- [x] `sitemap.xml` com todas as fichas e `robots.txt` a apontar para ele.
- [ ] Executar `db/parques_criancas_dezembro_2026.sql` no Supabase — aguarda o utilizador.
- [ ] Inserir os primeiros registos de parques, zoos, praias e parques infantis — aguarda o utilizador.
- [ ] Na Stripe, definir a página de regresso de cada link (`/empresas?pagamento=sucesso&plano=…&periodo=…`) — aguarda o utilizador.
- [x] Madeira e Açores: filtros, detalhe, sitemap, formulário de parceiros (30 concelhos) e três botões de enquadramento no mapa. Falta o dono executar `db/madeira_acores_dezembro_2026.sql` e inserir registos das ilhas.

## Imagens e view unificada (11 dez)
- [x] Banco de 10+ fotos por categoria, escolha por hash do slug e cartões vizinhos sem foto repetida.
- [x] Listagem, contador, detalhes, plano e sitemap a ler `vw_todos_pontos_interesse` (monumentos e miradouros), combinada com Comércio Local.
- [x] `db/pontos_interesse_leitura_publica.sql` executado pelo utilizador: a view é legível (1299 pontos).

## Paginação e bancos por subtipo (12 dez)
- [x] Lista inicial com 24 cartões, "Carregar mais", "A mostrar X de Y locais" e filtros aplicados na base de dados antes da página.
- [x] Bancos de fotos para zoos, parques temáticos, aquáticos, infantis e quintas, e por subtipo de miradouro e monumento (15+ cada).
- [x] Sem fotos repetidas na grelha visível, foto de substituição quando um link falha, etiqueta de subtipo nos cartões.
- [ ] Remover na base de dados os 9 pares de registos duplicados da view (o site junta-os num só cartão) — aguarda o utilizador.

## Sem Unsplash e mapa leve (12 dez)
- [x] Unsplash removido de todo o projeto (bancos de fotos, fichas antigas do guia, capa por omissão das empresas).
- [x] Cartões e detalhes só com a `imagem_url` da view; sem foto, gradiente com ícone da categoria.
- [x] Mapa Interativo a ler `vw_mapa_pontos_interesse`, com agrupamento de marcadores.
- [ ] Corrigir na base de dados os 822 endereços Wikimedia sem tamanho e as fotos de locais errados — aguarda o utilizador.
- [ ] Decidir o destino das 64 fichas antigas do guia, agora sem foto no topo da lista — aguarda resposta do utilizador.

## Páginas de distrito, concelho e local (12 dez)
- [x] Rotas `/distrito/:slug`, `/concelho/:slug` e `/local/:slug` ligadas às views `vw_seo_distritos`, `vw_seo_concelhos` e `vw_todos_pontos_interesse`, com meta tags dinâmicas, blocos de 24 e links dos 20 distritos no rodapé.

## Roteiro e sugestões da comunidade (12 dez)
- [x] Página `/roteiro` ("O Meu Roteiro"): organizar os locais guardados por dias ou por proximidade (latitude/longitude) e partilhar por link.
- [x] Botão "Sugerir um Local" no menu e no rodapé, com formulário público que insere em `public.sugestoes_comunidade` (estado 'pendente').

- [ ] Apagar os registos TESTE de sugestões e confirmar o alerta por email — leitura e eliminação não disponíveis com a chave pública.

## Links dos distritos (26 dez)
- [x] Confirmar os 20 links do rodapé, páginas dedicadas, concelhos e paginação, com fallback das regiões autónomas.


## Correções técnicas de Empresas, Afiliados e Kit QR
- [x] Restaurar `empresas.index.tsx` ao commit `ed11164`, alterando apenas o título português do Kit QR.
- [x] Links de afiliado com `URL` e `searchParams`; testes de links e planos: 21 passaram.
- [ ] Confirmar gravação real e reabertura por email/código — aguarda o desbloqueio da compilação e verificação das permissões da tabela externa.
- [ ] Validar QR e fotografia incorporados no navegador e impressão A5/A6/A7 — o módulo CRM ausente impede carregar o código interativo.
- [ ] Build sem erros — aguarda o ficheiro original `src/lib/crm-curadoria.ts`, ausente do projeto e do histórico disponível.

## Capa do Chalé (2 jan 2027)
- [x] Guardar a fotografia autorizada e preparar SQL da capa para as duas fichas existentes, sem duplicados.
- [ ] Carregar a foto entregue em `fotos-oficiais/recursos_turisticos` e executar `capa-chale-armacao-de-pera.sql` no Supabase externo — aguarda o proprietário; não há sessão administrativa disponível. A URL de Assets no domínio personalizado devolve 404, por isso o SQL usa o bucket já existente.
- [x] Corrigir os erros de compilação existentes; plataforma confirmou build OK.
