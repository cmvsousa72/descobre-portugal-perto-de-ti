# Inventário turístico nacional

Executar `recursos_turisticos.sql` no SQL Editor do projeto externo, uma vez, para criar a nova tabela. O script executa numa transação, não insere recursos nem altera `public.empresas` ou pagamentos.

- `distrito` usa identificadores sem acentos: `aveiro`, `beja`, `braga`, `braganca`, `castelo_branco`, `coimbra`, `evora`, `faro`, `guarda`, `leiria`, `lisboa`, `portalegre`, `porto`, `santarem`, `setubal`, `viana_do_castelo`, `vila_real`, `viseu`.
- `categoria`: `passadicos`, `museus`, `jardins`, `mercados_feiras`.
- `duracao_estimada`: minutos inteiros; latitude, longitude e duração são obrigatórias, sem valores geográficos fictícios por defeito.
- `dias_semana`: 0=domingo até 6=sábado; `NULL` significa desconhecido.
- `preco_entrada`: euros; 0 significa gratuito, `NULL` significa desconhecido.
- Leitura pública com GRANT e RLS; escrita não autorizada a visitantes ou utilizadores comuns.

O feed lê todas as páginas da tabela e preserva os campos originais para futuros roteiros de 4h–5h. Sem a tabela, mantém os locais editoriais existentes. Não existe criação automática de registos ou alteração da tabela ao abrir uma página.

Nomes e descrições provenientes da fonte oficial são preservados, sem traduções inventadas. A interface e os filtros mantêm PT/EN. Como a tabela não inclui fotografias, os recursos usam um símbolo neutro em vez de uma fotografia de outro local.

Após executar o script, confirmar a leitura pública no SQL Editor:

```sql
BEGIN;
SET LOCAL ROLE anon;
SELECT id, slug, latitude, longitude, duracao_estimada, concelho
FROM public.recursos_turisticos
LIMIT 5;
ROLLBACK;
```

Uma tabela vazia devolve zero linhas, sem erro de permissões. A navegação real de um novo recurso só pode ser verificada depois de existir um recurso real na tabela.
## Lote de 14 distritos

`recursos_turisticos_lote_14_distritos.sql` insere 60 recursos (ON CONFLICT (slug) DO UPDATE, pode ser repetido). A tabela real guarda `distrito` com acentos e `preco_entrada`, `duracao_estimada` e `dias_semana` como texto; o site interpreta esses textos. Registos cujo horário ou preço não consta de uma fonte oficial ficam com `verificado = false` e um comentário `POR CONFIRMAR`.

## Atualização de dezembro de 2026

Executar por esta ordem no SQL Editor do Supabase:

1. `atualizacao_dezembro_2026.sql` — novos planos e colunas em `empresas`, limite de 20 usos do código de fundador, aprovação num clique, tabela `recomendacoes` e tabela `comercio_local_sugestoes`.
2. `comercio_local_lote_1.sql` — 194 sugestões editoriais de Comércio Local (2 por concelho). 14 linhas têm o comentário `POR CONFIRMAR: morada`; 18 têm `localizacao_aproximada = true`.


## Parques & Crianças (dezembro de 2026)

`parques_criancas_dezembro_2026.sql` — retira o limite de categorias em `recursos_turisticos`, acrescenta `acessivel_carrinhos`, `casas_de_banho` e `imagem_url`, acrescenta `imagem_url` a `comercio_local_sugestoes`, aceita os 18 distritos em `empresas` e dá 18 meses ao Comércio Local Anual na aprovação. Novas categorias: `parques_tematicos`, `zoos_aquarios`, `parques_aquaticos`, `praias`, `parques_infantis`, `quintas_pedagogicas`. O site funciona sem este ficheiro; sem ele, registos das novas categorias podem ser recusados pela tabela.

## Madeira e Açores (dezembro de 2026)

`madeira_acores_dezembro_2026.sql` — retira o limite da coluna `distrito` em `recursos_turisticos`, `comercio_local_sugestoes` e `empresas`, para aceitarem `madeira` e `acores`. Sem ele, o site já mostra as duas regiões nos filtros, no mapa e no formulário, mas as tabelas podem recusar registos das ilhas; uma ficha de parceiro recusada é gravada com a região antiga e o concelho certo, e o site mostra-a no arquipélago pelo concelho.


## CRM avançado: agenda, marketing e indicadores

A versão final usa `pt365_final_20261230.sql`, que substitui
`pt365_agenda_marketing_proposta.sql` e `pt365_metricas_diarias_proposta.sql`.
Não executar as propostas anteriores depois de instalar a versão final.
A agenda inicia vazia. O marketing conserva todos os registos anteriores.
Métricas anónimas indicativas (não visitantes únicos, reservas ou vendas), com
limites de 60/minuto e 10.000/dia por evento/território. Não são gravados dados identificativos na tabela.
A escrita editorial é exclusiva do administrador autorizado e não aciona o cron de redes sociais.

## Pré-adesões QR e atribuição a afiliados

Executar `pt365_qr_preadesoes_20261230.sql` depois da versão final do CRM.
O utilizador confirma que representa o estabelecimento e autoriza a publicação
do nome comercial, categoria, concelho e QR. A ficha não verificada fica visível
30 dias, com expiração aplicada por RLS; não há cobrança nem renovação automática.
Uma nova ação explícita após expiração pode reativar a ficha; downloads durante
a validade não prolongam o prazo. O mesmo nome (ignorando maiúsculas e espaços)
e concelho não duplicam. Um afiliado ativo, validado pelo código de origem na
primeira criação, não pode ser substituído por downloads posteriores. A imagem
é QR por defeito, com fotografia própria validada através da biblioteca pelo CRM.
A conversão comercial é associada pelo proprietário após confirmar a adesão
ativa/pagamento, sem alterar comissões ou pagamentos existentes.
Contagens indicativas por QR (aberturas, downloads, impressões e partilhas)
sujeitas a limites de recolha. O QR continua a abrir o guia mesmo após expiração.
Sem contactos públicos, imagens enviadas diretamente para armazenamento,
ou dados identificativos de visitantes. Limites de novas ativações:
150/dia e 15/minuto, para proteger a infraestrutura.

## Plano 0 — contactos com prazo de 30 dias

`pt365_plano0_contactos_proposta.sql` é uma proposta para o proprietário da base externa; **não aplicar automaticamente à produção**. Requer o esquema anterior de pré-adesões e as políticas administrativas existentes. Fazer backup, validar primeiro em ambiente isolado e instalar pela via habitual de gestão da base. A interface funciona em modo de compatibilidade enquanto a RPC nova estiver ausente. As funções antigas deixam de reativar a oferta; o identificador, referência e data inicial permanecem intactos. As novas fichas introduzem uma tabela de contactos separada, com consulta direta exclusiva do administrador e projeção pública controlada pelo prazo. Não transferir contactos comerciais antigos automaticamente sem consentimento explícito.

O teste `test_plano0_contactos_transacional.sql` verifica o ciclo novo e substitui as expectativas de reativação e desaparecimento da ficha do teste anterior. O ficheiro `test_plano0_ci_fixture.sql` serve exclusivamente para uma instância PostgreSQL descartável de CI. Nunca correr o fixture na base real.
