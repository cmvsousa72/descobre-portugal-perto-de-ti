import {
  Award,
  BarChart3,
  Building2,
  Camera,
  Download,
  Euro,
  MapPin,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  downloadCsvFile,
  extractAffiliateRefFromEmpresa,
  getPlanRevenueEur,
  type CrmEmpresaRecord,
  type CrmPlaceRecord,
  type CrmSugestaoRecord,
} from "@/lib/crm-curadoria";

interface CrmDashboardTabProps {
  places: CrmPlaceRecord[];
  empresas: CrmEmpresaRecord[];
  sugestoes: CrmSugestaoRecord[];
  onNavigateTab: (tab: string) => void;
}

export function CrmDashboardTab({ places, empresas, sugestoes, onNavigateTab }: CrmDashboardTabProps) {
  const totalPlaces = places.length;
  const placesWithPhoto = places.filter((p) => Boolean(p.imagem_url)).length;
  const placesMissingPhoto = totalPlaces - placesWithPhoto;
  const photoCoveragePct = totalPlaces > 0 ? Math.round((placesWithPhoto / totalPlaces) * 100) : 0;

  const activeEmpresas = empresas.filter((e) => e.estado === "ativo");
  const pendingEmpresas = empresas.filter((e) => e.estado === "pendente");
  const annualRevenue = activeEmpresas.reduce((sum, e) => sum + getPlanRevenueEur(e.plano, e.periodo), 0);

  const affiliates = sugestoes.filter((s) => s.tipo === "afiliado_parceiro");
  const pendingContributions = sugestoes.filter(
    (s) => (s.tipo === "afiliado_ficha" || s.tipo === "afiliado_foto") && s.estado === "pendente",
  );

  const pendingCommissionsEur = activeEmpresas.reduce((sum, emp) => {
    const { refCode, commissionPaid } = extractAffiliateRefFromEmpresa(emp);
    if (!refCode || commissionPaid) return sum;
    return sum + Math.round(getPlanRevenueEur(emp.plano, emp.periodo) * 0.1 * 100) / 100;
  }, 0);

  const byDistrictMap = new Map<string, { total: number; withPhoto: number }>();
  for (const p of places) {
    const key = p.distrito || "outros";
    const cur = byDistrictMap.get(key) ?? { total: 0, withPhoto: 0 };
    cur.total += 1;
    if (p.imagem_url) cur.withPhoto += 1;
    byDistrictMap.set(key, cur);
  }
  const districtStats = [...byDistrictMap.entries()]
    .map(([distrito, st]) => ({
      distrito,
      total: st.total,
      withPhoto: st.withPhoto,
      pct: st.total > 0 ? Math.round((st.withPhoto / st.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
  const maxDistrictCount = Math.max(1, ...districtStats.map((d) => d.total));
  const byCategoryMap = new Map<string, number>();
  for (const p of places) {
    const key = p.categoria || "outros";
    byCategoryMap.set(key, (byCategoryMap.get(key) ?? 0) + 1);
  }
  const categoryStats = [...byCategoryMap.entries()]
    .map(([categoria, total]) => ({ categoria, total }))
    .sort((a, b) => b.total - a.total);
  const maxCategoryCount = Math.max(1, ...categoryStats.map((c) => c.total));

  const planBreakdown = [
    {
      label: "Comércio Local (99€/ano)",
      count: activeEmpresas.filter((e) => e.plano === "comercio_local").length,
      eur: activeEmpresas
        .filter((e) => e.plano === "comercio_local")
        .reduce((s, e) => s + getPlanRevenueEur(e.plano, e.periodo), 0),
    },
    {
      label: "Operador Turístico (199€/ano)",
      count: activeEmpresas.filter((e) => e.plano === "operador_turistico" || e.plano === "profissional").length,
      eur: activeEmpresas
        .filter((e) => e.plano === "operador_turistico" || e.plano === "profissional")
        .reduce((s, e) => s + getPlanRevenueEur(e.plano, e.periodo), 0),
    },
    {
      label: "Multi-Experiência (349€/ano)",
      count: activeEmpresas.filter((e) => e.plano === "multi_experiencia" || e.plano === "destaque").length,
      eur: activeEmpresas
        .filter((e) => e.plano === "multi_experiencia" || e.plano === "destaque")
        .reduce((s, e) => s + getPlanRevenueEur(e.plano, e.periodo), 0),
    },
  ];

  const handleExportPlaces = () => {
    downloadCsvFile(
      `portugal365-locais-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Slug", "Nome", "Categoria", "Distrito", "Concelho", "Freguesia", "Tem_Foto", "Imagem_URL", "Fonte", "Ativo"],
      places.map((p) => [p.slug, p.nome, p.categoria, p.distrito, p.concelho, p.freguesia, Boolean(p.imagem_url), p.imagem_url, p.fonte_oficial, p.ativo]),
    );
  };

  const handleExportEmpresas = () => {
    downloadCsvFile(
      `portugal365-empresas-comissoes-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Nome", "Plano", "Periodo", "Valor_EUR", "Distrito", "Concelho", "Email", "WhatsApp", "Estado", "Afiliado_Ref", "Comissao_Paga"],
      empresas.map((e) => {
        const ref = extractAffiliateRefFromEmpresa(e);
        return [e.nome, e.plano, e.periodo, getPlanRevenueEur(e.plano, e.periodo), e.distrito, e.concelho, e.email, e.whatsapp, e.estado, ref.refCode, ref.commissionPaid];
      }),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">Relatórios Executivos & Inteligência de Negócio</h2>
          <p className="text-xs text-muted-foreground">Visão consolidada em tempo real de cobertura nacional, adesões, receita e rede de afiliados.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleExportPlaces} className="gap-1.5 rounded-full">
            <Download className="h-3.5 w-3.5" />
            Exportar Locais (CSV)
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExportEmpresas} className="gap-1.5 rounded-full">
            <Download className="h-3.5 w-3.5" />
            Exportar Empresas & Comissões (CSV)
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <button type="button" onClick={() => onNavigateTab("locais")} className="rounded-2xl border border-border bg-card p-5 text-left transition hover:border-primary/40">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
            <span>Locais no Guia</span>
            <MapPin className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-primary tabular-nums">{totalPlaces}</p>
          <p className="mt-1 text-xs text-muted-foreground">{placesWithPhoto} com foto ({photoCoveragePct}%) • {placesMissingPhoto} sem foto</p>
        </button>

        <button type="button" onClick={() => onNavigateTab("empresas")} className="rounded-2xl border border-border bg-card p-5 text-left transition hover:border-primary/40">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
            <span>Receita Anual Ativa</span>
            <Euro className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">{annualRevenue}€</p>
          <p className="mt-1 text-xs text-muted-foreground">{activeEmpresas.length} empresas ativas • {pendingEmpresas.length} pendentes</p>
        </button>

        <button type="button" onClick={() => onNavigateTab("afiliados")} className="rounded-2xl border border-border bg-card p-5 text-left transition hover:border-primary/40">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
            <span>Afiliados & Comissões</span>
            <Award className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-foreground tabular-nums">{affiliates.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">{pendingContributions.length} contribuições pendentes • {pendingCommissionsEur.toFixed(2)}€ comissões por liquidar</p>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h3 className="font-display text-base font-bold">Cobertura por Distrito / Região (Top 12)</h3>
          </div>
          <div className="mt-4 space-y-3">
            {districtStats.slice(0, 12).map((d) => (
              <div key={d.distrito} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold capitalize text-foreground">{d.distrito.replace(/_/g, " ")}</span>
                  <span className="text-muted-foreground tabular-nums">{d.total} locais ({d.pct}% foto)</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Math.round((d.total / maxDistrictCount) * 100))}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h3 className="font-display text-base font-bold">Distribuição por Categoria</h3>
            </div>
            <div className="mt-4 space-y-3">
              {categoryStats.map((c) => (
                <div key={c.categoria} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold capitalize text-foreground">{c.categoria}</span>
                    <span className="text-muted-foreground tabular-nums">{c.total}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(4, Math.round((c.total / maxCategoryCount) * 100))}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <h3 className="font-display text-base font-bold">Faturação por Plano Comercial</h3>
            </div>
            <div className="mt-3 divide-y divide-border/60 text-sm">
              {planBreakdown.map((pl) => (
                <div key={pl.label} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-foreground">{pl.label}</p>
                    <p className="text-xs text-muted-foreground">{pl.count} subscrições ativas</p>
                  </div>
                  <span className="font-display text-base font-bold text-emerald-700 tabular-nums">{pl.eur}€</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
