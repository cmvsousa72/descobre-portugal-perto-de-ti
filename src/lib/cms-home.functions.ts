import { createServerFn } from "@tanstack/react-start";
import { CMS_HOME_KEY, DEFAULT_HOME_CONTENT, parseHomeContent, type HomeContent } from "@/lib/cms-home";
import { supabase } from "@/lib/supabase";

/** Read only the published version. Missing CMS tables leave the original page intact. */
export const getPublishedHome = createServerFn({ method: "GET" }).handler(async (): Promise<HomeContent> => {
  if (!supabase) return DEFAULT_HOME_CONTENT;
  const { data, error } = await supabase.from("pt365_cms_publicado").select("conteudo").eq("chave", CMS_HOME_KEY).abortSignal(AbortSignal.timeout(2500)).maybeSingle();
  return error ? DEFAULT_HOME_CONTENT : parseHomeContent(data?.conteudo);
});
