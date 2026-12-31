import { Input } from "@/components/ui/input";
import { CMS_LINKS, cmsActionConfig, cmsText, type CmsActionKey, type CmsLink, type CmsTextKey, type SiteLayout } from "@/lib/cms-home";
import { UI_COPY, type Language } from "@/lib/i18n";
import { CONTACT_EMAIL } from "@/lib/contact";

type TextDefinition = { key: CmsTextKey; name: string; pt: string; en: string };
type ActionDefinition = { key: CmsActionKey; name: string; pt: string; en: string; href: CmsLink };
const headerActions: ActionDefinition[] = [
  { key: "headerQr", name: "QR gratuito", pt: "QR Grátis", en: "Free QR", href: "/kit-qr" },
  { key: "headerJoin", name: "Adesões", pt: "Aderir", en: "Join", href: "/empresas" },
  { key: "navExperiences", name: "Experiências", ...UI_COPY.navExperiences, href: "/experiencias" },
  { key: "navSuggest", name: "Sugerir local", ...UI_COPY.navSuggestLong, href: "/sugerir" },
];
const footerActions: ActionDefinition[] = [
  { key: "footerSuggest", name: "Sugerir local", pt: "Sugerir um Local", en: "Suggest a Place", href: "/sugerir" },
  { key: "footerQr", name: "QR gratuito", pt: "QR Grátis", en: "Free QR", href: "/kit-qr" },
  { key: "footerAffiliates", name: "Afiliados", pt: "Afiliados", en: "Affiliates", href: "/afiliados" },
  { key: "footerAmbassadors", name: "Embaixadores", pt: "Embaixadores", en: "Ambassadors", href: "/embaixadores" },
  { key: "footerCommerce", name: "Gastronomia e Comércio Local", pt: "Gastronomia e Comércio Local", en: "Food & local businesses", href: "/empresas" },
  { key: "footerMunicipalities", name: "Municípios", pt: "Municípios", en: "Municipalities", href: "/municipios" },
];
const headerTexts: TextDefinition[] = [
  { key: "back", name: "Voltar ao guia (nas empresas)", ...UI_COPY.backToGuide },
  { key: "suggestShort", name: "Sugerir (telemóvel)", ...UI_COPY.navSuggestShort },
];
const footerTexts: TextDefinition[] = [
  { key: "districts", name: "Título dos distritos", pt: "O que visitar em cada distrito", en: "What to visit in each district" },
  { key: "helpHeading", name: "Título da ajuda", pt: "Temas & Perguntas Frequentes", en: "Topics & Frequently Asked Questions" },
  { key: "helpCulture", name: "Cultura", pt: "O Projeto e a Nossa Cultura", en: "Project & Our Culture" },
  { key: "helpMembership", name: "Adesões", pt: "Adesões Comerciais e Destaques", en: "Memberships & Highlights" },
  { key: "helpAffiliates", name: "Afiliados", pt: "Programa de Afiliados", en: "Affiliate Program" },
  { key: "helpVisitors", name: "Visitantes", pt: "Guia para Visitantes", en: "Visitor Guide" },
  { key: "helpPrivacy", name: "Privacidade", pt: "Curadoria e Privacidade", en: "Curation & Privacy" },
  { key: "helpQr", name: "QR gratuito", pt: "QR Grátis (Particulares e Espaços)", en: "Free QR (Individuals & Venues)" },
  { key: "helpAll", name: "Todas as perguntas", pt: "Ver Todas as Perguntas", en: "See All Questions" },
  { key: "tagline", name: "Descrição do projeto", ...UI_COPY.footerTagline },
  { key: "contact", name: "Contacto", pt: "Contacto e suporte", en: "Contact and support" },
];
function original(item: TextDefinition | ActionDefinition, lang: Language) {
  return (item as unknown as Partial<Record<Language, string>>)[lang] || (lang === "pt" ? item.pt : item.en);
}

