import { useServerFn } from "@tanstack/react-start";
import { testPortugal365Email, sendAffiliateFollowup } from "@/lib/afiliados.functions";
import {
  Award,
  Camera,
  Check,
  ExternalLink,
  Loader2,
  Megaphone,
  Plus,
  QrCode,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AFFILIATE_CONTRIBUTION_PREFIX,
  AFFILIATE_TIPO,
  AMBASSADOR_GOAL,
  extractAffiliateCode,
} from "@/lib/afiliados";
import { isLegacyQrContact, type CrmMarketingPost, type CrmSugestaoRecord } from "@/lib/crm-curadoria";
import { createAccessKey, hashAccessKey } from "@/lib/affiliate-access";
import { supabase } from "@/lib/supabase";

type MailState = "em_envio"|"aceite"|"nao_confirmado"|"desconhecido"|null;
type MailSummary = {id:string;boas_vindas:MailState;aviso_empresa:MailState;acesso:MailState;acompanhamento:MailState;acompanhamento_em:string|null;confirmado_em:string|null;modo:"afiliado"|"embaixador"|null};
function mailLabel(state:MailState|undefined){
  switch(state){case "aceite":return "Aceite pelo servidor";case "nao_confirmado":return "Envio não confirmado";case "em_envio":return "Em envio / por confirmar";default:return "Sem comprovativo";}
}
interface CrmAffiliatesTabProps {
  mode: "afiliados" | "sugestoes" | "marketing";
  sugestoes: CrmSugestaoRecord[];
  marketingPosts: CrmMarketingPost[];
  onRefresh: () => Promise<void>;
}

