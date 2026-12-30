CREATE OR REPLACE FUNCTION pt365_private.afiliado_contribuir_foto(p_code text,p_chave text,p_titulo text,p_local text,p_distrito text,p_tipo text,p_desc text,p_imagem text,p_foto text,p_declaracao boolean)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_id uuid; v_slug text;
BEGIN
 v_id:=pt365_private.afiliado_autenticado(p_code,p_chave);
 IF v_id IS NULL OR p_tipo IS NULL OR p_tipo NOT IN ('afiliado_ficha','afiliado_foto') OR length(trim(coalesce(p_titulo,''))) NOT BETWEEN 2 AND 140 OR length(trim(coalesce(p_local,''))) NOT BETWEEN 2 AND 100 OR length(coalesce(p_distrito,'')) NOT BETWEEN 1 AND 100 OR length(coalesce(p_desc,''))>600 OR p_foto IS NULL OR NOT coalesce(p_declaracao,false) OR length(p_foto)>2796268 THEN RETURN false; END IF;
 v_slug:='contrib-'||pg_catalog.gen_random_uuid()::text;
 INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,descricao_pt,imagem_url,fonte,estado)
 VALUES(v_slug,trim(p_titulo),p_tipo,p_distrito,trim(p_local),nullif(trim(p_desc),''),NULL,'afiliado-ref:'||p_code,'pendente');
 INSERT INTO public.sugestoes_comunidade(tipo_submissao,estado,nome_local,distrito,concelho,categoria_sugerida,descricao,gratuito,foto_original,foto_declaracao,contribuicao_slug)
 VALUES(CASE WHEN p_tipo='afiliado_foto' THEN 'correcao_dados' ELSE 'novo_local' END,'pendente',trim(p_titulo),p_distrito,trim(p_local),'A confirmar',coalesce(trim(p_desc),''),p_tipo='afiliado_ficha',p_foto,true,v_slug);
 RETURN true;
END $$;
