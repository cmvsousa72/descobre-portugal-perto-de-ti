ALTER TABLE pt365_private.afiliado_documentos
 DROP CONSTRAINT afiliado_documentos_tipo_check,
 DROP CONSTRAINT afiliado_documentos_conteudo_check,
 ADD CONSTRAINT afiliado_documentos_tipo_check CHECK (tipo IN ('guia','apresentacao','brochura','powerpoint')),
 ADD CONSTRAINT afiliado_documentos_conteudo_check CHECK (
   length(conteudo)<=12000000 AND
   ((tipo='powerpoint' AND conteudo LIKE 'UEsDB%') OR (tipo<>'powerpoint' AND conteudo LIKE 'JVBERi0%'))
 );
CREATE TABLE pt365_private.afiliado_documentos_importacao (
 tipo text NOT NULL CHECK (tipo IN ('brochura','powerpoint')),
 parte integer NOT NULL CHECK (parte BETWEEN 0 AND 19),
 conteudo text NOT NULL CHECK (length(conteudo) BETWEEN 1 AND 1600000),
 PRIMARY KEY(tipo,parte)
);
ALTER TABLE pt365_private.afiliado_documentos_importacao ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pt365_private.afiliado_documentos_importacao FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION pt365_private.afiliado_docs_email(p_segredo text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$ SELECT CASE WHEN pt365_private.login_server_valido(p_segredo) THEN (SELECT jsonb_object_agg(tipo,conteudo) FROM pt365_private.afiliado_documentos WHERE tipo IN ('guia','apresentacao')) ELSE NULL END $$;
CREATE FUNCTION pt365_private.afiliado_documento_parte(p_code text,p_chave text,p_tipo text,p_parte integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT jsonb_build_object('content',substring(conteudo FROM p_parte*1000000+1 FOR 1000000),'length',length(conteudo),'version',atualizado_em)
 FROM pt365_private.afiliado_documentos
 WHERE tipo=p_tipo AND p_parte BETWEEN 0 AND 11 AND p_parte*1000000<length(conteudo)
 AND pt365_private.afiliado_gabinete_autenticado(p_code,p_chave) IS NOT NULL
$$;
CREATE FUNCTION public.pt365_afiliado_documento_parte(p_code text,p_chave text,p_tipo text,p_parte integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $$ SELECT pt365_private.afiliado_documento_parte(p_code,p_chave,p_tipo,p_parte) $$;
REVOKE ALL ON FUNCTION pt365_private.afiliado_documento_parte(text,text,text,integer),public.pt365_afiliado_documento_parte(text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pt365_private.afiliado_documento_parte(text,text,text,integer),public.pt365_afiliado_documento_parte(text,text,text,integer) TO anon,authenticated;
