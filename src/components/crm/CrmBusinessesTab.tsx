import {
  Building2,
  Check,
  CheckCircle2,
  Euro,
  Loader2,
  Mail,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  extractAffiliateRefFromEmpresa,
  getPlanRevenueEur,
  isTestEmpresa,
  getCommissionEstimate,
  affiliateCodes,
  type CrmSugestaoRecord,
  type CrmEmpresaRecord,
} from "@/lib/crm-curadoria";
import { supabase } from "@/lib/supabase";

interface CrmBusinessesTabProps {
  empresas: CrmEmpresaRecord[];
  sugestoes?: CrmSugestaoRecord[];
  onRefresh: () => Promise<void>;
  initialFilter?:string;
}

function emptyEmpresa(): CrmEmpresaRecord {
  return {
    id: "",
    nome: "",
    slug: "",
    area: "comercio_local",
    categoria: "gastronomy",
    distrito: "faro",
    concelho: "Silves",
    whatsapp: "",
    email: "",
    website: "",
    descricao: "",
    plano: "comercio_local",
    periodo: "anual",
    estado: "pendente",
    codigo_fundador: "",
    origem: "pre_carregada",
    destaque: false,
    created_at: new Date().toISOString(),
  };
}

export function CrmBusinessesTab({ empresas, sugestoes=[], onRefresh,initialFilter="" }: CrmBusinessesTabProps) {
  const registeredCodes=affiliateCodes(sugestoes);
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter==="@pending"?"pendente":initialFilter==="@active"?"ativo":initialFilter==="@renewals"?"renovacoes":"todos");
  const [query, setQuery] = useState(initialFilter.startsWith("@")?"":initialFilter);
  const [editing, setEditing] = useState<CrmEmpresaRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const filtered = empresas.filter((e) => {
    if(statusFilter==="renovacoes"){const expiry=Date.parse(e.data_expiracao??"");if(isTestEmpresa(e)||e.estado!=="ativo"||!(expiry>Date.now()&&expiry<=Date.now()+31*86400000))return false;}
    else if (statusFilter !== "todos" && e.estado !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      e.nome.toLowerCase().includes(q) ||
      e.concelho.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.codigo_fundador.toLowerCase().includes(q)
    );
  });
  const handleQuickApprove = async (emp: CrmEmpresaRecord) => {
    if (!supabase) return;
    setSaving(true);
    try {
      if (isTestEmpresa(emp)||!window.confirm(`Confirmaste manualmente o pagamento e o plano de "${emp.nome}"? A ficha será publicada pelo período contratado. Não é efetuada nenhuma cobrança.`)) return;
      const {data,error}=await supabase.rpc("pt365_admin_ativar_empresa",{p_id:emp.id});
      if(error||typeof data!=="string")throw new Error(error?.message||"Ativação não confirmada; sincroniza a ficha.");
      if(editing?.id===emp.id)setEditing({...editing,estado:"ativo",data_expiracao:data});
      setMsg(`"${emp.nome}" aprovada até ${new Date(data).toLocaleDateString("pt-PT")}.`);
      if (emp.email) {
        const subject = encodeURIComponent(`Bem-vindo ao Portugal365 — ${emp.nome} já está ativo!`);
        const body = encodeURIComponent(
          `Olá!\n\nA ficha da sua empresa "${emp.nome}" (${emp.concelho}) já está ativa no Portugal365 com 0% de comissões.\n\nCumprimentos,\nEquipa Portugal365`,
        );
        window.open(`mailto:${emp.email}?subject=${subject}&body=${body}`, "_blank");
      }
      await onRefresh();
    } catch(e){setMsg(e instanceof Error?e.message:"Erro ao ativar.");} finally {
      setSaving(false);
    }
  };

  const handleRenew = async (emp: CrmEmpresaRecord) => {
    if(!supabase||isTestEmpresa(emp)||!["ativo","expirado"].includes(emp.estado))return;
    if(!window.confirm(`Confirmaste manualmente o pagamento da renovação de "${emp.nome}"? Isto apenas prolonga a ficha, sem cobrança.`))return;
    setSaving(true);
    try {
      const {data,error}=await supabase.rpc("pt365_admin_renovar_empresa",{p_id:emp.id,p_validade_anterior:emp.data_expiracao??null});
      if(error||typeof data!=="string")throw new Error(error?.message||"Renovação não confirmada.");
      if(editing?.id===emp.id)setEditing({...editing,estado:"ativo",data_expiracao:data});
      setMsg(`Renovação registada até ${new Date(data).toLocaleDateString("pt-PT")}.`);
      await onRefresh();
    }catch(e){setMsg(e instanceof Error?e.message:"Erro na renovação.");}
    finally{setSaving(false);}
  };
  const handleMarkCommissionPaid = async (emp: CrmEmpresaRecord) => {
    if (!supabase) return;
    const { refCode } = extractAffiliateRefFromEmpresa(emp);
    const estimate=getCommissionEstimate(emp,empresas,registeredCodes);
    if (!refCode || !estimate.eligible || estimate.commissionPaid) return;
    const entered=window.prompt("Valor efetivamente pago ao afiliado (€). Consulta o comprovativo; não introduzas uma estimativa.");
    if(entered===null||!/^[0-9]+([.,][0-9]{1,2})?$/.test(entered.trim()))return;
    const paid=Number(entered.replace(",","."));if(!Number.isFinite(paid)||paid<=0||paid>100000)return;
    if(!window.confirm("Confirmas que já pagaste "+paid.toFixed(2)+" € ao afiliado? Esta operação regista o valor, não efetua o pagamento."))return;
    setSaving(true);
    try {
      const updatedCode = `${refCode} [PAGO]`;
      const {data,error}=await supabase.rpc("pt365_afiliado_comissao_registar",{p_id:emp.id,p_codigo_anterior:emp.codigo_fundador,p_valor:paid});
      if(error||data!==true)throw new Error(error?.message||"Comissão não confirmada.");
      if (editing?.id === emp.id) setEditing({ ...editing, codigo_fundador: updatedCode });
      setMsg(`Comissão do afiliado "${refCode}" marcada como PAGA!`);
      await onRefresh();
    } catch(e){setMsg(e instanceof Error?e.message:"Erro ao registar comissão.");} finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !supabase) return;
    setSaving(true);
    setMsg(null);
    try {
      const slug =
        editing.slug.trim() ||
        editing.nome
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");

      const payload = {
        nome: editing.nome.trim(),
        slug,
        area: editing.area.trim() || "comercio_local",
        categoria: editing.categoria.trim() || "gastronomy",
        distrito: editing.distrito.trim().toLowerCase(),
        concelho: editing.concelho.trim(),
        whatsapp: editing.whatsapp.trim(),
        email: editing.email.trim(),
        website: editing.website.trim() || null,
        descricao: editing.descricao.trim(),
        plano: editing.plano.trim() || "comercio_local",
        periodo: editing.periodo.trim() || "anual",
        // Creation is always pending. Status changes use the separate confirmed actions.
        ...(isCreating?{estado:"pendente"}:{}),
        codigo_fundador: editing.codigo_fundador.trim() || null,
        destaque: editing.destaque,
      };

      if (isCreating) {
        const { data,error } = await supabase.from("empresas").insert({ ...payload, origem: "pre_carregada" }).select("id");
        if (error || data?.length!==1 || !data[0]?.id) throw new Error(error?.message||"Criação não confirmada.");
        setEditing({...editing,id:String(data[0].id),slug});
        setIsCreating(false);
        setMsg("Nova empresa criada com sucesso!");
      } else {
        const { data,error } = await supabase.from("empresas").update(payload).eq("id", editing.id).select("id");
        if (error||data?.length!==1) throw new Error(error?.message||"Alteração não confirmada.");
        setMsg("Dados da empresa atualizados com sucesso!");
      }
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Erro ao guardar empresa.");
    } finally {
      setSaving(false);
    }
  };
  const handleDelete = async () => {
    if (!editing || isCreating || !supabase) return;
    if (!window.confirm(`Desativar a empresa "${editing.nome}"? O seu registo e histórico são conservados.`)) return;
    setSaving(true);
    try {
      const {data,error}=await supabase.from("empresas").update({estado:"expirado"}).eq("id",editing.id).select("id");
      if(error||data?.length!==1)throw new Error(error?.message||"Desativação não confirmada.");
      setMsg("Empresa desativada.");
      setEditing(null);
      await onRefresh();
    } catch(e){setMsg(e instanceof Error?e.message:"Erro ao desativar.");} finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap gap-2">
          {(["todos", "pendente", "ativo", "expirado", "renovacoes"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st ? "bg-primary text-primary-foreground" : "bg-muted text-foreground/80"
              }`}
            >
              {st==="renovacoes"?"Renovações próximas":st}
            </button>
          ))}
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setIsCreating(true);
            setEditing(emptyEmpresa());
            setMsg(null);
          }}
          className="gap-1.5 rounded-full"
        >
          <Plus className="h-4 w-4" />
          Nova Empresa / Parceiro
        </Button>
      </div>

      {msg ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">Confirma os pagamentos no Stripe antes de ativar ou renovar. As comissões são estimativas pelo patamar atual sobre o preço do plano; liquida apenas após confirmar o valor líquido. Nenhuma destas ações efetua cobranças.</p>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pesquisar empresa por nome, concelho, email ou código de afiliado..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="max-h-[700px] space-y-2.5 overflow-y-auto pr-1 lg:col-span-5">
          {filtered.map((emp) => {
            const rev = isTestEmpresa(emp) ? 0 : getPlanRevenueEur(emp.plano, emp.periodo);
            const {refCode,commissionPaid,eligible,estimated,rate}=getCommissionEstimate(emp,empresas,registeredCodes);
            return (
              <div
                key={emp.id}
                onClick={() => {
                  setIsCreating(false);
                  setEditing({ ...emp });
                }}
                className={`cursor-pointer rounded-xl border p-3.5 transition ${
                  editing?.id === emp.id && !isCreating ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-foreground">{emp.nome}{isTestEmpresa(emp) && <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs">Teste — conservado</span>}</p>
                    <p className="text-xs text-muted-foreground">{emp.concelho} ({emp.distrito}) • {emp.plano} ({rev}€)</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${emp.estado === "ativo" ? "bg-emerald-500/15 text-emerald-700" : "bg-amber-500/15 text-amber-800"}`}>
                    {emp.estado}
                  </span>
                </div>
                {refCode ? (
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-muted/60 px-2.5 py-1 text-xs">
                    <span>Afiliado: <strong>{refCode}</strong>{eligible&&!commissionPaid? ` · ${(rate*100).toFixed(0)}% · estimativa ${estimated.toFixed(2)}€`:""}</span>
                    <span className={commissionPaid ? "font-bold text-emerald-700" : "font-bold text-amber-700"}>
                      {commissionPaid ? "PAGA" : eligible?"POR VALIDAR":"SEM COMISSÃO CONFIRMADA"}
                    </span>
                  </div>
                ) : null}
                {emp.data_expiracao&&emp.estado!=="pendente"&&<p className="mt-1 text-xs text-muted-foreground">Validade: {new Date(emp.data_expiracao).toLocaleDateString("pt-PT")}</p>}
                {emp.estado === "pendente" && !isTestEmpresa(emp)? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      void handleQuickApprove(emp);
                    }}
                    className="mt-2.5 h-7 gap-1 rounded-full bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3 w-3" />
                    Confirmar pagamento e ativar
                  </Button>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="lg:col-span-7">
          {!editing ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
              Seleciona uma empresa à esquerda para editar todos os campos, associar afiliado ou liquidar comissão.
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="font-display text-lg font-bold">
                  {isCreating ? "Registar Nova Empresa" : `Editar Empresa: ${editing.nome}`}
                </h3>
                {!isCreating ? (
                  <Button type="button" variant="destructive" size="sm" onClick={handleDelete} className="gap-1 rounded-full">
                    <Trash2 className="h-3.5 w-3.5" />
                    Desativar
                  </Button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Nome *</Label>
                  <Input required value={editing.nome} onChange={(e) => setEditing({ ...editing, nome: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Slug</Label>
                  <Input value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Plano (comercio_local / operador_turistico / multi_experiencia)</Label>
                  <Input value={editing.plano} onChange={(e) => setEditing({ ...editing, plano: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Período (anual / semestral)</Label>
                  <Input value={editing.periodo} onChange={(e) => setEditing({ ...editing, periodo: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Área (turismo / comercio_local)</Label>
                  <Input value={editing.area} onChange={(e) => setEditing({ ...editing, area: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Categoria (tours / gastronomy / markets)</Label>
                  <Input value={editing.categoria} onChange={(e) => setEditing({ ...editing, categoria: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Distrito</Label>
                  <Input value={editing.distrito} onChange={(e) => setEditing({ ...editing, distrito: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Concelho</Label>
                  <Input value={editing.concelho} onChange={(e) => setEditing({ ...editing, concelho: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">WhatsApp / Telefone</Label>
                  <Input value={editing.whatsapp} onChange={(e) => setEditing({ ...editing, whatsapp: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email</Label>
                  <Input value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Website</Label>
                  <Input value={editing.website} onChange={(e) => setEditing({ ...editing, website: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Estado</Label>
                  <p className="rounded-md border p-2 text-sm">{isCreating?"Pendente":editing.estado}</p>
                  {!isCreating&&editing.data_expiracao&&editing.estado!=="pendente"&&<p className="text-xs">Validade: {new Date(editing.data_expiracao).toLocaleDateString("pt-PT")}</p>}
                  {!isCreating&&!isTestEmpresa(editing)&&["ativo","expirado"].includes(editing.estado)&&<Button type="button" size="sm" variant="outline" disabled={saving} onClick={()=>void handleRenew(editing)}>Registar renovação confirmada</Button>}
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Código do afiliado (ex.: joao-silva-123)</Label>
                  <div className="flex gap-2">
                    <Input value={editing.codigo_fundador} onChange={(e) => setEditing({ ...editing, codigo_fundador: e.target.value })} />
                    {!isCreating && empresas.some(e=>e.id===editing.id&&e.codigo_fundador===editing.codigo_fundador&&getCommissionEstimate(e,empresas,registeredCodes).eligible) && !extractAffiliateRefFromEmpresa(editing).commissionPaid ? (
                      <Button type="button" variant="outline" size="sm" onClick={() => handleMarkCommissionPaid(editing)} className="shrink-0 gap-1">
                        <Euro className="h-3.5 w-3.5" />
                        Marcar Paga
                      </Button>
                    ) : null}
                  </div>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Descrição, Morada & Horários</Label>
                  <Textarea rows={3} value={editing.descricao} onChange={(e) => setEditing({ ...editing, descricao: e.target.value })} />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3">
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <input type="checkbox" checked={editing.destaque} onChange={(e) => setEditing({ ...editing, destaque: e.target.checked })} />
                  Destaque Ativo
                </label>
                <Button type="submit" disabled={saving} className="gap-1.5 rounded-full">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Guardar Empresa
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

