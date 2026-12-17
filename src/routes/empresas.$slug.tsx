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
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import { PlaceCover } from "@/components/PlaceCover";
import { SiteFooter } from "@/components/SiteFooter";
import { ownPhoto } from "@/lib/place-cover";
import { SiteHeader } from "@/components/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCategoryLabel, getDistrictLabel, type CategoryId, type DistrictId } from "@/data/places";
import {
  getMaxPhotos,
  hasProfessionalFeatures,
  type EmpresaPlanoDbValue,
} from "@/lib/empresas";
import { useLanguage } from "@/lib/i18n";
import { fetchActiveEmpresaBySlug } from "@/lib/empresas-feed";
import { getEmpresaBySlug } from "@/lib/inventory.functions";

interface EmpresaRecord {
  id: string;
  nome: string;
  slug: string;
  categoria: string;
  distrito: string;
  concelho: string;
  morada: string | null;
  latitude: number | null;
  longitude: number | null;
  telefone: string | null;
  whatsapp: string | null;
  website: string | null;
  instagram: string | null;
  horario: string | null;
  foto_capa: string | null;
  galeria: string[] | null;
  plano: EmpresaPlanoDbValue;
  estado: string;
  data_expiracao: string | null;
  descricao: string | null;
}

export const Route = createFileRoute("/empresas/$slug")({
  loader: async ({ params }) => {
    const empresa: EmpresaRecord | null = await getEmpresaBySlug({ data: { slug: params.slug } }).catch(
      () => fetchActiveEmpresaBySlug(params.slug),
    );
    if (!empresa) throw notFound();
    return { empresa };
  },
  head: ({ loaderData }) => {
    const emp = loaderData?.empresa;
    const isGyg = Boolean(emp?.website?.includes("getyourguide.com"));
    const fallbackDesc = isGyg
      ? "Parceiro Oficial — Reserva Online."
      : "Contacto direto — 0% comissões.";
    return {
      meta: [
        { title: emp ? `${emp.nome} (${emp.concelho}) — Portugal365` : "Portugal365" },
        { name: "description", content: emp?.descricao || fallbackDesc },
        { property: "og:title", content: emp ? `${emp.nome} (${emp.concelho}) — Portugal365` : "Empresa não encontrada — Portugal365" },
        { property: "og:description", content: emp?.descricao || fallbackDesc },
        { property: "og:type", content: "article" },
        ...(ownPhoto(emp?.foto_capa)
          ? [
              { name: "twitter:card", content: "summary_large_image" },
              { property: "og:image", content: ownPhoto(emp?.foto_capa) },
              { twitter: "image", content: ownPhoto(emp?.foto_capa) },
            ]
          : [{ name: "twitter:card", content: "summary" }]),
      ],
    };
  },
  notFoundComponent: EmpresaNotFound,
  component: EmpresaDetailPage,
});

function EmpresaNotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold">Empresa não encontrada</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Esta página pode ainda estar a aguardar aprovação ou já não se encontra ativa.
        </p>
        <Button asChild className="mt-6 rounded-full px-6">
          <Link to="/">Voltar ao Guia</Link>
        </Button>
      </main>
    </div>
  );
}
function EmpresaDetailPage() {
  const { empresa } = Route.useLoaderData();
  const { t } = useLanguage();

  const isPro = hasProfessionalFeatures(empresa.plano);
  const maxPhotos = getMaxPhotos(empresa.plano);
  const isGetYourGuide = Boolean(empresa.website?.includes("getyourguide.com"));

  const cover = ownPhoto(empresa.foto_capa);
  const gallery = (Array.isArray(empresa.galeria) ? empresa.galeria : [])
    .map(ownPhoto)
    .filter(Boolean)
    .slice(0, Math.max(0, maxPhotos - 1));

  const districtName = t(getDistrictLabel(empresa.distrito as DistrictId));
  const categoryName = t(getCategoryLabel(empresa.categoria as CategoryId));

  const rawWa = (empresa.whatsapp || empresa.telefone || "").replace(/\D/g, "");
  const waNum = rawWa.length === 9 ? `351${rawWa}` : rawWa;
  const waMsg = `Olá! Encontrei "${empresa.nome}" no Portugal365 e gostaria de mais informações.`;
  const waBase = "https://" + "wa.me/";
  const whatsappUrl = isPro && waNum ? `${waBase}${waNum}?text=${encodeURIComponent(waMsg)}` : "";
  const phoneNumber = empresa.telefone || empresa.whatsapp || "";

  const mapsQuery =
    empresa.latitude && empresa.longitude
      ? `${empresa.latitude},${empresa.longitude}`
      : encodeURIComponent(`${empresa.nome} ${empresa.morada || ""} ${empresa.concelho}`);
  const gmapsBase = "https://" + "https://google.com";
  const googleMapsUrl = `${gmapsBase}${mapsQuery}`;
  const igBase = "https://" + "https://instagram.com";

  const handleShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Ligação copiada!");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Guia
        </Link>

        <article className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="relative aspect-[16/9] max-h-[420px] w-full overflow-hidden bg-muted">
            <PlaceCover src={cover} alt={empresa.nome} icon="comercio_local" eager large />
            <div className="absolute inset-x-4 top-4 flex flex-wrap items-start justify-between gap-2">
              {isGetYourGuide ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-card/95 px-3 py-1 text-xs font-bold text-amber-800 shadow-sm">
                  <Ticket className="h-3.5 w-3.5" />
                  Parceiro Oficial • Reserva Online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-free/30 bg-card/95 px-3 py-1 text-xs font-bold text-free shadow-sm">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Contacto Direto • 0% Comissões
                </span>
              )}
              {empresa.plano === "destaque" ? (
                <Badge variant="featured" className="gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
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
              <h1 className="font-display text-3xl font-bold sm:text-4xl">{empresa.nome}</h1>
              {empresa.descricao ? (
                <p className="text-sm leading-relaxed text-foreground/85 sm:text-base">{empresa.descricao}</p>
              ) : null}
            </header>

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-sand/55 p-4 sm:grid-cols-2">
              {empresa.morada ? (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Morada</p>
                    <p className="text-sm font-medium">{empresa.morada}</p>
                  </div>
                </div>
              ) : null}
              {isPro && empresa.horario ? (
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Horário</p>
                    <p className="text-sm font-medium">{empresa.horario}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              {whatsappUrl ? (
                <Button asChild className="gap-2 rounded-full bg-free px-5 text-white hover:bg-free/90">
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp Direto
                  </a>
                </Button>
              ) : null}
              {phoneNumber ? (
                <Button asChild variant="outline" className="gap-2 rounded-full px-5">
                  <a href={`tel:${phoneNumber}`}>
                    <Phone className="h-4 w-4" />
                    {phoneNumber}
                  </a>
                </Button>
              ) : null}
              {isPro && empresa.website ? (
                <Button
                  asChild
                  variant={isGetYourGuide ? "default" : "outline"}
                  className="gap-2 rounded-full px-5"
                >
                  <a href={empresa.website} target="_blank" rel="noopener noreferrer">
                    {isGetYourGuide ? <Ticket className="h-4 w-4" /> : <Globe className="h-4 w-4" />}
                    {isGetYourGuide ? "Reservar Online" : "Website"}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              ) : null}
              {isPro && empresa.instagram ? (
                <Button asChild variant="outline" className="gap-2 rounded-full px-5">
                  <a
                    href={
                      empresa.instagram.startsWith("http")
                        ? empresa.instagram
                        : `${igBase}${empresa.instagram.replace(/^@/, "")}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Instagram className="h-4 w-4" />
                    Instagram
                  </a>
                </Button>
              ) : null}
              <Button asChild variant="secondary" className="gap-2 rounded-full px-5">
                <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
                  <Navigation className="h-4 w-4" />
                  Google Maps
                </a>
              </Button>
              <Button type="button" variant="ghost" onClick={handleShare} className="gap-2 rounded-full px-4">
                <Share2 className="h-4 w-4" />
                Partilhar
              </Button>
            </div>

            {gallery.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
                {gallery.map((photoUrl, idx) => (
                  <img
                    key={photoUrl}
                    src={photoUrl}
                    alt={`${empresa.nome} — foto ${idx + 2}`}
                    loading="lazy"
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                ))}
              </div>
            ) : null}
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
