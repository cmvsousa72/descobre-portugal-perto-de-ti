-- Operação interna. Nenhuma chamada ao Stripe, cobrança ou alteração de preços.
-- Mantém os registos anteriores e corrige a validade quando o admin confirma a adesão.
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS pt365_ativado_em timestamptz;
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS pt365_bonus_lancamento boolean NOT NULL DEFAULT false;
-- O link antigo não comprova pagamento e o token podia ser fornecido pelo próprio autor.
REVOKE EXECUTE ON FUNCTION public.aprovar_empresa(text,uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.pt365_empresa_nova_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 NEW.estado:='pendente';
 NEW.pt365_ativado_em:=NULL;
 NEW.pt365_bonus_lancamento:=false;
 NEW.token_aprovacao:=NULL;
 RETURN NEW;
END $$;
CREATE TRIGGER pt365_empresa_nova_guard BEFORE INSERT ON public.empresas
FOR EACH ROW EXECUTE FUNCTION public.pt365_empresa_nova_guard();

CREATE OR REPLACE FUNCTION public.pt365_empresa_ativacao_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE meses integer;
BEGIN
  IF NEW.estado = 'ativo' AND OLD.estado = 'pendente' THEN
    IF public.pt365_is_admin() IS DISTINCT FROM true THEN RAISE EXCEPTION 'Aprovação reservada ao administrador' USING ERRCODE='42501'; END IF;
    IF OLD.slug IN ('passeios-teste-algarve','passeios-teste-algarve-b51p') THEN RAISE EXCEPTION 'Registo de teste conservado'; END IF;
    IF NEW.plano NOT IN ('comercio_local','operador_turistico','multi_experiencia','profissional','destaque') OR coalesce(NEW.periodo,'anual') NOT IN ('anual','semestral') THEN RAISE EXCEPTION 'Plano ou período inválido'; END IF;
    meses := CASE WHEN NEW.periodo='semestral' THEN 6 ELSE 12 END;
    -- Oferta de lançamento: apenas a primeira adesão anual dos primeiros 20 negócios.
    IF NEW.plano='comercio_local' AND meses=12 AND OLD.pt365_ativado_em IS NULL THEN
      PERFORM pg_catalog.pg_advisory_xact_lock(36520261231);
      IF (SELECT count(*) FROM public.empresas WHERE pt365_bonus_lancamento) < 20 THEN
        NEW.pt365_bonus_lancamento:=true;
        meses:=18;
      END IF;
    END IF;
    NEW.pt365_ativado_em:=coalesce(OLD.pt365_ativado_em,now());
    NEW.data_expiracao:=now()+pg_catalog.make_interval(months=>meses);
    NEW.token_aprovacao:=NULL;
  ELSIF OLD.estado='expirado' AND NEW.estado='ativo' THEN
    IF public.pt365_is_admin() IS DISTINCT FROM true THEN RAISE EXCEPTION 'Renovação reservada ao administrador' USING ERRCODE='42501'; END IF;
    IF OLD.slug IN ('passeios-teste-algarve','passeios-teste-algarve-b51p') THEN RAISE EXCEPTION 'Registo de teste conservado'; END IF;
    IF NEW.data_expiracao IS NULL OR NEW.data_expiracao<=greatest(coalesce(OLD.data_expiracao,now()),now()) THEN RAISE EXCEPTION 'Regista a renovação confirmada antes de reativar'; END IF;
  END IF;
  IF OLD.pt365_bonus_lancamento THEN NEW.pt365_bonus_lancamento:=true; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pt365_empresa_ativacao_guard BEFORE UPDATE ON public.empresas
FOR EACH ROW EXECUTE FUNCTION public.pt365_empresa_ativacao_guard();

CREATE FUNCTION public.pt365_admin_ativar_empresa(p_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE validade timestamptz;
BEGIN
 IF public.pt365_is_admin() IS DISTINCT FROM true THEN RAISE EXCEPTION 'Aprovação reservada ao administrador' USING ERRCODE='42501'; END IF;
 UPDATE public.empresas SET estado='ativo' WHERE id=p_id AND estado='pendente' RETURNING data_expiracao INTO validade;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ficha já tratada ou indisponível'; END IF;
 RETURN validade;
END $$;
REVOKE ALL ON FUNCTION public.pt365_admin_ativar_empresa(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_admin_ativar_empresa(uuid) TO authenticated;

CREATE FUNCTION public.pt365_admin_renovar_empresa(p_id uuid,p_validade_anterior timestamptz)
RETURNS timestamptz LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE empresa public.empresas%ROWTYPE; validade timestamptz; meses integer;
BEGIN
 IF public.pt365_is_admin() IS DISTINCT FROM true THEN RAISE EXCEPTION 'Renovação reservada ao administrador' USING ERRCODE='42501'; END IF;
 SELECT * INTO empresa FROM public.empresas WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR empresa.estado NOT IN ('ativo','expirado') OR empresa.slug IN ('passeios-teste-algarve','passeios-teste-algarve-b51p') THEN RAISE EXCEPTION 'Ficha não elegível para renovação'; END IF;
 IF empresa.data_expiracao IS DISTINCT FROM p_validade_anterior THEN RAISE EXCEPTION 'Ficha alterada entretanto. Sincroniza antes de continuar.'; END IF;
 IF empresa.plano NOT IN ('comercio_local','operador_turistico','multi_experiencia','profissional','destaque') OR coalesce(empresa.periodo,'anual') NOT IN ('anual','semestral') THEN RAISE EXCEPTION 'Plano ou período inválido'; END IF;
 meses:=CASE WHEN empresa.periodo='semestral' THEN 6 ELSE 12 END;
 validade:=greatest(coalesce(empresa.data_expiracao,now()),now())+pg_catalog.make_interval(months=>meses);
 UPDATE public.empresas SET estado='ativo',data_expiracao=validade,token_aprovacao=NULL,pt365_ativado_em=coalesce(pt365_ativado_em,now()) WHERE id=p_id;
 RETURN validade;
END $$;
REVOKE ALL ON FUNCTION public.pt365_admin_renovar_empresa(uuid,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_admin_renovar_empresa(uuid,timestamptz) TO authenticated;
