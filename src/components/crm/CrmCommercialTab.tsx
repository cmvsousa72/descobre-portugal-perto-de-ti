import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, Plus, Search, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";

const STAGES = [
  ["identificado", "Por contactar"], ["contactado", "Contactado"], ["reuniao", "Reunião"],
  ["proposta", "Proposta"], ["negociacao", "Negociação"], ["ganho", "Contrato ganho"], ["perdido", "Encerrado"],
] as const;
type Stage = (typeof STAGES)[number][0];
type Lead = {
  id?: string; entidade: string; tipo: "municipio" | "empresa" | "parceiro"; concelho: string;
  contacto: string; email: string; telefone: string; estado: Stage; valor: number;
  proxima_acao: string; data_seguimento: string | null; notas: string;
};
const empty = (): Lead => ({ entidade: "", tipo: "municipio", concelho: "", contacto: "", email: "",
  telefone: "", estado: "identificado", valor: 0, proxima_acao: "", data_seguimento: null, notas: "" });
const euro = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const stageLabel = (s: Stage) => STAGES.find(([value]) => value === s)?.[1] ?? s;

export function CrmCommercialTab() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [edit, setEdit] = useState<Lead | null>(null);
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<Stage | "all">("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function load() {
    if (!supabase) { setFailed(true); setMessage("Supabase indisponível."); setLoading(false); return; }
    setLoading(true);
    setFailed(false);
    const all: Lead[] = [];
    try {
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("pt365_crm_oportunidades").select("*")
          .order("atualizado_em", { ascending: false }).order("id").range(offset, offset + 499);
        if (error) throw error;
        all.push(...((data ?? []) as Lead[]));
        if ((data?.length ?? 0) < 500) break;
      }
      setLeads(all);
    } catch (error) {
      setFailed(true); setMessage("Não foi possível carregar o CRM. Confirma a instalação e as permissões. " + (error as { message?: string }).message);
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !edit) return;
    setBusy(true); setFailed(false); setMessage("");
    try {
      const { id, ...values } = edit;
      const payload = { ...values, entidade: values.entidade.trim(), atualizado_em: new Date().toISOString() };
      if (!payload.entidade || !Number.isFinite(payload.valor) || payload.valor < 0) throw new Error("Verifica os campos.");
      const result = id
        ? await supabase.from("pt365_crm_oportunidades").update(payload).eq("id", id).select("id").single()
        : await supabase.from("pt365_crm_oportunidades").insert(payload).select("id").single();
      if (result.error) throw result.error;
      setEdit(null); setMessage("Oportunidade guardada."); await load();
    } catch (error) { setFailed(true); setMessage((error as { message?: string }).message || "Erro ao guardar."); }
    finally { setBusy(false); }
  }
  const visible = leads.filter((lead) =>
    (stage === "all" || lead.estado === stage) &&
    [lead.entidade, lead.concelho, lead.contacto, lead.email].join(" ").toLowerCase().includes(search.toLowerCase()));
  const active = leads.filter((l) => !["ganho", "perdido"].includes(l.estado));
  const localToday = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon" }).format(new Date());
  const due = active.filter((l) => l.data_seguimento && l.data_seguimento <= localToday).length;
  const isMunicipio = (l: Lead) => l.tipo === "municipio";
  const setField = <K extends keyof Lead>(key: K, value: Lead[K]) => setEdit((prev) => prev ? { ...prev, [key]: value } : prev);

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-display text-2xl font-bold">CRM Comercial</h2><p className="text-sm text-muted-foreground">Municípios, empresas, contactos, propostas e seguimentos.</p></div>
      <Button onClick={() => setEdit(empty())} disabled={loading || failed || busy}><Plus className="mr-2 h-4 w-4" /> Nova oportunidade</Button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[["Municípios", leads.filter(isMunicipio).length], ["Oportunidades abertas", active.length],
        ["Valor potencial", euro(active.reduce((sum, l) => sum + Number(l.valor), 0))], ["Seguimentos a fazer", due]]
        .map(([label, value]) => <div key={label} className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></div>)}
    </div>
    {message && <p role="status" className={failed ? "rounded-xl bg-destructive/10 p-3 text-sm text-destructive" : "rounded-xl bg-muted p-3 text-sm"}>{message}</p>}
    {edit && <form onSubmit={save} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h3 className="font-semibold">{edit.id ? "Editar oportunidade" : "Nova oportunidade"}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">Entidade<Input required maxLength={160} value={edit.entidade} onChange={(e) => setField("entidade", e.target.value)} /></label>
        <label className="space-y-1 text-sm font-medium">Tipo<select className="block h-10 w-full rounded-md border bg-background px-3" value={edit.tipo} onChange={(e) => setField("tipo", e.target.value as Lead["tipo"])}><option value="municipio">Município</option><option value="empresa">Empresa</option><option value="parceiro">Parceiro</option></select></label>
        {([["concelho","Concelho"],["contacto","Pessoa / departamento"],["email","Email"],["telefone","Telefone"],["proxima_acao","Próxima ação"]] as const).map(([field,label]) =>
          <label key={field} className="space-y-1 text-sm font-medium">{label}<Input value={edit[field]} onChange={(e) => setField(field,e.target.value)} /></label>)}
        <label className="space-y-1 text-sm font-medium">Estado<select className="block h-10 w-full rounded-md border bg-background px-3" value={edit.estado} onChange={(e) => setField("estado",e.target.value as Stage)}>{STAGES.map(([v,l]) => <option value={v} key={v}>{l}</option>)}</select></label>
        <label className="space-y-1 text-sm font-medium">Valor da proposta (€)<Input type="number" min={0} step="0.01" value={edit.valor} onChange={(e) => setField("valor",Number(e.target.value))} /></label>
        <label className="space-y-1 text-sm font-medium">Data de seguimento<Input type="date" value={edit.data_seguimento ?? ""} onChange={(e) => setField("data_seguimento",e.target.value || null)} /></label>
      </div>
      <label className="block space-y-1 text-sm font-medium">Notas<Textarea rows={4} value={edit.notas} onChange={(e) => setField("notas",e.target.value)} /></label>
      <div className="flex flex-wrap gap-2"><Button disabled={busy}><Save className="mr-2 h-4 w-4" />Guardar</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setEdit(null)}><X className="mr-2 h-4 w-4" />Descartar edição</Button></div>
    </form>}
    <div className="flex flex-wrap items-center gap-2"><div className="relative min-w-[180px] flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Pesquisar entidade ou contacto" value={search} onChange={(e) => setSearch(e.target.value)} /></div><select aria-label="Filtrar por estado" className="h-10 rounded-md border bg-background px-3 text-sm" value={stage} onChange={(e) => setStage(e.target.value as Stage | "all")}><option value="all">Todos os estados</option>{STAGES.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select><Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button></div>
    {loading ? <p className="text-sm text-muted-foreground">A carregar oportunidades…</p> : !failed && visible.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhuma oportunidade encontrada.</p> : null}
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{visible.map((lead) => <article key={lead.id} className="space-y-2 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{lead.entidade}</h3><span className="rounded-full bg-secondary px-2 py-1 text-xs">{stageLabel(lead.estado)}</span></div>
      <p className="text-xs text-muted-foreground">{lead.tipo === "municipio" ? "Município" : lead.tipo === "empresa" ? "Empresa" : "Parceiro"} · {lead.concelho || "Sem concelho"}</p>
      <p className="font-bold">{euro(Number(lead.valor))}</p>
      {lead.contacto && <p className="text-sm">{lead.contacto}</p>}{lead.proxima_acao && <p className="flex gap-2 text-sm"><CalendarClock className="h-4 w-4 shrink-0" />{lead.proxima_acao}{lead.data_seguimento ? " · " + lead.data_seguimento : ""}</p>}
      <Button size="sm" variant="outline" onClick={() => setEdit({...lead})}>Editar</Button>
    </article>)}</div>
  </section>;
}
