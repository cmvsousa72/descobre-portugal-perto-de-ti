import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Instagram,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCategoryLabel, getDistrictLabel, type CategoryId, type DistrictId } from "@/data/places";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";

interface EmpresaRecord {
  id: string;
  nome: string;
  slug: string;
  area: "turismo" | "comercio_local";
  categoria: string;
  distrito: string;
  concelho: string;
  morada: string | null;
  latitude: number | null;
  longitude: number | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  horario: string | null;
  etiquetas: string[] | null;
  foto_capa: string | null;
  galeria: string[] | null;
  origem: string | null;
  plano: "base" | "profissional" | "destaque" | "fundador";
  estado: string;
  data_expiracao: string | null;
  descricao: string | null;
}

const DEFAULT_COVER =
  "https://unsplash.com";

export const Route = createFileRoute("/empresas/$slug")({
  loader: async ({ params }) => {
    if (!supabase) {
      throw notFound();
    }

    const { data, error } = await supabase
      .from("empresas")
      .select("*")
      .eq("slug", params.slug)
      .eq("estado", "ativo")
      .maybeSingle();

    if (error || !data) {
      throw notFound();
    }

    const empresa = data as EmpresaRecord;

    if (empresa.data_expiracao && new Date(empresa.data_expiracao) < new Date()) {
      throw notFound();
    }

    return { empresa };
  },
  head: ({ loaderData }) => {
    const emp = loaderData?.empresa;
    const title = emp
      ? `${emp.nome} (${emp.concelho}) — Portugal365`
      : "Empresa não encontrada — Portugal365";
    const description =
      emp?.descricao ||
      `Contacto direto e informações de ${emp?.nome ?? "negócio local"} no Portugal365 — 0% de comissões.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: emp?.foto_capa || DEFAULT_COVER },
      ],
    };
  },
  notFoundComponent: EmpresaNotFound,
  component: EmpresaDetailPage,
});

function EmpresaNotFound() {
  const { lang } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">
          {lang === "pt" ? "Empresa não encontrada" : "Business not found"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {lang === "pt"
            ? "Esta página pode ainda estar a aguardar aprovação ou já não se encontra ativa."
            : "This page may still be awaiting approval or is no longer active."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="rounded-full px-6">
            <Link to="/">{lang === "pt" ? "Voltar ao Guia" : "Back to Guide"}</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full px-6">
            <Link to="/empresas">{lang === "pt" ? "Registar Empresa" : "Register Business"}</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}

function EmpresaDetailPage() {
  const { empresa } = Route.useLoaderData();
  const { lang, t } = useLanguage();

  const isProOrHigher =
    empresa.plano === "profissional" ||
    empresa.plano === "destaque" ||
    empresa.plano === "fundador";
  const isDestaque = empresa.plano === "destaque";

  const maxPhotos =
    empresa.plano === "destaque" ? 15 : isProOrHigher ? 6 : 1;

  const allPhotos = [
    empresa.foto_capa || DEFAULT_COVER,
    ...(Array.isArray(empresa.galeria) ? empresa.galeria : []),
  ]
    .filter(Boolean)
    .slice(0, maxPhotos);

  const districtName = t(getDistrictLabel(empresa.distrito as DistrictId));
  const categoryName = t(getCategoryLabel(empresa.categoria as CategoryId));

  const cleanWhatsapp = (empresa.whatsapp || empresa.telefone || "").replace(/\D/g, "");
  const whatsappWithPrefix =
    cleanWhatsapp.length === 9 ? `351${cleanWhatsapp}` : cleanWhatsapp;

  const whatsappMessage =
    lang === "pt"
      ? `Olá! Encontrei "${empresa.nome}" no Portugal365 e gostaria de obter mais informações.`
      : `Hi! I found "${empresa.nome}" on Portugal365 and would like more information.`;

  const whatsappUrl =
    isProOrHigher && whatsappWithPrefix
      ? `https://wa.me{whatsappWithPrefix}?text=${encodeURIComponent(whatsappMessage)}`
      : "";

  const phoneNumber = empresa.telefone || empresa.whatsapp || "";
  const googleMapsUrl =
    empresa.latitude && empresa.longitude
      ? `https://google.com{empresa.latitude},${empresa.longitude}`
      : `https://google.com{encodeURIComponent(
          `${empresa.nome} ${empresa.morada || ""} ${empresa.concelho}`,
        )}`;

  const handleShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: empresa.nome, url: shareUrl });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success(lang === "pt" ? "Ligação copiada!" : "Link copied!");
      }
    } catch {
      // Cancelled
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {lang === "pt" ? "Voltar ao Guia" : "Back to Guide"}
        </Link>

        <article className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {/* Foto Principal */}
          <div className="relative aspect-[16/9] max-h-[420px] w-full overflow-hidden bg-muted">
            <img
              src={allPhotos[0]}
              alt={empresa.nome}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-4 top-4 flex flex-wrap items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-free/30 bg-card/95 px-3 py-1 text-xs font-bold text-free shadow-sm">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === "pt" ? "Contacto Direto • 0% Comissões" : "Direct Contact • 0% Fees"}
              </span>

              {isDestaque ? (
                <Badge
                  variant="featured"
                  className="gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Recomendado Portugal365
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="space-y-6 p-5 sm:p-8">
            <header className="space-y-2.5">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                {districtName} • {empresa.concelho} · {categoryName}
              </p>
              <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
                {empresa.nome}
              </h1>
              {empresa.descricao ? (
                <p className="text-sm leading-relaxed text-foreground/85 sm:text-base">
                  {empresa.descricao}
                </p>
              ) : null}
            </header>

            {/* Informações práticas */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-sand/55 p-4 sm:grid-cols-2">
              {empresa.morada ? (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      {lang === "pt" ? "Morada" : "Address"}
                    </p>
                    <p className="text-sm font-medium text-foreground">{empresa.morada}</p>
                  </div>
                </div>
              ) : null}

              {isProOrHigher && empresa.horario ? (
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      {lang === "pt" ? "Horário" : "Hours"}
                    </p>
                    <p className="text-sm font-medium text-foreground">{empresa.horario}</p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Botões de Contacto Direto */}
            <div className="flex flex-wrap gap-3">
              {whatsappUrl ? (

