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
  isTestEmpresa,
  isLegacyQrContact,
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

  const testEmpresas = empresas.filter(isTestEmpresa);
  const activeEmpresas = empresas.filter((e) => !isTestEmpresa(e) && e.estado === "ativo");
  const pendingEmpresas = empresas.filter((e) => !isTestEmpresa(e) && e.estado === "pendente");
  const activePlanValue = activeEmpresas.reduce((sum, e) => sum + getPlanRevenueEur(e.plano, e.periodo), 0);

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
      ["Slug", "Nome", "Categoria", "Distrito", "Concelho", "Freguesia", "Tem_Foto", "Imagem_URL", "Fonte", "Verificado"],
      places.map((p) => [p.slug, p.nome, p.categoria, p.distrito, p.concelho, p.freguesia, Boolean(p.imagem_url), p.imagem_url, p.fonte_oficial, p.verificado]),
    );
  };

  const handleExportEmpresas = () => {
    downloadCsvFile(
      `portugal365-empresas-comissoes-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Nome", "Plano", "Periodo", "Valor_indicativo_EUR", "Registo_teste", "Distrito", "Concelho", "Email", "WhatsApp", "Estado", "Afiliado_Ref", "Comissao_Paga"],
      empresas.map((e) => {
        const ref = extractAffiliateRefFromEmpresa(e);
        return [e.nome, e.plano, e.periodo, isTestEmpresa(e)?0:getPlanRevenueEur(e.plano, e.periodo), isTestEmpresa(e), e.distrito, e.concelho, e.email, e.whatsapp, e.estado, ref.refCode, ref.commissionPaid];
      }),
    );
  };

   return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">Relatórios Executivos & Inteligência de Negócio</h2>
          <p className="text-xs text-muted-foreground">Visão consolidada em tempo real de cobertura nacional, adesões, valor indicativo dos planos e rede de afiliados.</p>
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
          <p className="mt-1 text-xs text-muted-foreground">{placesWithPhoto} com URL ({photoCoveragePct}%) • {placesMissingPhoto} sem URL · inventário administrativo</p>
        </button>

        <button type="button" onClick={() => onNavigateTab("empresas")} className="rounded-2xl border border-border bg-card p-5 text-left transition hover:border-primary/40">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
            <span>Valor dos planos ativos</span>
            <Euro className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">{activePlanValue}€</p>
          <p className="mt-1 text-xs text-muted-foreground">{activeEmpresas.length} empresas ativas • {pendingEmpresas.length} pendentes</p>
          <p className="mt-1 text-xs text-muted-foreground">Não comprova pagamentos. {testEmpresas.length} registos de teste excluídos.</p>
        </button>

        <button type="button" onClick={() => onNavigateTab("afiliados")} className="rounded-2xl border border-border bg-card p-5 text-left transition hover:border-primary/40">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
            <span>Afiliados & Kit QR</span>
            <Award className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-foreground tabular-nums">{affiliates.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {sugestoes.filter(isLegacyQrContact).length} contactos do formulário QR • {pendingCommissionsEur.toFixed(2)}€ comissões estimadas
          </p>
        </button>
      </div>

      <section className="rounded-2xl border border-primary/25 bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
            <h3 className="font-display text-base font-bold">Atividade recente (adesões, contactos QR e contribuições)</h3>
          </div>
          <span className="text-xs text-muted-foreground">Últimos 15 movimentos registados no site</span>
        </div>
        <div className="mt-3 divide-y divide-border/60 text-xs">
          {[
            ...empresas.filter(e=>!isTestEmpresa(e)).map((e) => {
              const ref = extractAffiliateRefFromEmpresa(e);
              return {
                id: `emp-${e.id}`,
                date: e.created_at,
                badge: ref.refCode ? `Empresa via Afiliado (${ref.refCode})` : "Nova Empresa",
                title: `${e.nome} — ${e.plano} (${getPlanRevenueEur(e.plano, e.periodo)}€)`,
                sub: `${e.concelho} (${e.distrito}) • Estado: ${e.estado}`,
                tab: "empresas",
              };
            }),
            ...sugestoes.map((s) => ({
              id: `sug-${s.id}`,
              date: s.created_at,
              badge:
                s.tipo === "afiliado_parceiro"
                  ? "Novo Afiliado"
                  : s.tipo === "parceiro_qr_gratis" || s.tipo === "partilha_qr_pessoal"
                    ? "Contacto QR (sem aprovação)"
                    : s.tipo === "afiliado_ficha" || s.tipo === "afiliado_foto"
                      ? "Contribuição 0/5 -> 5/5"
                      : "Sugestão Local",
              title: s.nome,
              sub: `${s.concelho} (${s.distrito}) • ${s.fonte || ""} • ${isLegacyQrContact(s) ? "Contacto recebido" : "Estado: "+s.estado}`,
              tab: s.tipo === "afiliado_parceiro" || s.tipo.startsWith("afiliado_") ? "afiliados" : "sugestoes",
            })),
          ]
            .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
            .slice(0, 15)
            .map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onNavigateTab(ev.tab)}
                className="flex w-full flex-wrap items-center justify-between gap-2 py-2.5 text-left hover:bg-muted/40"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">{ev.badge}</span>
                    <span className="font-bold text-foreground">{ev.title}</span>
                  </div>
                  <p className="text-muted-foreground">{ev.sub}</p>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {ev.date ? new Date(ev.date).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""}
                </span>
              </button>
            ))}
        </div>
      </section>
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
              <h3 className="font-display text-base font-bold">Valor indicativo por Plano Comercial</h3>
            </div>
            <div className="mt-3 divide-y divide-border/60 text-sm">
              {planBreakdown.map((pl) => (
                <div key={pl.label} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-foreground">{pl.label}</p>
                    <p className="text-xs text-muted-foreground">{pl.count} fichas ativas</p>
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
