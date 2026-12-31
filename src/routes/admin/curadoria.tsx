import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Loader2, Lock } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CrmWorkspaceShell } from "@/components/crm/CrmWorkspaceShell";
import { CrmGrowthTab } from "@/components/crm/CrmGrowthTab";
import { CrmTodayTab } from "@/components/crm/CrmTodayTab";
import { crmSearch, requiredCrmData, validCrmTab, type CrmTabId } from "@/lib/crm-workspace";
import { CrmCommunityTab } from "@/components/crm/CrmCommunityTab";
import { CrmAffiliatesTab } from "@/components/crm/CrmAffiliatesTab";
import { CrmQrPartnersTab } from "@/components/crm/CrmQrPartnersTab";
import { CrmCommercialTab } from "@/components/crm/CrmCommercialTab";
import { CrmSiteEditorTab } from "@/components/crm/CrmSiteEditorTab";
import { CrmBusinessesTab } from "@/components/crm/CrmBusinessesTab";
import { CrmDashboardTab } from "@/components/crm/CrmDashboardTab";
import { CrmMarketingStudio } from "@/components/crm/CrmMarketingStudio";
import { CrmIndicatorsTab } from "@/components/crm/CrmIndicatorsTab";
import { CrmMunicipalAgenda } from "@/components/crm/CrmMunicipalAgenda";
import { CrmPhotoTab } from "@/components/crm/CrmPhotoTab";
import { CrmPlacesTab } from "@/components/crm/CrmPlacesTab";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  mapRowToCrmPlace,
  type CrmEmpresaRecord,
  type CrmMarketingPost,
  type CrmPlaceRecord,
  type CrmSugestaoRecord,
} from "@/lib/crm-curadoria";
import { PHOTO_TABLES, isPhotoProductionHost } from "@/lib/crm-photos";
import { CONTACT_EMAIL } from "@/lib/contact";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/admin/curadoria")({
  validateSearch: crmSearch,
  head: () => ({
    meta: [
      { title: "Portugal365 — Gestão" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CuradoriaCrmPage,
});

/** Before the optional external SQL is installed, preserve access for the existing verified owner only.
 * New modules are always protected by database RLS; their controls are disabled when their tables are absent.
 * Never grant fallback access on an explicit denial or any other RPC error.
 */
async function checkAdminAccess(): Promise<boolean> {
  if (!supabase) return false;
  const { data: allowed, error } = await supabase.rpc("pt365_is_admin");
  if (!error) return allowed === true;
  if (error.code !== "PGRST202" && error.code !== "42883") return false;
  // Validate the identity with Supabase Auth rather than trusting browser session metadata.
  const { data, error: userError } = await supabase.auth.getUser();
  return !userError && Boolean(data.user?.email_confirmed_at) &&
    data.user?.email?.toLowerCase() === CONTACT_EMAIL.toLowerCase();
}

function CuradoriaCrmPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [production,setProduction]=useState(false);
  useEffect(()=>setProduction(isPhotoProductionHost(window.location.hostname)),[]);
  const activeTab=Route.useSearch().tab??"hoje";
  const navigate=Route.useNavigate();
  const [selection,setSelection]=useState<{tab:CrmTabId;filter?:string;photo?:string;revision:number}>({tab:activeTab,revision:0});
  const [refresh,setRefresh]=useState(0);
  const [editorDirty,setEditorDirty]=useState(false);
  const [loadingAll,setLoadingAll]=useState(false);
  const [loadedFor,setLoadedFor]=useState<CrmTabId|null>(null);
  const [loadErrors,setLoadErrors]=useState<string[]>([]);
  const requestId=useRef(0);
  const [places,setPlaces]=useState<CrmPlaceRecord[]>([]);
  const [empresas,setEmpresas]=useState<CrmEmpresaRecord[]>([]);
  const [sugestoes,setSugestoes]=useState<CrmSugestaoRecord[]>([]);
  const marketingPosts:CrmMarketingPost[]=[];
  const filter=selection.tab===activeTab?selection.filter??"":"";
  function go(tab:CrmTabId,filter?:string,photo?:string){
    if(editorDirty&&!window.confirm("Tens alterações por guardar no editor. Queres sair sem as gravar?"))return;
    setEditorDirty(false);
    setSelection(previous=>({tab,...(filter!==undefined?{filter}:{}),...(photo!==undefined?{photo}:{}),revision:previous.revision+1}));
    void navigate({search:{tab}});
  }
  function openPhoto(key:string){go("fotografias",undefined,key);}
  const loadAllData=async()=>{
    const needed=requiredCrmData(activeTab);
    if(!supabase||!needed.length){setLoadErrors([]);setLoadedFor(activeTab);setLoadingAll(false);return;}
    const run=++requestId.current;
    setLoadingAll(true);setLoadErrors([]);
    const client=supabase;
    // Do not silently hide older affiliates/businesses when the project grows past the API page limit.
    async function readAll(table:"empresas"|"comercio_local_sugestoes",dateColumn:"criado_em"|"created_at"){
      const rows=new Map<string,Record<string,unknown>>();
      for(let offset=0;;offset+=500){
        const {data,error}=await client.from(table).select("*").order(dateColumn,{ascending:false}).order("id",{ascending:false}).range(offset,offset+499);
        if(error)return {data:[...rows.values()],error};
        for(const row of (data??[]) as Record<string,unknown>[])rows.set(String(row["id"]),row);
        if((data?.length??0)<500)return {data:[...rows.values()],error:null};
      }
    }
    try {
      const [placeResult, eResult, sResult] = await Promise.all([
        (async () => {
          if(!needed.includes("places"))return {rows:[] as Record<string,unknown>[],error:null};
          if (!supabase) return { rows: [] as Array<Record<string, unknown>>, error: "Supabase indisponível." };
          const sourceResults = await Promise.all(PHOTO_TABLES.map(async tabela=>{
            const rows: Array<Record<string, unknown>>=[];
            for(let offset=0;;offset+=500){
              const {data,error}=await supabase!.from(tabela).select("*").order("id").range(offset,offset+499);
              if(error)return {rows,error:tabela+": "+error.message};
              rows.push(...((data??[]) as Array<Record<string,unknown>>).map(row=>({...row,origem_tabela:tabela,categoria:tabela==="recursos_turisticos"?row["categoria"]:tabela,subtipo:row["subtipo"]??row["tipo"]})));
              if((data?.length??0)<500)return {rows,error:null};
            }
          }));
          return {rows:sourceResults.flatMap(r=>r.rows),error:sourceResults.map(r=>r.error).filter(Boolean).join("; ")||null};
        })(),
        needed.includes("empresas")?readAll("empresas","criado_em"):Promise.resolve({data:[],error:null}),
        needed.includes("sugestoes")?readAll("comercio_local_sugestoes","created_at"):Promise.resolve({data:[],error:null}),
      ]);
      if(run!==requestId.current)return;
      setLoadErrors([
        placeResult.error ? "Locais: " + placeResult.error : "",
        eResult.error ? "Empresas: " + eResult.error.message : "",
        sResult.error ? "Sugestões: " + sResult.error.message : "",
      ].filter(Boolean));
      const allPlaceRows = placeResult.rows;
      const eRows = eResult.data;
      const sRows = sResult.data;
      if(needed.includes("places"))setPlaces(allPlaceRows.map(mapRowToCrmPlace));

      if(needed.includes("empresas"))setEmpresas(
        ((eRows ?? []) as Array<Record<string, unknown>>).map((r) => ({
          id: String(r["id"] ?? ""),
          nome: String(r["nome"] ?? ""),
          slug: String(r["slug"] ?? ""),
          area: String(r["area"] ?? ""),
          categoria: String(r["categoria"] ?? ""),
          distrito: String(r["distrito"] ?? ""),
          concelho: String(r["concelho"] ?? ""),
          whatsapp: String(r["whatsapp"] ?? ""),
          email: String(r["email"] ?? ""),
          website: String(r["website"] ?? ""),
          descricao: String(r["descricao"] ?? ""),
          plano: String(r["plano"] ?? ""),
          periodo: String(r["periodo"] ?? "anual"),
          estado: String(r["estado"] ?? "pendente"),
          codigo_fundador: String(r["codigo_fundador"] ?? ""),
          origem: String(r["origem"] ?? ""),
          destaque: Boolean(r["destaque"]),
          created_at: String(r["criado_em"] ?? r["created_at"] ?? ""),
          data_expiracao: typeof r["data_expiracao"]==="string"?r["data_expiracao"]:null,
          pt365_ativado_em: typeof r["pt365_ativado_em"]==="string"?r["pt365_ativado_em"]:null,
          pt365_bonus_lancamento: Boolean(r["pt365_bonus_lancamento"]),
        })),
      );

      if(needed.includes("sugestoes"))setSugestoes(
        ((sRows ?? []) as Array<Record<string, unknown>>).map((r) => ({
          id: String(r["id"] ?? ""),
          slug: String(r["slug"] ?? ""),
          nome: String(r["nome"] ?? ""),
          tipo: String(r["tipo"] ?? ""),
          distrito: String(r["distrito"] ?? ""),
          concelho: String(r["concelho"] ?? ""),
          descricao_pt: String(r["descricao_pt"] ?? ""),
          imagem_url: String(r["imagem_url"] ?? ""),
          pais: String(r["pais"] ?? "Portugal"),
          bio_embaixador: String(r["bio_embaixador"] ?? ""),
          email_contacto: String(r["email_contacto"] ?? ""),
          telefone: String(r["telefone"] ?? ""),
          fonte: String(r["fonte"] ?? ""),
          estado: String(r["estado"] ?? "pendente"),
          created_at: String(r["created_at"] ?? ""),
        })),
      );

    } catch (error) {
      if(run===requestId.current)setLoadErrors([error instanceof Error ? error.message : "Não foi possível carregar os dados."]);
    } finally {
      if(run===requestId.current){setLoadedFor(activeTab);setLoadingAll(false);}
    }
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      const mail = data.session?.user?.email ?? null;
      if (!mail || !supabase) return;
      if (!await checkAdminAccess()) { setAuthError("Acesso restrito ao administrador autorizado. Verifica a configuração do CRM."); return; }
      setUserEmail(mail);
    });
  }, []);
  useEffect(()=>{
    if(!userEmail)return;
    void loadAllData();
    return()=>{requestId.current++;};
  },[userEmail,activeTab,refresh]);
  useEffect(()=>{
    if(!editorDirty)return;
    const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    window.addEventListener("beforeunload",guard);return()=>window.removeEventListener("beforeunload",guard);
  },[editorDirty]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthError(null);
    setLoggingIn(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.user) {
        setAuthError(error?.message ?? "Credenciais inválidas.");
        return;
      }
      if (!await checkAdminAccess()) {
        await supabase.auth.signOut();
        setAuthError("Acesso restrito ao administrador autorizado. Verifica a configuração do CRM.");
        return;
      }
      setUserEmail(data.user.email ?? email.trim());
      setPassword("");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout=async()=>{
    if(editorDirty&&!window.confirm("Terminar sessão sem gravar as alterações do editor?"))return;
    requestId.current++;if(supabase)await supabase.auth.signOut();setUserEmail(null);setPassword("");setPlaces([]);setEmpresas([]);setSugestoes([]);setLoadErrors([]);setLoadedFor(null);setEditorDirty(false);
  };
  function reload(){
    if(activeTab!=="hoje"&&!window.confirm("Atualizar este módulo? As alterações ainda não guardadas podem perder-se."))return;
    setEditorDirty(false);setRefresh(r=>r+1);
  }
  if(!userEmail)return <main className="min-h-screen bg-[#f5f7f5] text-foreground grid place-items-center px-4 py-10"><div className="w-full max-w-[440px]">
    <div className="mb-7 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-xl bg-[#164634] text-white font-bold">P365</div><div><h1 className="font-display text-2xl font-bold">Portugal365</h1><p className="text-sm font-medium text-muted-foreground">Gestão</p></div></div>
    <form onSubmit={handleLogin} className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm sm:p-8"><div className="flex items-center gap-2 text-primary"><Lock className="h-5 w-5"/><h2 className="text-xl font-bold">Entrar na área de gestão</h2></div><p className="text-sm text-muted-foreground">Acesso reservado à administração do Portugal365.</p>
      {authError&&<p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{authError}</p>}
      <div className="space-y-2"><Label htmlFor="crm-email">Email</Label><Input id="crm-email" name="email" autoComplete="username" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></div>
      <div className="space-y-2"><Label htmlFor="crm-pass">Palavra-passe</Label><Input id="crm-pass" name="password" autoComplete="current-password" type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></div>
      <Button type="submit" disabled={loggingIn} className="w-full">{loggingIn&&<Loader2 className="h-4 w-4 animate-spin"/>} Entrar no CRM</Button>
    </form><Link className="mt-5 inline-flex items-center gap-1 text-sm text-muted-foreground" to="/">Ver site público <ArrowUpRight className="h-4 w-4"/></Link></div></main>;

  const blocked=requiredCrmData(activeTab).length>0&&loadedFor!==activeTab;
  const moduleKey=activeTab+":"+refresh+":"+(selection.tab===activeTab?selection.revision:0);
  return <CrmWorkspaceShell tab={activeTab} onNavigate={go} production={production} email={userEmail} busy={loadingAll} onRefresh={reload} onLogout={()=>void handleLogout()}>
    {loadErrors.length>0&&<div role="alert" className="mb-4 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950"><p className="font-semibold">Existem dados que não foram carregados.</p><ul className="list-disc pl-5">{loadErrors.map(error=><li key={error}>{error}</li>)}</ul></div>}
    {blocked ? <p role="status" className="flex gap-2 rounded-xl border bg-card p-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/> A consultar este módulo…</p> : <div key={moduleKey} className="min-w-0 space-y-5">
      {activeTab==="hoje"&&<CrmTodayTab onNavigate={go} refresh={refresh}/>}
      {activeTab==="dashboard"&&<CrmDashboardTab places={places} empresas={empresas} sugestoes={sugestoes} onNavigateTab={t=>{if(validCrmTab(t))go(t);}}/>}
      {activeTab==="comercial"&&<CrmCommercialTab initialFilter={filter} production={production}/>}
      {activeTab==="editor"&&<CrmSiteEditorTab onDirtyChange={setEditorDirty}/>}
      {activeTab==="fotografias"&&<CrmPhotoTab initialSelected={selection.tab===activeTab?selection.photo??null:null} initialFilter={filter} onChanged={()=>void loadAllData()}/>}
      {activeTab==="locais"&&<CrmPlacesTab places={places} onRefresh={loadAllData} onReviewPhoto={openPhoto} initialQuery={filter}/>}
      {activeTab==="empresas"&&<fieldset disabled={!production}><CrmBusinessesTab empresas={empresas} sugestoes={sugestoes} onRefresh={loadAllData} initialFilter={filter}/></fieldset>}
      {activeTab==="indicadores"&&<CrmIndicatorsTab onReviewPhoto={openPhoto} onGrowth={()=>go("crescimento")}/>}
      {activeTab==="crescimento"&&<CrmGrowthTab onNavigate={go}/>}
      {activeTab==="qr-partners"&&<CrmQrPartnersTab empresas={empresas} production={production} initialQuery={filter} onCreateOpportunity={value=>go("comercial",value)}/>}
      {activeTab==="agenda"&&<CrmMunicipalAgenda/>}
      {activeTab==="marketing"&&<CrmMarketingStudio places={places}/>}
      {activeTab==="sugestoes"&&<fieldset disabled={!production}><CrmCommunityTab onRefresh={loadAllData}/></fieldset>}
      {(activeTab==="afiliados"||activeTab==="sugestoes")&&<fieldset disabled={!production}><CrmAffiliatesTab mode={activeTab} sugestoes={sugestoes} marketingPosts={marketingPosts} onRefresh={loadAllData}/></fieldset>}
    </div>}
  </CrmWorkspaceShell>;
}