export function CmsLayoutEditor({ site, lang, onChange, disabled }: { site: SiteLayout | undefined; lang: Language; onChange: (site: SiteLayout) => void; disabled: boolean }) {
  const changeText = (key: CmsTextKey, value: string) => onChange({ ...site, texts: { ...site?.texts, [key]: { ...site?.texts?.[key], [lang]: value } } });
  const changeAction = (key: CmsActionKey, patch: NonNullable<NonNullable<SiteLayout["actions"]>[CmsActionKey]>) =>
    onChange({ ...site, actions: { ...site?.actions, [key]: { ...site?.actions?.[key], ...patch } } });
  const textField = (item: TextDefinition) => <label key={item.key} className="block space-y-1 text-sm font-medium">{item.name}
    <Input disabled={disabled} maxLength={item.key === "suggestShort" ? 18 : 120} placeholder={original(item, lang)} value={site?.texts?.[item.key]?.[lang] ?? ""} onChange={(e) => changeText(item.key, e.target.value)} />
  </label>;
  const actionField = (item: ActionDefinition) => {
    const current = cmsActionConfig(site, item.key, lang, original(item, lang), item.href);
    return <div key={item.key} className="space-y-2 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-3"><strong className="text-sm">{item.name}</strong><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={current.visible} disabled={disabled} onChange={(e) => changeAction(item.key, { hidden: !e.target.checked })} /> Visível</label></div>
      <label className="block space-y-1 text-xs">Texto<Input disabled={disabled} maxLength={32} placeholder={original(item, lang)} value={site?.actions?.[item.key]?.label?.[lang] ?? ""} onChange={(e) => changeAction(item.key, { label: { ...site?.actions?.[item.key]?.label, [lang]: e.target.value } })} /></label>
      <label className="block space-y-1 text-xs">Destino<select disabled={disabled} className="block h-9 w-full rounded-md border bg-background px-2" value={current.href} onChange={(e) => changeAction(item.key, { href: e.target.value as CmsLink })}>{CMS_LINKS.map((href) => <option key={href} value={href}>{href === "/" ? "Página inicial" : href}</option>)}</select></label>
    </div>;
  };
  const displayActions = (items: ActionDefinition[]) => items.map((item) => {
    const current = cmsActionConfig(site, item.key, lang, original(item, lang), item.href);
    return current.visible ? <span key={item.key} className="rounded-full border bg-card px-3 py-1 text-xs font-semibold text-primary">{current.label}</span> : null;
  });
  const displayText = (item: TextDefinition) => cmsText(site, item.key, lang, original(item, lang));
  return <div className="space-y-4">
    <p className="text-xs text-muted-foreground">Deixa um texto vazio para manter o original. Os destinos e a visibilidade aplicam-se a todos os idiomas. As traduções públicas continuam a utilizar o sistema existente do site.</p>
    <details open className="rounded-2xl border bg-card p-4">
      <summary className="cursor-pointer font-semibold">Cabeçalho e menu</summary>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{headerActions.map(actionField)}</div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{headerTexts.map(textField)}</div>
      <div className="mt-4 rounded-xl border bg-background p-3" aria-label="Pré-visualização do cabeçalho"><div className="flex flex-wrap items-center justify-between gap-3"><strong className="font-display text-lg text-primary">Portugal365</strong><div className="flex flex-wrap gap-2">{displayActions(headerActions.slice(0, 2))}</div></div><div className="mt-2 flex flex-wrap justify-end gap-2 border-t pt-2">{displayActions(headerActions.slice(2))}</div></div>
    </details>
    <details className="rounded-2xl border bg-card p-4">
      <summary className="cursor-pointer font-semibold">Rodapé e contactos</summary>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">{footerActions.map(actionField)}</div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{footerTexts.map(textField)}</div>
      <div className="mt-4 space-y-3 rounded-xl border bg-sand/70 p-4 text-center text-xs" aria-label="Pré-visualização do rodapé">
        <p className="font-bold">{displayText(footerTexts[0]!)}</p>
        <p className="text-muted-foreground">Distritos e regiões (lista existente)</p>
        <p className="font-bold">{displayText(footerTexts[1]!)}</p>
        <div className="flex flex-wrap justify-center gap-2">{footerTexts.slice(2, 9).map((field) => <span key={field.key}>{displayText(field)}</span>)}</div>
        <div className="flex flex-wrap justify-center gap-2">{displayActions(footerActions)}</div>
        <p>{displayText(footerTexts[9]!)}</p><p>{displayText(footerTexts[10]!)}: {CONTACT_EMAIL}</p>
      </div>
    </details>
  </div>;
}
