# Portugal365 — fecho operacional

- O código de recomendação continua público e não é uma credencial. Registo gera uma chave privada de 256 bits, mostrada uma vez e nunca guardada no armazenamento do navegador. A base de dados guarda apenas a sua impressão SHA-256 numa tabela privada. Nenhum novo serviço de autenticação ou pagamento.
- O acesso ao painel e as contribuições exigem essa chave. O progresso inclui as contribuições pendentes e conta todas as aprovadas. A edição autónoma exige cinco aprovadas, perfil ativo e chave válida.
- A recuperação é feita pelo administrador na curadoria, após verificar a identidade e o contacto privado. A reposição invalida a chave antiga imediatamente. Os afiliados anteriores têm de receber uma chave nova; não se altera o seu código público nem se elimina o registo.
- O contacto email antigo foi movido para uma tabela privada e substituído na coluna pública por uma impressão SHA-256; novos contatos também são privados. O registo não prova a titularidade da caixa de correio: a recuperação deve confirmar a identidade pelo contacto registado.
- A aprovação de contribuições não publica rascunhos automaticamente. Guardar campanhas verifica a resposta da base de dados, sem falsos sucessos.
- SQL: `db/pt365_afiliado_acesso.sql`, seguido de `db/pt365_afiliado_acesso_restricoes.sql` após publicar a interface. Testes: `db/test_afiliado_acesso_transacional.sql` (ROLLBACK). O relatório anterior de fotografia permanece em `CRM_CURADORIA_REVISAO.md`.
- A auditoria técnica não comprova a identidade visual de todas as fotografias. A verificação manual continua a ser necessária. Os testes SQL não substituem o teste do navegador com sessão administrativa real.
