BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM auth.users WHERE lower(email)='geral@portugal365.pt'),true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE opp uuid; agenda uuid; post uuid; q_id uuid; q jsonb; q2 jsonb; n int; fixture text:='CRM TESTE '||substr(gen_random_uuid()::text,1,8); cms jsonb;
BEGIN
  INSERT INTO public.pt365_crm_oportunidades(entidade,tipo,concelho) VALUES (fixture,'municipio','Silves') RETURNING id INTO opp;
  UPDATE public.pt365_crm_oportunidades SET estado='contactado' WHERE id=opp;
  GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'CRM commercial write failed'; END IF;
  INSERT INTO public.pt365_agenda_municipal(area,titulo,inicio,fim) VALUES ('faro|Silves',fixture,current_date,current_date) RETURNING id INTO agenda;
  UPDATE public.pt365_agenda_municipal SET publicado=true,fonte_url='https://example.com/fixture' WHERE id=agenda;
  GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Agenda publication failed'; END IF;
  UPDATE public.pt365_agenda_municipal SET publicado=false WHERE id=agenda;
  INSERT INTO public.marketing_posts(tabela_origem,local_slug,local_nome,imagem_url,legendas,estado,plataformas)
  VALUES ('recursos_turisticos','crm-test',fixture,'https://example.com/fixture.jpg','{"pt":"Teste"}','pendente',array['instagram']) RETURNING id INTO post;
  UPDATE public.marketing_posts SET estado='aprovado' WHERE id=post;
  GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Marketing approval failed'; END IF;
  SELECT conteudo INTO cms FROM public.pt365_cms_publicado WHERE chave='home_hero';
  cms:=coalesce(cms,'{"titulo":{"pt":"Teste","en":"Test"},"subtitulo":{"pt":"Teste","en":"Test"}}'::jsonb);
  INSERT INTO public.pt365_cms_rascunhos(chave,conteudo) VALUES ('home_hero',cms) ON CONFLICT(chave) DO UPDATE SET conteudo=excluded.conteudo;
  PERFORM public.pt365_publicar_home(cms);
  IF NOT EXISTS(SELECT 1 FROM public.pt365_cms_publicado WHERE chave='home_hero' AND conteudo=cms) THEN RAISE EXCEPTION 'CMS publish failed'; END IF;
  IF EXISTS(SELECT 1 FROM public.pt365_cms_rascunhos WHERE chave='home_hero' AND conteudo=cms) THEN RAISE EXCEPTION 'CMS pending draft not cleared'; END IF;
  q:=public.pt365_criar_qr_parceiro(fixture,'Teste','faro|Silves',true,'');
  q_id:=(q->>'id')::uuid;
  q2:=public.pt365_criar_qr_parceiro(fixture,'Teste','faro|Silves',true,'');
  IF (q2->>'id')::uuid<>q_id OR NOT (q2->>'existente')::boolean THEN RAISE EXCEPTION 'QR dedup failed'; END IF;
  PERFORM public.pt365_registar_qr_parceiro(q_id,'qr_download');
  IF NOT EXISTS(SELECT 1 FROM public.pt365_qr_metricas WHERE parceiro_id=q_id AND evento='qr_download' AND total=1) THEN RAISE EXCEPTION 'QR download tracking failed'; END IF;
  UPDATE public.pt365_qr_parceiros SET oculto=true WHERE id=q_id; 
  GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'QR hide failed'; END IF;
END $test$;
ROLLBACK;
