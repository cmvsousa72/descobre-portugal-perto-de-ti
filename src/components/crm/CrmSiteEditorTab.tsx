import { useEffect, useState } from "react";
import { CmsLayoutEditor } from "@/components/crm/CmsLayoutEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CMS_HOME_KEY, CMS_LANGUAGES, DEFAULT_HOME_CONTENT, homeContentSchema, localizeHomeText, parseHomeContent, publicationFits, type HomeContent } from "@/lib/cms-home";
import type { Language } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import heroPortugal from "@/assets/hero-portugal.webp";

type Revision = { id: string; conteudo: unknown; publicado_em: string };
export function CrmSiteEditorTab({onDirtyChange}:{onDirtyChange?:(dirty:boolean)=>void}={}) {
  const [published, setPublished] = useState<HomeContent>(DEFAULT_HOME_CONTENT);
  const [draft, setDraft] = useState<HomeContent>(DEFAULT_HOME_CONTENT);
  const [savedDraft, setSavedDraft] = useState<HomeContent | null>(null);
  const [history, setHistory] = useState<Revision[]>([]);
  const [lang, setLang] = useState<Language>("pt");
  const [mobile, setMobile] = useState(false);
  const [busy, setBusy] = useState(true);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [testMode, setTestMode] = useState(true);
  useEffect(() => { setTestMode(!["portugal365.pt", "www.portugal365.pt"].includes(window.location.hostname)); }, []);

  async function load() {
    if (!supabase) { setFailed(true); setMessage("Supabase indisponível."); setBusy(false); return; }
    setBusy(true); setFailed(false);
    try {
      const [live, saved, revisions] = await Promise.all([
        supabase.from("pt365_cms_publicado").select("conteudo").eq("chave", CMS_HOME_KEY).maybeSingle(),
        supabase.from("pt365_cms_rascunhos").select("conteudo").eq("chave", CMS_HOME_KEY).maybeSingle(),
        supabase.from("pt365_cms_historico").select("id,conteudo,publicado_em").eq("chave", CMS_HOME_KEY).order("publicado_em", { ascending: false }).limit(50),
      ]);
      if (live.error || saved.error || revisions.error) throw live.error ?? saved.error ?? revisions.error;
      const current = parseHomeContent(live.data?.conteudo);
      const stored = saved.data ? parseHomeContent(saved.data.conteudo) : null;
      setPublished(current); setSavedDraft(stored); setDraft(stored ?? current); setHistory((revisions.data ?? []) as Revision[]); setReady(true);
    } catch (error) { setFailed(true); setReady(false); setMessage("Editor ainda não instalado ou sem permissões. " + (error as { message?: string }).message); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);

  const setText = (key: "titulo" | "subtitulo", value: string) => setDraft((d) => ({ ...d, [key]: { ...d[key], [lang]: value } }));
  async function action(kind: "save" | "publish" | "discard") {
    if (!supabase || !ready) return;
    if (kind === "publish" && !window.confirm(testMode ? "Simular publicação nesta sessão de teste?" : "Publicar este conteúdo na página inicial, cabeçalho e rodapé de todo o site?")) return;
    if (kind === "discard" && !window.confirm("Descartar o rascunho e voltar à versão publicada?")) return;
    setBusy(true); setFailed(false); setMessage("");
    try {
      if (testMode) {
        if (kind === "discard") { setDraft(published); setSavedDraft(null); setMessage("Simulação: rascunho descartado. A base de dados não foi alterada."); }
        else {
          const result = homeContentSchema.safeParse(draft);
          if (!result.success || !publicationFits(result.data)) throw new Error("Verifica os textos obrigatórios e o tamanho do conteúdo.");
          if (kind === "save") { setSavedDraft(result.data); setDraft(result.data); setMessage("Simulação: rascunho guardado nesta sessão de teste."); }
          else { setPublished(result.data); setDraft(result.data); setSavedDraft(null); setMessage("Simulação: conteúdo publicado apenas nesta sessão de teste."); }
        }
        return;
      }
      if (kind === "discard") {
        const { error } = await supabase.from("pt365_cms_rascunhos").delete().eq("chave", CMS_HOME_KEY);
        if (error) throw error;
        setDraft(published); setSavedDraft(null); setMessage("Rascunho descartado. A versão pública não foi alterada.");
      } else {
        const validated = homeContentSchema.safeParse(draft);
        if (!validated.success) throw new Error("Preenche os títulos e subtítulos obrigatórios em português e inglês.");
        if (!publicationFits(validated.data)) throw new Error("Conteúdo demasiado longo. Encurta alguns textos antes de gravar.");
        if (kind === "save") {
          const { error } = await supabase.from("pt365_cms_rascunhos").upsert({ chave: CMS_HOME_KEY, conteudo: validated.data, atualizado_em: new Date().toISOString() });
          if (error) throw error;
          setDraft(validated.data); setSavedDraft(validated.data); setMessage("Rascunho guardado. O site público mantém-se inalterado.");
        } else {
          // Save the exact publication payload first; atomic RPC removes this draft only on success.
          const { error: saveError } = await supabase.from("pt365_cms_rascunhos").upsert({ chave: CMS_HOME_KEY, conteudo: validated.data, atualizado_em: new Date().toISOString() });
          if (saveError) throw saveError;
          const { error } = await supabase.rpc("pt365_publicar_home", { p_conteudo: validated.data });
          if (error) throw error;
          setMessage("Conteúdo publicado. A versão está registada no histórico.");
          await load();
        }
      }
    } catch (error) { setFailed(true); setMessage((error as { message?: string }).message || "Não foi possível concluir."); }
    finally { setBusy(false); }
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedDraft ?? published);
  useEffect(()=>{onDirtyChange?.(dirty);return()=>onDirtyChange?.(false);},[dirty,onDirtyChange]);
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-display text-2xl font-bold">Editor do site</h2><p className="text-sm text-muted-foreground">Página inicial, cabeçalho, menus, rodapé e botões. O design mantém-se.</p></div>
      <span className="rounded-full border px-3 py-1 text-xs font-medium">{dirty ? "Alterações por guardar" : savedDraft ? "Rascunho guardado" : "Versão publicada"}</span>
    </div>
    {testMode && <p className="rounded-xl border bg-muted p-3 text-sm">Versão de teste: gravar, publicar e descartar são simulações nesta sessão. Não alteram o site público.</p>}
    {message && <p role="status" className={failed ? "rounded-xl bg-destructive/10 p-3 text-sm text-destructive" : "rounded-xl bg-muted p-3 text-sm"}>{message}</p>}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <label className="space-y-1 text-sm font-medium">Idioma<select className="block h-10 w-full rounded-md border bg-background px-3" value={lang} onChange={(e) => setLang(e.target.value as Language)}>{CMS_LANGUAGES.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}</select></label>
        <label className="block space-y-1 text-sm font-medium">Título<Input value={draft.titulo[lang] ?? ""} maxLength={180} onChange={(e) => setText("titulo",e.target.value)} /></label>
        <label className="block space-y-1 text-sm font-medium">Subtítulo<Textarea rows={5} value={draft.subtitulo[lang] ?? ""} maxLength={500} onChange={(e) => setText("subtitulo",e.target.value)} /></label>
        <p className="text-xs text-muted-foreground">PT e EN são obrigatórios. Nos restantes idiomas, o inglês é usado quando não existem traduções próprias.</p>
        <div className="flex flex-wrap gap-2"><Button disabled={!ready || busy} variant="outline" onClick={() => void action("save")}>Gravar rascunho</Button><Button disabled={!ready || busy} onClick={() => void action("publish")}>Publicar</Button><Button disabled={!ready || busy} variant="ghost" onClick={() => void action("discard")}>Descartar</Button></div>
      </div>
      <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Pré-visualização</h3><div className="flex gap-2"><Button size="sm" variant={!mobile ? "default" : "outline"} onClick={() => setMobile(false)}>Computador</Button><Button size="sm" variant={mobile ? "default" : "outline"} onClick={() => setMobile(true)}>Telemóvel</Button></div></div>
        <div className={"relative mx-auto overflow-hidden rounded-xl " + (mobile ? "max-w-[360px]" : "w-full")}><img src={heroPortugal} alt="Costa portuguesa" className="h-64 w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" /><div className="absolute inset-x-0 bottom-0 p-6 text-white"><h4 className={"font-display font-bold " + (mobile ? "text-3xl" : "text-4xl")}>{localizeHomeText(draft.titulo,lang)}</h4><p className="mt-2 text-sm">{localizeHomeText(draft.subtitulo,lang)}</p></div></div>
      </div>
    </div>
    <CmsLayoutEditor site={draft.site} lang={lang} disabled={!ready || busy} onChange={(site) => setDraft((d) => ({ ...d, site }))} />
    <div className="flex flex-wrap gap-2"><Button disabled={!ready || busy} variant="outline" onClick={() => void action("save")}>Gravar rascunho</Button><Button disabled={!ready || busy} onClick={() => void action("publish")}>Publicar</Button><Button disabled={!ready || busy} variant="ghost" onClick={() => void action("discard")}>Descartar</Button></div>
    <div className="rounded-2xl border border-border bg-card p-4"><h3 className="font-semibold">Histórico de publicações</h3><p className="mb-3 text-xs text-muted-foreground">Restaurar carrega a versão no editor. Só altera o site depois de Publicar.</p>
      <Button size="sm" variant="outline" disabled={busy || !ready} onClick={() => {setDraft(DEFAULT_HOME_CONTENT);setMessage("Conteúdo original carregado no editor. Publica para aplicar.");}}>Restaurar conteúdo original</Button>
      {!history.length && <p className="mt-2 text-sm text-muted-foreground">Ainda não existem versões publicadas pelo editor.</p>}
      <div className="divide-y">{history.map((v) => <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div><p>{parseHomeContent(v.conteudo).titulo.pt}</p><p className="text-xs text-muted-foreground">{new Date(v.publicado_em).toLocaleString("pt-PT")}</p></div><Button size="sm" variant="outline" disabled={busy || !ready} onClick={() => {setDraft(parseHomeContent(v.conteudo));setMessage("Versão carregada no editor; grava ou publica para aplicar.");}}>Restaurar no editor</Button></div>)}</div>
    </div>
  </section>;
}
