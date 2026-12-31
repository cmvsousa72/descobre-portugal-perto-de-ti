import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Building2,
  BriefcaseBusiness,
  PencilRuler,
  Loader2,
  Images,
  CalendarDays,
  ChartColumnIncreasing,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  QrCode,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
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
  validateSearch: (search:Record<string,unknown>):{tab?:"empresas"}=>search["tab"]==="empresas"?{tab:"empresas"}:{},
  head: () => ({
    meta: [
      { title: "CRM & Curadoria Empresarial — Portugal365" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CuradoriaCrmPage,
});

type CrmTabId = "dashboard" | "locais" | "empresas" | "afiliados" | "sugestoes" | "marketing" | "comercial" | "editor" | "fotografias" | "indicadores" | "agenda" | "qr-partners";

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
  const requestedTab=Route.useSearch().tab;
  const [activeTab, setActiveTab] = useState<CrmTabId>(requestedTab??"dashboard");
  const [photoTarget,setPhotoTarget]=useState<string|null>(null);
  function openPhoto(key:string){setPhotoTarget(key);setActiveTab("fotografias");}
  const [loadingAll, setLoadingAll] = useState(false);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);

  const [places, setPlaces] = useState<CrmPlaceRecord[]>([]);
  const [empresas, setEmpresas] = useState<CrmEmpresaRecord[]>([]);
  const [sugestoes, setSugestoes] = useState<CrmSugestaoRecord[]>([]);
  const [marketingPosts, setMarketingPosts] = useState<CrmMarketingPost[]>([]);

      const loadAllData = async () => {
    if (!supabase) return;
    setLoadingAll(true);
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
        readAll("empresas","criado_em"),
        readAll("comercio_local_sugestoes","created_at"),
      ]);
      setLoadErrors([
        placeResult.error ? "Locais: " + placeResult.error : "",
        eResult.error ? "Empresas: " + eResult.error.message : "",
        sResult.error ? "Sugestões: " + sResult.error.message : "",
      ].filter(Boolean));
      const allPlaceRows = placeResult.rows;
      const eRows = eResult.data;
      const sRows = sResult.data;
      setPlaces(allPlaceRows.map(mapRowToCrmPlace));

      setEmpresas(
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

      setSugestoes(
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

      setMarketingPosts([]);
    } catch (error) {
      setLoadErrors([error instanceof Error ? error.message : "Não foi possível carregar os dados."]);
    } finally {
      setLoadingAll(false);
    }
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      const mail = data.session?.user?.email ?? null;
      if (!mail || !supabase) return;
      if (!await checkAdminAccess()) { setAuthError("Acesso restrito ao administrador autorizado. Verifica a configuração do CRM."); return; }
      setUserEmail(mail);
      void loadAllData();
    });
  }, []);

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
      await loadAllData();
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    setUserEmail(null);
    setPassword("");
    setPlaces([]);
    setEmpresas([]);
    setSugestoes([]);
    setMarketingPosts([]);
    setLoadErrors([]);
    setActiveTab("dashboard");
  };

  const pendingEmpCount = empresas.filter((e) => e.estado === "pendente").length;
  const pendingContribCount = sugestoes.filter(
    (s) => (s.tipo === "afiliado_ficha" || s.tipo === "afiliado_foto") && s.estado === "pendente",
  ).length;

  const tabs: Array<{ id: CrmTabId; label: string; badge?: number; icon: typeof BarChart3 }> = [
    { id: "dashboard", label: "Resumo e relatórios", icon: BarChart3 },
    { id: "locais", label: "Fichas do guia", badge: places.length, icon: MapPin },
    { id: "fotografias", label: "Curadoria de fotografias", icon: Images },
    { id: "indicadores", label: "Impacto & Qualidade", icon: ChartColumnIncreasing },
    { id: "agenda", label: "Agenda municipal", icon: CalendarDays },
    { id: "comercial", label: "CRM Comercial", icon: BriefcaseBusiness },
    { id: "editor", label: "Editor do site", icon: PencilRuler },
    { id: "empresas", label: "Empresas & Comissões", ...(pendingEmpCount ? { badge: pendingEmpCount } : {}), icon: Building2 },
    { id: "afiliados", label: "Afiliados & Embaixadores", ...(pendingContribCount ? { badge: pendingContribCount } : {}), icon: Award },
    { id: "qr-partners", label: "Pré-adesões & QR", icon: QrCode },
    { id: "sugestoes", label: "Sugestões", icon: QrCode },
    { id: "marketing", label: "Marketing & Posts", icon: Megaphone },
  ];

  const groups:{name:string;ids:CrmTabId[]}[]=[
    {name:"Painel",ids:["dashboard","indicadores"]},
    {name:"Conteúdos",ids:["locais","fotografias","agenda","sugestoes"]},
    {name:"Comercial",ids:["comercial","empresas"]},
    {name:"Comunidade",ids:["afiliados","qr-partners"]},
    {name:"Gestão do site",ids:["editor","marketing"]},
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/admin/curadoria" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Portugal365
          </Link>
          {userEmail ? (
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={loadAllData} disabled={loadingAll} className="gap-1.5 rounded-full">
                <RefreshCw className={`h-3.5 w-3.5 ${loadingAll ? "animate-spin" : ""}`} />
                Sincronizar
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleLogout} className="gap-1.5 rounded-full">
                <LogOut className="h-3.5 w-3.5" />
                Sair ({userEmail})
              </Button>
            </div>
          ) : null}
        </div>

        <div className="mt-4">
          <h1 className="font-display text-3xl font-bold text-foreground">CRM & Curadoria Empresarial</h1>
          <p className="text-sm text-muted-foreground">Controlo integral de locais, fotografias, empresas, comissões, embaixadores e relatórios executivos.</p>
        </div>

        {!userEmail ? (
          <form onSubmit={handleLogin} className="mt-8 max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2 text-primary">
              <Lock className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold">Entrar com Conta Admin Supabase</h2>
            </div>
            {authError ? <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{authError}</div> : null}
            <div className="space-y-2">
              <Label htmlFor="crm-email">Email</Label>
              <Input id="crm-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="crm-pass">Password</Label>
              <Input id="crm-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" disabled={loggingIn} className="w-full rounded-full">
              {loggingIn ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Entrar no CRM
            </Button>
          </form>
        ) : (
          <div className="mt-6 space-y-6">
            {loadErrors.length > 0 && <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950"><p className="font-semibold">Existem dados que não foram carregados. Os indicadores podem estar incompletos.</p><ul className="list-disc pl-5">{loadErrors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
            <nav aria-label="Áreas da curadoria" className="space-y-3 border-b border-border pb-4">
              <div className="flex flex-wrap gap-2">
                {groups.map(group=><button key={group.name} type="button" aria-pressed={group.ids.includes(activeTab)} onClick={()=>{setPhotoTarget(null);setActiveTab(group.ids[0]!);}} className={`rounded-lg border px-4 py-2 text-sm font-bold ${group.ids.includes(activeTab)?"border-primary bg-primary text-primary-foreground":"bg-card"}`}>{group.name}</button>)}
              </div>
              <div className="flex flex-wrap gap-2">
              {tabs.filter(tab=>groups.find(group=>group.ids.includes(activeTab))?.ids.includes(tab.id)).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {setPhotoTarget(null);setActiveTab(tab.id);}}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                      active ? "bg-primary text-primary-foreground shadow-xs" : "border border-border bg-card text-foreground/80 hover:bg-muted"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                    {tab.badge ? (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`}>
                        {tab.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              </div>
            </nav>

            {activeTab === "dashboard" ? (
              <CrmDashboardTab places={places} empresas={empresas} sugestoes={sugestoes} onNavigateTab={(t) => setActiveTab(t as CrmTabId)} />
            ) : null}
            {!production && ["comercial","empresas","afiliados","sugestoes"].includes(activeTab) && <p className="rounded-lg border bg-muted p-3 text-sm">Nesta pré-visualização, os módulos antigos ficam em leitura para proteger os dados reais. Os novos editores permitem simulações.</p>}
            {activeTab === "comercial" ? <fieldset disabled={!production}><CrmCommercialTab /></fieldset> : null}
            {activeTab === "editor" ? <CrmSiteEditorTab /> : null}
            {activeTab === "fotografias" ? <CrmPhotoTab initialSelected={photoTarget} onChanged={()=>void loadAllData()}/> : null}
            {activeTab === "locais" ? <CrmPlacesTab places={places} onRefresh={loadAllData} onReviewPhoto={openPhoto}/> : null}
            {activeTab === "empresas" ? <fieldset disabled={!production}><CrmBusinessesTab empresas={empresas} sugestoes={sugestoes} onRefresh={loadAllData} /></fieldset> : null}
            {activeTab === "indicadores" ? <CrmIndicatorsTab onReviewPhoto={openPhoto}/> : null}
            {activeTab === "qr-partners" ? <CrmQrPartnersTab empresas={empresas} production={production}/> : null}
            {activeTab === "agenda" ? <CrmMunicipalAgenda /> : null}
            {activeTab === "marketing" ? <CrmMarketingStudio places={places} /> : null}
            {activeTab === "sugestoes" && <fieldset disabled={!production}><CrmCommunityTab onRefresh={loadAllData}/></fieldset>}
            {activeTab === "afiliados" || activeTab === "sugestoes" ? (
              <fieldset disabled={!production}><CrmAffiliatesTab mode={activeTab} sugestoes={sugestoes} marketingPosts={marketingPosts} onRefresh={loadAllData} /></fieldset>
            ) : null}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
