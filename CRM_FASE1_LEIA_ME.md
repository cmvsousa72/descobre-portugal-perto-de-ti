# Portugal365 — CRM / CMS fase 1 (proposta)

**Estado: código desenvolvido e reconciliado com main de 29/12/2026, para revisão em branch. Não publicado.**
Não executar os SQL na produção sem rever a versão mais recente do GitHub e
validar em ambiente de teste. A base de dados real foi consultada exclusivamente
em leitura. Não se alteraram tabelas, ficheiros, contas, fotos ou registos em produção.

## Entregáveis desta fase

- Novo separador CRM Comercial: municípios, empresas e parceiros; contacto,
  proposta, estado, próxima ação, data de seguimento e notas; pesquisa e métricas
  de oportunidades. Valores são de propostas, não receita recebida.
- Novo separador Editor do site: título e subtítulo da homepage, cinco idiomas
  (PT/EN necessários, outros opcionais), pré-visualização desktop/telemóvel,
  gravar rascunho, descartar, publicar e histórico de publicações.
  Restaurar uma versão carrega-a no editor; a publicação necessita de nova ação.
  O visual público original permanece quando não há uma edição publicada.
- A autorização dos novos módulos depende do UUID da conta administradora
  existente, verificado por função SQL SECURITY INVOKER; RLS nos novos dados.
- Consulta de empresas corrigida para criado_em; carregamento dos locais sem
  teto fixo de 3.000, com ordem estável; aviso de carregamento parcial; preservada
  a correção de CSV que já existe em main; endereços do mapa corrigidos no código.
- SQL novo isolado, sem alteração das tabelas anteriores.
- O reforço de permissões das tabelas anteriores deve ser tratado separadamente,
  em revisão privada, sem alterar as funcionalidades públicas.
- Testes unitários de conteúdo escritos, ainda não executados.

## O que falta

A versão atual do código-fonte no GitHub pode diferir do ZIP fornecido.
O código deverá ser testado numa branch de teste, não copiado diretamente
para main. Não foi possível executar Vitest porque o ZIP não inclui as dependências
e o ambiente não tem Vitest instalado.

O painel de marketing existente precisa de adaptação aos campos reais (legendas,
plataformas, estado, agendamento e local). Ainda não foram ajustadas as suas
permissões. O editor desta fase cobre somente os textos da área hero, não todas
as páginas, menus, rodapé, fotografias, preços ou configurações comerciais.

As políticas existentes devem ser revistas separadamente.
A presença de URL de imagem não confirma a autenticidade da fotografia.

## Sequência proposta de integração

1. Ligar GitHub ao ChatGPT, confirmar o repositório, e criar branch de teste baseada
   no código atual. Confirmar identidade da conta administradora e schema de produção.
2. Rever o SQL da fase 1 e testar numa base de dados de teste, com os testes de RLS:
   anon sem acesso a CRM/runs/histórico; utilizador autenticado não-admin sem acesso;
   proprietário com acesso; apenas o conteúdo publicado visível a visitantes.
3. Testar build e suite Vitest na branch. Confirmar site público, mapa, QR,
   afiliados, empresas, SEO, mobile, idiomas, rascunho, publicação e restaurar.
4. Submeter para aprovação antes de alterar a produção.
5. Apenas depois de aprovação e backup, aplicar o schema novo antes do código
   (os novos módulos só funcionam com as novas tabelas e autorização RLS). Publicar pela
   integração GitHub/Vercel. Validar também rollback da versão do frontend.
6. Rever e testar a segurança das tabelas já existentes isoladamente.
   Só alterar depois de validação e aprovação.

Esta branch não substitui a versão publicada; aguarda revisão e testes.
