import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, DISTRICTS, type CategoryId, type DistrictId } from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { getMunicipalitiesForDistrict } from "@/lib/places-filter";

export const Route = createFileRoute("/empresas")({
  head: () => ({
    meta: [
      { title: "Para Empresas — DescobrePT" },
      {
        name: "description",
        content:
          "Submete a tua atividade turística ou pede destaque no teu concelho no guia hiperlocal DescobrePT.",
      },
      { property: "og:title", content: "Para Empresas — DescobrePT" },
      {
        property: "og:description",
        content:
          "Submete a tua atividade turística ou pede destaque no teu concelho no guia hiperlocal DescobrePT.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForBusinessesPage,
});

interface FormValues {
  requestType: "listing" | "featured";
  name: string;
  district: DistrictId;
  municipality: string;
  category: CategoryId;
  priceFrom: string;
  whatsapp: string;
  email: string;
  website: string;
  description: string;
}

const INITIAL_FORM: FormValues = {
  requestType: "listing",
  name: "",
  district: "porto",
  municipality: "Porto",
  category: "tours",
  priceFrom: "",
  whatsapp: "",
  email: "",
  website: "",
  description: "",
};

function ForBusinessesPage() {
  const { lang, t } = useLanguage();
  const [form, setForm] = useState<FormValues>(INITIAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const municipalities = getMunicipalitiesForDistrict(form.district);

  const handleDistrictChange = (nextDistrict: DistrictId) => {
    const nextList = getMunicipalitiesForDistrict(nextDistrict);
    setForm((prev) => ({
      ...prev,
      district: nextDistrict,
      municipality: nextList[0] ?? "",
    }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedWhatsapp = form.whatsapp.trim();
    const trimmedEmail = form.email.trim();
    const trimmedDesc = form.description.trim();
    const trimmedWebsite = form.website.trim();
    const parsedPrice = Number(form.priceFrom);

    if (!trimmedName || !trimmedWhatsapp || !trimmedEmail || !trimmedDesc) {
      setError(
        lang === "pt"
          ? "Preenche todos os campos obrigatórios antes de enviar."
          : "Please fill in all required fields before submitting.",
      );
      return;
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 10000) {
      setError(
        lang === "pt"
          ? "Indica um preço inicial válido em euros (superior a 0)."
          : "Please enter a valid starting price in euros (greater than 0).",
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        lang === "pt"
          ? "Indica um endereço de email válido."
          : "Please enter a valid email address.",
      );
      return;
    }

    if (trimmedWebsite && !/^https?:\/\/.+/i.test(trimmedWebsite)) {
      setError(
        lang === "pt"
          ? "O website deve começar por https:// ou http://."
          : "Website URL must start with https:// or http://.",
      );
      return;
    }

    setError(null);
    setSubmitted(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            {t(UI_COPY.bizEyebrow)}
          </p>
          <h1 className="font-display text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl">
            {t(UI_COPY.bizTitle)}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t(UI_COPY.bizSubtitle)}
          </p>
        </div>

        {submitted ? (
          <div className="mt-8 rounded-2xl border border-free/30 bg-free-soft p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-free" aria-hidden="true" />
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-bold text-foreground">
                  {t(UI_COPY.bizSuccessTitle)}
                </h2>
                <p className="text-sm leading-relaxed text-foreground/85">
                  {t(UI_COPY.bizSuccessBody)}
                </p>
                <p className="pt-1 text-xs font-medium text-muted-foreground">
                  {form.name} • {form.municipality} ({form.priceFrom}€)
                </p>
                <div className="flex flex-wrap gap-3 pt-4">
                  <Button
                    type="button"
                    variant="default"
                    onClick={() => {
                      setForm(INITIAL_FORM);
                      setSubmitted(false);
                    }}
                  >
                    {t(UI_COPY.bizSubmitAnother)}
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/">{t(UI_COPY.backToGuide)}</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-8 space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8"
          >
            <div className="space-y-2">
              <Label>{t(UI_COPY.bizRequestType)}</Label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(
                  [
                    { id: "listing", label: UI_COPY.bizOptionListing },
                    { id: "featured", label: UI_COPY.bizOptionFeatured },
                  ] as const
                ).map((option) => {
                  const active = form.requestType === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setForm((prev) => ({ ...prev, requestType: option.id }))}
                      className={`flex h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {option.id === "featured" ? (
                        <Sparkles className="h-4 w-4 text-paid" aria-hidden="true" />
                      ) : null}
                      {t(option.label)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-name">{t(UI_COPY.bizNameLabel)} *</Label>
              <Input
                id="biz-name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={t(UI_COPY.bizNamePlaceholder)}
                className="h-11 rounded-xl"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-district">{t(UI_COPY.districtLabel)} *</Label>
                <Select
                  value={form.district}
                  onValueChange={(value) => handleDistrictChange(value as DistrictId)}
                >
                  <SelectTrigger id="biz-district" className="h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DISTRICTS.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {t(d.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-municipality">{t(UI_COPY.municipalityLabel)} *</Label>
                <Select
                  value={form.municipality}
                  onValueChange={(municipality) => setForm((prev) => ({ ...prev, municipality }))}
                >
                  <SelectTrigger id="biz-municipality" className="h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {municipalities.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-category">{t(UI_COPY.bizCategoryLabel)} *</Label>
                <Select
                  value={form.category}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, category: value as CategoryId }))
                  }
                >
                  <SelectTrigger id="biz-category" className="h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {t(c.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-price">{t(UI_COPY.bizPriceLabel)} *</Label>
                <Input
                  id="biz-price"
                  type="number"
                  min="1"
                  step="1"
                  value={form.priceFrom}
                  onChange={(e) => setForm((prev) => ({ ...prev, priceFrom: e.target.value }))}
                  placeholder="25"
                  className="h-11 rounded-xl"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-whatsapp">{t(UI_COPY.bizWhatsappLabel)} *</Label>
                <Input
                  id="biz-whatsapp"
                  type="tel"
                  value={form.whatsapp}
                  onChange={(e) => setForm((prev) => ({ ...prev, whatsapp: e.target.value }))}
                  placeholder="+351 912 345 678"
                  className="h-11 rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-email">{t(UI_COPY.bizEmailLabel)} *</Label>
                <Input
                  id="biz-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="reservas@operador.pt"
                  className="h-11 rounded-xl"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-website">{t(UI_COPY.bizWebsiteLabel)}</Label>
              <Input
                id="biz-website"
                type="url"
                value={form.website}
                onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
                placeholder="https://www.teunegocio.pt"
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-desc">{t(UI_COPY.bizDescLabel)} *</Label>
              <Textarea
                id="biz-desc"
                rows={4}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder={t(UI_COPY.bizDescPlaceholder)}
                className="rounded-xl"
                required
              />
            </div>

            {error ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-base font-semibold">
              {t(UI_COPY.bizSubmit)}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}