-- Original community photos remain private, never served through public listings.
-- A 2 MiB limit bounds the storage footprint; exact fingerprints are not proof of authorship.
BEGIN;
ALTER TABLE public.sugestoes_comunidade
  ADD COLUMN IF NOT EXISTS foto_original text,
  ADD COLUMN IF NOT EXISTS foto_declaracao boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS contribuicao_slug text,
  ADD COLUMN IF NOT EXISTS foto_sha256 text GENERATED ALWAYS AS
    (CASE WHEN foto_original IS NULL THEN NULL ELSE pg_catalog.encode(pg_catalog.sha256(pg_catalog.decode(pg_catalog.split_part(foto_original, ',', 2), 'base64')), 'hex') END) STORED;
ALTER TABLE public.sugestoes_comunidade ADD CONSTRAINT pt365_foto_original_limite
 CHECK (foto_original IS NULL OR (
 foto_declaracao AND length(foto_original) <= 2796236 + 32
 AND foto_original ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'
 AND octet_length(decode(split_part(foto_original, ',', 2), 'base64')) BETWEEN 13 AND 2097152
 AND (CASE
 WHEN foto_original LIKE 'data:image/jpeg;%' THEN substring(decode(split_part(foto_original, ',', 2), 'base64') FROM 1 FOR 3)=decode('ffd8ff','hex')
 WHEN foto_original LIKE 'data:image/png;%' THEN substring(decode(split_part(foto_original, ',', 2), 'base64') FROM 1 FOR 8)=decode('89504e470d0a1a0a','hex')
 WHEN foto_original LIKE 'data:image/webp;%' THEN substring(decode(split_part(foto_original, ',', 2), 'base64') FROM 1 FOR 4)=decode('52494646','hex') AND substring(decode(split_part(foto_original, ',', 2), 'base64') FROM 9 FOR 4)=decode('57454250','hex')
 ELSE false END)
 ));
CREATE INDEX IF NOT EXISTS pt365_comunidade_foto_hash ON public.sugestoes_comunidade(foto_sha256) WHERE foto_sha256 IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS pt365_comunidade_contribuicao ON public.sugestoes_comunidade(contribuicao_slug) WHERE contribuicao_slug IS NOT NULL;
-- Guests cannot forge an affiliate association or a publication state.
ALTER POLICY "Permitir envio publico de sugestoes" ON public.sugestoes_comunidade
 WITH CHECK (estado='pendente' AND contribuicao_slug IS NULL AND slug_publicado IS NULL AND url_publicado IS NULL);

CREATE FUNCTION pt365_private.afiliado_contribuir_foto(p_code text,p_chave text,p_titulo text,p_local text,p_distrito text,p_tipo text,p_desc text,p_imagem text,p_foto text,p_declaracao boolean)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_id uuid; v_slug text;
BEGIN
 v_id:=pt365_private.afiliado_autenticado(p_code,p_chave);
 IF v_id IS NULL OR p_tipo IS NULL OR p_tipo NOT IN ('afiliado_ficha','afiliado_foto') OR length(trim(coalesce(p_titulo,''))) NOT BETWEEN 2 AND 140 OR length(trim(coalesce(p_local,''))) NOT BETWEEN 2 AND 100 OR length(coalesce(p_distrito,'')) NOT BETWEEN 1 AND 100 OR length(coalesce(p_desc,''))>600 OR p_foto IS NULL OR NOT coalesce(p_declaracao,false) OR length(p_foto)>2796268 THEN RETURN false; END IF;
 v_slug:='contrib-'||pg_catalog.gen_random_uuid()::text;
 INSERT INTO public.comercio_local_sugestoes(slug,nome,tipo,distrito,concelho,descricao_pt,imagem_url,fonte,estado)
 VALUES(v_slug,trim(p_titulo),p_tipo,p_distrito,trim(p_local),nullif(trim(p_desc),''),NULL,'afiliado-ref:'||p_code,'pendente');
 INSERT INTO public.sugestoes_comunidade(tipo_submissao,estado,nome_local,distrito,concelho,descricao,gratuito,foto_original,foto_declaracao,contribuicao_slug)
 VALUES(CASE WHEN p_tipo='afiliado_foto' THEN 'correcao_dados' ELSE 'novo_local' END,'pendente',trim(p_titulo),p_distrito,trim(p_local),nullif(trim(p_desc),''),p_tipo='afiliado_ficha',p_foto,true,v_slug);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_contribuir_foto(text,text,text,text,text,text,text,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_contribuir_foto(text,text,text,text,text,text,text,text,text,boolean) TO anon, authenticated;
CREATE FUNCTION public.pt365_afiliado_contribuir_foto(p_code text,p_chave text,p_titulo text,p_local text,p_distrito text,p_tipo text,p_desc text,p_imagem text,p_foto text,p_declaracao boolean)
 RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path TO '' AS $$
 SELECT pt365_private.afiliado_contribuir_foto(p_code,p_chave,p_titulo,p_local,p_distrito,p_tipo,p_desc,p_imagem,p_foto,p_declaracao)
 $$;
REVOKE ALL ON FUNCTION public.pt365_afiliado_contribuir_foto(text,text,text,text,text,text,text,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_afiliado_contribuir_foto(text,text,text,text,text,text,text,text,text,boolean) TO anon, authenticated;
CREATE FUNCTION public.pt365_rever_sugestao_comunidade(p_id uuid,p_aprovar boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE item public.sugestoes_comunidade; linked uuid;
BEGIN
 IF NOT public.pt365_is_admin() THEN RAISE EXCEPTION 'Acesso restrito' USING ERRCODE='42501'; END IF;
 SELECT * INTO item FROM public.sugestoes_comunidade WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR item.estado<>'pendente' THEN RETURN false; END IF;
 UPDATE public.sugestoes_comunidade SET estado=CASE WHEN p_aprovar THEN 'aprovado' ELSE 'rejeitado' END WHERE id=p_id;
 IF item.contribuicao_slug IS NOT NULL THEN
   SELECT id INTO linked FROM public.comercio_local_sugestoes WHERE slug=item.contribuicao_slug AND estado='pendente';
   IF linked IS NULL THEN RAISE EXCEPTION 'Contribuição associada não está pendente'; END IF;
   IF p_aprovar THEN PERFORM public.pt365_aprovar_contribuicao(linked,false);
   ELSE UPDATE public.comercio_local_sugestoes SET estado='rejeitado' WHERE id=linked; END IF;
 END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.pt365_rever_sugestao_comunidade(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pt365_rever_sugestao_comunidade(uuid,boolean) TO authenticated;
COMMIT;