export function CrmAffiliatesTab({ mode, sugestoes, marketingPosts, onRefresh }: CrmAffiliatesTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingSug, setEditingSug] = useState<CrmSugestaoRecord | null>(null);
  const [editingPost, setEditingPost] = useState<Partial<CrmMarketingPost> | null>(null);
  const [contactInfo,setContactInfo]=useState<{id:string;email:string}|null>(null);
  const [issuedKey, setIssuedKey] = useState<{id:string; key:string; email:string} | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [mailTest,setMailTest]=useState<string|null>(null);
  const [mailTesting,setMailTesting]=useState(false);
  const testMail=useServerFn(testPortugal365Email);
  const followup=useServerFn(sendAffiliateFollowup);
  const [mailRows,setMailRows]=useState<MailSummary[]|null>(null);
  const [mailError,setMailError]=useState(false);
  const [docsReady,setDocsReady]=useState(false);
  const [commercialDocs,setCommercialDocs]=useState<string[]>([]);
  const [docsBusy,setDocsBusy]=useState(false);
  const [guide,setGuide]=useState<File|null>(null);
  const [presentation,setPresentation]=useState<File|null>(null);
  function selectPdf(file:File|undefined,save:(file:File|null)=>void){
    if(!file){save(null);return;}
    if(!file.name.toLowerCase().endsWith(".pdf")||file.size>1_000_000){save(null);setMsg("Escolhe um PDF até 1 MB.");return;}
    save(file);
  }
  function encodePdf(file:File):Promise<string>{
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>{const result=String(reader.result??"").split(",")[1];result?resolve(result):reject(new Error("PDF inválido"));};
      reader.onerror=()=>reject(new Error("Não foi possível ler o PDF"));
      reader.readAsDataURL(file);
    });
  }
  async function refreshMail(){
    if(!supabase)return;
    const {data,error}=await supabase.rpc("pt365_afiliado_email_resumo");
    if(error||!Array.isArray(data)){setMailError(true);setMailRows(null);return;}
    setMailError(false);setMailRows(data as MailSummary[]);
  }
  async function refreshDocs(){if(!supabase)return;const {data,error}=await supabase.rpc("pt365_afiliado_docs_estado");setDocsReady(!error&&Array.isArray(data)&&data.some(d=>d.tipo==="guia")&&data.some(d=>d.tipo==="apresentacao"));setCommercialDocs(!error&&Array.isArray(data)?data.filter(d=>d.tipo==="brochura"||d.tipo==="powerpoint").map(d=>d.tipo):[]);}
  async function saveDocs(){
    if(!supabase||!guide||!presentation||docsBusy)return;
    setDocsBusy(true);setMsg(null);
    try{const [g,p]=await Promise.all([encodePdf(guide),encodePdf(presentation)]);const {data,error}=await supabase.rpc("pt365_afiliado_docs_guardar",{p_guia:g,p_apresentacao:p});if(error||data!==true)throw new Error("Não foi possível guardar os documentos.");setMsg("Documentos privados atualizados no gabinete e nos próximos emails.");await refreshDocs();}catch(e){setMsg(e instanceof Error?e.message:"Erro ao guardar PDFs.");}finally{setDocsBusy(false);}
  }
  useEffect(()=>{if(mode==="afiliados"){void refreshMail();void refreshDocs();}},[mode,sugestoes]);
  async function handleFollowup(item:CrmSugestaoRecord){
    if(!supabase||busyId||!mailRows||!docsReady||!window.confirm("Enviar uma mensagem de acompanhamento a "+item.nome+"? Confirma que é afiliado comercial e que este contacto é adequado. O envio só pode ser realizado uma vez."))return;
    setBusyId(item.id);setMsg(null);
    try{
      const {data}=await supabase.auth.getSession();
      if(!data.session){setMsg("Entra na curadoria.");return;}
      const res=await followup({data:{accessToken:data.session.access_token,code:item.slug.replace(/^afiliado-/,"")}});
      setMsg(res.message);
    }catch{setMsg("Resultado desconhecido. Atualiza o histórico antes de qualquer novo envio.");}
    finally{await refreshMail();setBusyId(null);}
  }
  async function handleTestMail(){
    if(!supabase)return;
    setMailTesting(true);setMailTest(null);
    try{
      const {data}=await supabase.auth.getSession();
      if(!data.session){setMailTest("Entra na curadoria para testar.");return;}
      const res=await testMail({data:{accessToken:data.session.access_token}});
      setMailTest(res.message);
    }catch{setMailTest("Não foi possível testar o email.");}
    finally{setMailTesting(false);}
  }

  useEffect(()=>{
    const id=editingSug?.tipo===AFFILIATE_TIPO?editingSug.id:null;
    if(!id||!supabase)return;
    let active=true;
    void supabase.rpc("pt365_afiliado_contacto",{p_id:id}).then(({data,error})=>{
      if(active)setContactInfo({id,email:error?"Não foi possível consultar":typeof data==="string"&&data?data:"Não registado"});
    });
    return ()=>{active=false;};
  },[editingSug?.id,editingSug?.tipo]);
  const affiliates = sugestoes.filter((s) => s.tipo === AFFILIATE_TIPO).sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||""));
  const contributions = sugestoes.filter((s) => s.tipo === "afiliado_ficha" || s.tipo === "afiliado_foto");
  const pendingContributions = contributions.filter((c) => c.estado === "pendente");

  const legacyQrContacts = sugestoes.filter(isLegacyQrContact);
  const publicSuggestions = sugestoes.filter(
    (s) => s.tipo !== AFFILIATE_TIPO && s.tipo !== "afiliado_ficha" && s.tipo !== "afiliado_foto" && !isLegacyQrContact(s),
  );

  const getApprovedCountForCode = (code: string) =>
    contributions.filter(
      (c) => c.fonte === `${AFFILIATE_CONTRIBUTION_PREFIX}${code}` && (c.estado === "aprovado" || c.estado === "ativo"),
    ).length;

  const handleResetAccess = async (item: CrmSugestaoRecord) => {
    if (!supabase || !window.confirm("Confirma a identidade do afiliado antes de repor a chave. A chave anterior ficará inválida. Continuar?")) return;
    setBusyId(item.id); setIssuedKey(null); setMsg(null);
    try {
      const {data: email, error: contactError}=await supabase.rpc("pt365_afiliado_contacto",{p_id:item.id});
      if(contactError) throw new Error("Não foi possível consultar o contacto.");
      if(!email) throw new Error("Não existe contacto privado registado. Confirma a identidade antes de recuperar o acesso.");
      const key=createAccessKey();
      const {data,error}=await supabase.rpc("pt365_afiliado_repor_chave",{p_id:item.id,p_chave_hash:await hashAccessKey(key)});
      if(error||data!==true)throw new Error("Reposição não autorizada.");
      setIssuedKey({id:item.id,key,email}); setMsg("Nova chave gerada. Envia-a apenas ao contacto verificado; não será possível recuperá-la mais tarde.");
    } catch(e){setMsg(e instanceof Error?e.message:"Não foi possível repor a chave.");} finally {setBusyId(null);}
  };
  const handleApproveContribution = async (item: CrmSugestaoRecord, alsoPublishPlace: boolean) => {
    if (!supabase) return;
    setBusyId(item.id);
    setMsg(null);
    try {
      const {data:photoReview,error:reviewError}=await supabase.from("sugestoes_comunidade").select("estado").eq("contribuicao_slug",item.slug).maybeSingle();
      if(reviewError) throw new Error("Não foi possível verificar a fotografia.");
      if(photoReview) throw new Error("Trata esta contribuição em Sugestões da comunidade, onde podes rever a fotografia original.");
      const {error}=await supabase.rpc("pt365_aprovar_contribuicao",{p_id:item.id,p_criar_rascunho:alsoPublishPlace});
      if(error)throw new Error(error.message);
      setMsg(alsoPublishPlace ? "Contribuição aprovada e rascunho criado. Revê os dados e a fotografia antes de publicar." : "Contribuição aprovada; conta no progresso do embaixador.");
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Erro ao aprovar contribuição.");
    } finally {
      setBusyId(null);
    }
  };
  const handleStatusUpdate = async (id: string, estado: string) => {
    if (!supabase) return;
    setBusyId(id);
    try {
      const {data,error}=await supabase.from("comercio_local_sugestoes").update({ estado }).eq("id", id).select("id");
      if(error||data?.length!==1)throw new Error(error?.message||"Alteração não confirmada.");
      setMsg("Estado atualizado.");await onRefresh();
    } catch(e){setMsg(e instanceof Error?e.message:"Erro ao atualizar estado.");} finally {
      setBusyId(null);
    }
  };

  const handleSaveSugestao = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingSug || !supabase) return;
    setBusyId(editingSug.id);
    try {
      const {data,error}=await supabase
        .from("comercio_local_sugestoes")
        .update({
          nome: editingSug.nome.trim(),
          concelho: editingSug.concelho.trim(),
          distrito: editingSug.distrito.trim().toLowerCase(),
          pais: editingSug.pais.trim() || "Portugal",
          bio_embaixador: editingSug.bio_embaixador.trim() || null,
          imagem_url: editingSug.imagem_url.trim() || null,
          descricao_pt: editingSug.descricao_pt.trim() || null,
          estado: editingSug.estado.trim() || "ativo",
        })
        .eq("id", editingSug.id).select("id");
      if(error||data?.length!==1)throw new Error(error?.message||"Alteração não confirmada.");
      setMsg("Registo atualizado com sucesso!");
      await onRefresh();
    } catch(e){setMsg(e instanceof Error?e.message:"Erro ao guardar.");} finally {
      setBusyId(null);
    }
  };

  const handleSavePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPost || !supabase) return;
    setBusyId("post");
    try {
      const payload = {
        titulo: (editingPost.titulo ?? "").trim(),
        canal: (editingPost.canal ?? "redes_sociais").trim(),
        conteudo: (editingPost.conteudo ?? "").trim(),
        estado: (editingPost.estado ?? "rascunho").trim(),
      };
      if (editingPost.id) {
        const {data,error}=await supabase.from("marketing_posts").update(payload).eq("id", editingPost.id).select("id");
        if(error||data?.length!==1)throw new Error(error?.message||"Alteração não confirmada.");
      } else {
        const {data,error}=await supabase.from("marketing_posts").insert(payload).select("id");
        if(error||data?.length!==1)throw new Error(error?.message||"Criação não confirmada.");
      }
      setEditingPost(null);
      setMsg("Campanha / post guardado com sucesso!");
      await onRefresh();
    } catch(e) {setMsg(e instanceof Error?e.message:"Erro ao guardar campanha.");} finally {
      setBusyId(null);
    }
  };

  const handleDeletePost = async (id: string) => {
    if (!supabase || !window.confirm("Eliminar este post de marketing?")) return;
    const {data,error}=await supabase.from("marketing_posts").delete().eq("id", id).select("id");
    if(error||data?.length!==1){setMsg(error?.message||"Eliminação não confirmada.");return;}
    await onRefresh();
  };
  if (mode === "marketing") {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
          <div>
            <h2 className="font-display text-xl font-bold">Campanhas & Marketing Posts ({marketingPosts.length})</h2>
            <p className="text-xs text-muted-foreground">Gestão direta da tabela marketing_posts para divulgação regional e redes sociais.</p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setEditingPost({ titulo: "", canal: "instagram_facebook", conteudo: "", estado: "publicado" })}
            className="gap-1.5 rounded-full"
          >
            <Plus className="h-4 w-4" />
            Novo Post / Campanha
          </Button>
        </div>

        {msg ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-800">{msg}</div> : null}

        {editingPost ? (
          <form onSubmit={handleSavePost} className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5">
            <h3 className="font-display text-base font-bold">{editingPost.id ? "Editar Campanha" : "Criar Nova Campanha"}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Título *</Label>
                <Input required value={editingPost.titulo ?? ""} onChange={(e) => setEditingPost({ ...editingPost, titulo: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Canal</Label>
                <Input value={editingPost.canal ?? ""} onChange={(e) => setEditingPost({ ...editingPost, canal: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Estado (rascunho / publicado)</Label>
                <Input value={editingPost.estado ?? ""} onChange={(e) => setEditingPost({ ...editingPost, estado: e.target.value })} />
              </div>
              <div className="space-y-1 sm:col-span-3">
                <Label className="text-xs">Conteúdo / Copy *</Label>
                <Textarea rows={4} required value={editingPost.conteudo ?? ""} onChange={(e) => setEditingPost({ ...editingPost, conteudo: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingPost(null)}>Cancelar</Button>
              <Button type="submit" size="sm" disabled={busyId === "post"} className="gap-1.5 rounded-full">
                <Save className="h-3.5 w-3.5" />
                Guardar Campanha
              </Button>
            </div>
          </form>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {marketingPosts.map((post) => (
            <div key={post.id} className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{post.canal || "geral"}</span>
                  <span className="text-xs font-semibold uppercase text-muted-foreground">{post.estado}</span>
                </div>
                <h3 className="font-display text-base font-bold">{post.titulo}</h3>
                <p className="whitespace-pre-line text-xs text-muted-foreground">{post.conteudo}</p>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-border/60 pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingPost(post)}>Editar</Button>
                <Button type="button" variant="destructive" size="sm" onClick={() => handleDeletePost(post.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (mode === "sugestoes") {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-bold">Sugestões públicas ({publicSuggestions.length})</h2>
          <p className="text-xs text-muted-foreground">Sugestões de locais enviadas pelos visitantes. A aprovação não está relacionada com o QR Grátis.</p>
        </div>

        <section className="space-y-3 rounded-xl border bg-card p-4">
          <h3 className="font-display text-lg font-bold">Contactos do formulário QR ({legacyQrContacts.length})</h3>
          <p className="text-sm text-muted-foreground">O QR Grátis não precisa de aprovação. Estes registos são apenas contactos recebidos pelo formulário de adesão; não comprovam que um QR foi gerado ou uma ficha publicada. Consulta as fichas automáticas de 30 dias em Pré-adesões & QR.</p>
          {legacyQrContacts.map(sug=><article key={sug.id} className="rounded-lg border p-3"><strong>{sug.nome}</strong><span className="ml-2 rounded-full bg-muted px-2 py-1 text-xs">Contacto recebido</span><p className="text-xs text-muted-foreground">{sug.concelho} ({sug.distrito}) · {sug.email_contacto || sug.telefone || "Sem contacto"}</p><p className="text-sm">{sug.descricao_pt}</p></article>)}
        </section>
        {msg && <p role="status" className="text-sm">{msg}</p>}
        <div className="space-y-3">
          {publicSuggestions.map((sug) => (
            <div key={sug.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground">{sug.nome}</span>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{sug.tipo}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold uppercase">{sug.estado}</span>
                </div>
                <p className="text-xs text-muted-foreground">{sug.concelho} ({sug.distrito}) • {sug.email_contacto || sug.telefone || "Sem contacto"}</p>
                {sug.descricao_pt ? <p className="text-xs text-foreground/80">{sug.descricao_pt}</p> : null}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {sug.estado === "pendente" ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === sug.id}
                      onClick={() => handleStatusUpdate(sug.id, "aprovado")}
                      className="gap-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Aprovar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === sug.id}
                      onClick={() => handleStatusUpdate(sug.id, "rejeitado")}
                      className="gap-1 rounded-full text-destructive"
                    >
                      <X className="h-3.5 w-3.5" />
                      Rejeitar
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {msg ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-800">{msg}</div> : null}
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-display text-lg font-bold">Avisos de novas adesões</h2>
        <p className="mt-1 text-sm text-muted-foreground">O histórico individual distingue aceitação pelo servidor de correio e ligação de acesso utilizada. Para registos antigos sem prova, o estado permanece desconhecido. A aceitação não garante entrega na caixa de entrada.</p>
        {mailError&&<p role="alert" className="mt-2 text-sm text-destructive">Histórico indisponível. O envio de acompanhamento está bloqueado até ser possível consultá-lo.</p>}
        <Button type="button" className="mt-3" variant="outline" disabled={mailTesting} onClick={()=>void handleTestMail()}>{mailTesting?"A testar…":"Testar email PTisp"}</Button>
        {mailTest&&<p role="status" className="mt-2 text-sm">{mailTest}</p>}
        <div className="mt-4 border-t pt-4 space-y-3">
          <h3 className="font-semibold text-sm">Documentação privada do gabinete</h3>
          <p className="text-xs text-muted-foreground">O guia e a apresentação em PDF são guardados na área privada e anexados ao email de acompanhamento. A brochura comercial e o PowerPoint estão disponíveis apenas no gabinete.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="affiliate-guide">Guia do afiliado</Label><Input id="affiliate-guide" type="file" accept=".pdf,application/pdf" onChange={event=>selectPdf(event.target.files?.[0],setGuide)} /></div>
            <div><Label htmlFor="affiliate-presentation">Apresentação para empresas</Label><Input id="affiliate-presentation" type="file" accept=".pdf,application/pdf" onChange={event=>selectPdf(event.target.files?.[0],setPresentation)} /></div>
          </div>
          {docsReady?<p className="text-sm text-emerald-700">O guia e a apresentação estão disponíveis no gabinete e nos emails privados.</p>:<p className="text-sm text-muted-foreground">Documentação por carregar ou indisponível.</p>}
          <ul className="text-sm space-y-1"><li>Brochura comercial (PDF): {commercialDocs.includes("brochura")?"disponível no gabinete":"indisponível"}</li><li>Apresentação comercial (PPTX): {commercialDocs.includes("powerpoint")?"disponível no gabinete":"indisponível"}</li></ul>
          <Button type="button" variant="outline" disabled={!guide||!presentation||docsBusy} onClick={()=>void saveDocs()}>{docsBusy?"A guardar…":"Atualizar documentos privados"}</Button>
        </div>
      </section>
      <section className="rounded-2xl border border-amber-500/30 bg-card p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-amber-600" />
          <h2 className="font-display text-lg font-bold">
            Fila de Contribuições dos Afiliados ({pendingContributions.length} pendentes — Conta 0/5 → 5/5)
          </h2>
        </div>

        {pendingContributions.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">Sem contribuições de afiliados pendentes neste momento.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {pendingContributions.map((item) => {
              const refCode = item.fonte.replace(AFFILIATE_CONTRIBUTION_PREFIX, "");
              return (
                <div key={item.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    {item.imagem_url ? (
                      <img src={item.imagem_url} alt={item.nome} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                    ) : null}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-foreground">{item.nome}</span>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                          {item.tipo === "afiliado_foto" ? "Foto Real" : "Ficha Grátis"}
                        </span>
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-800">
                          Afiliado: {refCode}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{item.concelho}</p>
                      {item.descricao_pt ? <p className="text-xs text-foreground/80">{item.descricao_pt}</p> : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => handleApproveContribution(item, false)}
                      className="gap-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Aprovar contribuição
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === item.id || item.tipo !== "afiliado_ficha"}
                      onClick={() => handleApproveContribution(item, true)}
                      className="gap-1 rounded-full"
                    >
                      Aprovar + Criar rascunho
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busyId === item.id}
                      onClick={() => handleStatusUpdate(item.id, "rejeitado")}
                      className="text-destructive"
                    >
                      Rejeitar
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-6">
          <h3 className="font-display text-lg font-bold">Afiliados & Embaixadores ({affiliates.length})</h3>
          {affiliates.map((af) => {
            const code = extractAffiliateCode(af.descricao_pt) || af.slug.replace(/^afiliado-/, "");
            const approved = getApprovedCountForCode(code);
            const unlocked = approved >= AMBASSADOR_GOAL;
            const audit=mailRows?.find(row=>row.id===af.id);
            return (
              <div
                key={af.id}
                onClick={() => {setEditingSug({ ...af }); setIssuedKey(null);}}
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  editingSug?.id === af.id ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-foreground">{af.nome}</p>
                    <p className="text-xs text-muted-foreground">Código: <strong>{code}</strong> • {af.concelho} ({af.pais || "Portugal"})</p>
                    <p className="text-xs text-muted-foreground">Adesão: {af.created_at ? new Date(af.created_at).toLocaleDateString("pt-PT") : "—"}</p>
                    <p className="mt-1 text-xs">Boas-vindas: {mailLabel(audit?.boas_vindas)} · Empresa: {mailLabel(audit?.aviso_empresa)}</p>
                    <p className="text-xs">Ligação de acesso: {audit?.confirmado_em?"Confirmada em "+new Date(audit.confirmado_em).toLocaleString("pt-PT"):mailLabel(audit?.acesso)}</p>
                    <p className="text-xs">Acompanhamento: {audit?.acompanhamento?mailLabel(audit.acompanhamento):"Ainda não enviado"}</p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${unlocked ? "bg-emerald-500/15 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                      {approved}/{AMBASSADOR_GOAL} {unlocked ? "EMBAIXADOR" : ""}
                    </span>
                    {unlocked ? (
                      <a
                        href={`/embaixador/${code}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1 flex items-center justify-end gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        Ver Perfil Público <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-6">
          {!editingSug ? (
            <div className="flex h-56 items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
              Seleciona uma adesão para consultar os dados e o contacto privado. Não precisas de entrar no painel do afiliado.
            </div>
          ) : (
            <form onSubmit={handleSaveSugestao} className="space-y-4 rounded-2xl border border-border bg-card p-5">
              <h3 className="font-display text-lg font-bold">Dados da adesão</h3>
              {editingSug.tipo===AFFILIATE_TIPO&&<div className="rounded-xl border bg-background p-3 space-y-2">
                <h4 className="font-semibold text-sm">Acompanhamento do afiliado</h4>
                <p className="text-xs text-muted-foreground">Envia uma mensagem personalizada com os dois PDFs anexados, o código, o QR e os próximos passos. Apenas uma tentativa por registo, sem reenvio automático.</p>
                <Button type="button" size="sm" variant="outline" disabled={!mailRows||!docsReady||!!busyId||editingSug.estado!=="ativo"||mailRows.some(row=>row.id===editingSug.id&&(!!row.acompanhamento||row.modo==="embaixador"))} onClick={()=>void handleFollowup(editingSug)}>Enviar acompanhamento</Button>
              </div>}
              <p className="text-sm break-all"><strong>Email:</strong> {contactInfo?.id===editingSug.id?contactInfo.email:"A consultar…"}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Nome *</Label>
                  <Input required value={editingSug.nome} onChange={(e) => setEditingSug({ ...editingSug, nome: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Localidade / Concelho</Label>
                  <Input value={editingSug.concelho} onChange={(e) => setEditingSug({ ...editingSug, concelho: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">País</Label>
                  <Input value={editingSug.pais} onChange={(e) => setEditingSug({ ...editingSug, pais: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Estado</Label>
                  <Input value={editingSug.estado} onChange={(e) => setEditingSug({ ...editingSug, estado: e.target.value })} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Foto de Perfil (URL)</Label>
                  <Input value={editingSug.imagem_url} onChange={(e) => setEditingSug({ ...editingSug, imagem_url: e.target.value })} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Biografia de Embaixador</Label>
                  <Textarea rows={3} value={editingSug.bio_embaixador} onChange={(e) => setEditingSug({ ...editingSug, bio_embaixador: e.target.value })} />
                </div>
              </div>
              <details className="rounded-lg border border-border p-3"><summary className="cursor-pointer text-xs text-muted-foreground">Recuperação de acesso (apenas a pedido do afiliado)</summary>
              {issuedKey?.id===editingSug.id ? <div className="space-y-2 rounded-xl border border-primary/40 p-3 text-sm">
                <p className="font-semibold">Nova chave (visível nesta sessão)</p>
                <p className="text-xs">Contacto registado: {issuedKey.email}</p>
                <Input readOnly value={issuedKey.key} aria-label="Nova chave privada" className="font-mono text-xs" />
                <Button type="button" variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(issuedKey.key);setMsg("Chave copiada.");}catch{setMsg("Copia manualmente a chave.");}}}>Copiar chave</Button>
              </div> : null}
              <Button type="button" variant="outline" disabled={busyId===editingSug.id} onClick={()=>void handleResetAccess(editingSug)}>Repor chave privada</Button>
              </details>
              <Button type="submit" disabled={busyId === editingSug.id} className="gap-1.5 rounded-full">
                <Save className="h-4 w-4" />
                Guardar Perfil
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

