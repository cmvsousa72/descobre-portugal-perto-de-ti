-- Curadoria: histórico editorial privado, append-only. Não altera fichas existentes ao instalar.
CREATE TABLE public.pt365_foto_revisoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela text NOT NULL CHECK (tabela IN ('recursos_turisticos','monumentos','miradouros')),
  local_id uuid NOT NULL,
  imagem_url text,
  anterior_url text,
  estado text NOT NULL CHECK (estado IN ('validada','incorreta','por_rever')),
  acao text NOT NULL CHECK (acao IN ('validar','incorreta','reabrir','substituir','repor')),
  nota text NOT NULL DEFAULT '' CHECK (char_length(nota) <= 1000),
  criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  criado_por uuid NOT NULL DEFAULT auth.uid()
);
CREATE INDEX pt365_foto_revisoes_local_idx ON public.pt365_foto_revisoes(tabela, local_id, criado_em DESC, id DESC);
ALTER TABLE public.pt365_foto_revisoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pt365_foto_revisoes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.pt365_foto_revisoes TO authenticated;
CREATE POLICY pt365_foto_revisoes_admin_read ON public.pt365_foto_revisoes FOR SELECT TO authenticated
  USING ((SELECT public.pt365_is_admin()));
CREATE POLICY pt365_foto_revisoes_admin_insert ON public.pt365_foto_revisoes FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.pt365_is_admin()) AND criado_por = (SELECT auth.uid()));
-- SECURITY INVOKER preserves all existing catalogue write policies. A change and its log
-- commit together; the exact original table/id/photo must still match.
CREATE FUNCTION public.pt365_rever_foto(p_tabela text,p_local_id uuid,p_atual text,p_nova text,p_acao text,p_nota text DEFAULT '')
RETURNS public.pt365_foto_revisoes
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE atual text; estado_novo text; resultado public.pt365_foto_revisoes; n integer;
BEGIN
  IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'Sem autorização'; END IF;
  IF p_tabela IS NULL OR p_tabela NOT IN ('recursos_turisticos','monumentos','miradouros')
    OR p_local_id IS NULL OR p_acao IS NULL OR p_acao NOT IN ('validar','incorreta','reabrir','substituir','repor')
    OR char_length(coalesce(p_nota,'')) > 1000 THEN RAISE EXCEPTION 'Pedido inválido'; END IF;
  EXECUTE format('SELECT imagem_url FROM public.%I WHERE id = $1 FOR UPDATE',p_tabela) INTO atual USING p_local_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 OR atual IS DISTINCT FROM p_atual THEN RAISE EXCEPTION 'A ficha mudou. Sincroniza antes de continuar.'; END IF;
  IF p_acao IN ('validar','substituir') AND (p_nova IS NULL OR p_nova !~* '^https://[^[:space:]@]+') THEN
    RAISE EXCEPTION 'É necessário um endereço HTTPS válido'; END IF;
  IF p_acao IN ('validar','incorreta','reabrir') AND p_nova IS DISTINCT FROM atual THEN RAISE EXCEPTION 'Uma revisão não altera a fotografia'; END IF;
  IF p_acao = 'substituir' AND p_nova IS NOT DISTINCT FROM atual THEN RAISE EXCEPTION 'Seleciona uma fotografia diferente'; END IF;
  IF p_acao = 'repor' AND NOT EXISTS (SELECT 1 FROM public.pt365_foto_revisoes
    WHERE tabela=p_tabela AND local_id=p_local_id AND acao IN ('substituir','repor')
      AND anterior_url IS NOT DISTINCT FROM p_nova AND imagem_url IS NOT DISTINCT FROM atual)
    THEN RAISE EXCEPTION 'A versão anterior não consta do histórico'; END IF;
  IF p_acao IN ('substituir','repor') THEN
    EXECUTE format('UPDATE public.%I SET imagem_url=$1 WHERE id=$2',p_tabela) USING p_nova,p_local_id;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN RAISE EXCEPTION 'Não foi possível aplicar a alteração'; END IF;
  END IF;
  estado_novo := CASE WHEN p_acao IN ('validar','substituir') THEN 'validada' WHEN p_acao='incorreta' THEN 'incorreta' ELSE 'por_rever' END;
  INSERT INTO public.pt365_foto_revisoes(tabela,local_id,imagem_url,anterior_url,estado,acao,nota)
  VALUES (p_tabela,p_local_id,p_nova,atual,estado_novo,p_acao,coalesce(p_nota,'')) RETURNING * INTO resultado;
  RETURN resultado;
END $$;
REVOKE ALL ON FUNCTION public.pt365_rever_foto(text,uuid,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_rever_foto(text,uuid,text,text,text,text) TO authenticated;

-- Restore the necessary owner-only workflows, not DELETE or public writes.
CREATE POLICY pt365_crm_insert_recurso ON public.recursos_turisticos FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.pt365_is_admin()));
GRANT INSERT ON public.recursos_turisticos TO authenticated;
GRANT UPDATE ON public.empresas TO authenticated;
-- An obsolete anonymous update policy would become unsafe if UPDATE were restored.
ALTER POLICY "Permitir update perfil embaixador" ON public.comercio_local_sugestoes TO authenticated
  USING ((SELECT public.pt365_is_admin())) WITH CHECK ((SELECT public.pt365_is_admin()));
GRANT UPDATE ON public.comercio_local_sugestoes TO authenticated;
-- An affiliate's submitted photo isn't automatically a new attraction or a licensed public image.
CREATE FUNCTION public.pt365_aprovar_contribuicao(p_id uuid,p_criar_rascunho boolean)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE item public.comercio_local_sugestoes; slug_local text;
BEGIN
  IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'Sem autorização'; END IF;
  SELECT * INTO item FROM public.comercio_local_sugestoes WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR item.estado <> 'pendente' OR item.tipo NOT IN ('afiliado_ficha','afiliado_foto') THEN
    RAISE EXCEPTION 'A contribuição já foi tratada ou não existe'; END IF;
  IF p_criar_rascunho THEN
    IF item.tipo <> 'afiliado_ficha' OR nullif(btrim(item.distrito),'') IS NULL OR nullif(btrim(item.concelho),'') IS NULL
      THEN RAISE EXCEPTION 'A ficha precisa de distrito e concelho; não criar locais a partir de fotografias'; END IF;
    slug_local := regexp_replace(item.slug,'^contrib-','');
    IF nullif(btrim(slug_local),'') IS NULL THEN RAISE EXCEPTION 'Slug inválido'; END IF;
    INSERT INTO public.recursos_turisticos(slug,nome,categoria,distrito,concelho,descricao,fonte_oficial,estado_funcionamento,verificado)
      VALUES (slug_local,item.nome,'monumentos',lower(item.distrito),item.concelho,item.descricao_pt,'Comunidade Portugal365','pendente_confirmacao',false);
  END IF;
  UPDATE public.comercio_local_sugestoes SET estado='aprovado' WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'A aprovação não foi confirmada'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.pt365_aprovar_contribuicao(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_aprovar_contribuicao(uuid,boolean) TO authenticated;
