# Curadoria Portugal365 — revisão de fotografias e CRM (30/12/2026)

- **Fila de revisão**: decisão editorial persistente e separada do teste de carregamento do navegador; pesquisa por nome/concelho sem acentos; URL inválido, repetido e falha técnica são sinais, não prova de fotografia incorreta.
- **Fichas**: lê tabelas originais incluindo rascunhos/inativos; abre cada registo pela tabela e identificador; campos reais, sem fotografia editável neste editor. Para fotografias usa a fila dedicada.
- **Fotografias**: substituição com pré-visualização e confirmação de identidade/licença, histórico privado, deteção de alterações concorrentes e reposição da imagem anterior. Não elimina ficheiros. Uma marcação incorreta é revisão editorial, não invisibilidade automática.
- **Empresas e afiliados**: gravações verificam resposta da base de dados; desativação preserva os registos; contribuição de ficha pode gerar um rascunho pendente, sem importar automaticamente fotografias.
- **Submissões públicas**: estados/tipos restritos, sem acesso público de atualização. O perfil de embaixador continua a exigir um mecanismo separado de autenticação para uma edição autónoma segura.

SQL externo: `db/pt365_foto_revisoes.sql` e `db/pt365_submissoes_publicas.sql`. Testes transacionais: `db/test_curadoria_transacional.sql`, `db/test_submissoes_transacional.sql`, `db/test_crm_modulos_transacional.sql`. Executados com rollback e sem criar dados permanentes. Testes locais independentes de pacotes: `node --test scripts/test-crm-core.mjs`.

O ambiente preview não altera registos reais. Os testes SQL cobrem as regras de base de dados; os botões com gravação real exigem uma sessão de administrador, e só devem ser confirmados com dados autorizados. Não se usa IA paga nem se afirma que todas as imagens correspondem ao local.
