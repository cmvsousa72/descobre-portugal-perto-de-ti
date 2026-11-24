import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Language = "pt" | "en";

export interface BilingualText {
  pt: string;
  en: string;
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (text: BilingualText) => string;
}

const STORAGE_KEY = "descobrept-lang";

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("pt");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "pt" || stored === "en") {
        setLangState(stored);
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const t = (text: BilingualText) => text[lang];

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}

export const UI_COPY = {
  forBusinesses: { pt: "Para Empresas", en: "For Businesses" },
  backToGuide: { pt: "Voltar ao Guia", en: "Back to Guide" },
  heroEyebrow: { pt: "Porto • Lisboa • Algarve", en: "Porto • Lisbon • Algarve" },
  heroTitle: {
    pt: "Descobre o melhor de Portugal, de joias grátis a experiências locais.",
    en: "Discover the best of Portugal, from free local gems to curated tours.",
  },
  heroSubtitle: {
    pt: "Jardins, miradouros, feiras semanais e festas populares sem pagar nada — lado a lado com operadores locais de confiança.",
    en: "Gardens, viewpoints, weekly markets and street festivals for free — alongside trusted local tour operators.",
  },
  districtLabel: { pt: "Distrito", en: "District" },
  municipalityLabel: { pt: "Concelho", en: "Municipality" },
  typeLabel: { pt: "Tipo", en: "Type" },
  all: { pt: "Todos", en: "All" },
  allMunicipalities: { pt: "Todos os concelhos", en: "All municipalities" },
  typeFree: { pt: "Grátis", en: "Free" },
  typePaid: { pt: "Experiências Pagas", en: "Paid Experiences" },
  happeningSoon: {
    pt: "Acontece Hoje / Este Fim de Semana",
    en: "Happening Today / This Weekend",
  },
  listView: { pt: "Vista em Lista", en: "List View" },
  mapView: { pt: "Mapa Interativo", en: "Interactive Map" },
  clearFilters: { pt: "Limpar filtros", en: "Clear filters" },
  resultsSingular: { pt: "descoberta encontrada", en: "discovery found" },
  resultsPlural: { pt: "descobertas encontradas", en: "discoveries found" },
  emptyTitle: {
    pt: "Nenhum resultado com estes filtros",
    en: "No results match these filters",
  },
  emptySubtitle: {
    pt: "Experimenta mudar o concelho, a categoria ou desativar o filtro de fim de semana.",
    en: "Try changing the municipality, category, or turning off the weekend filter.",
  },
  badgeFree: { pt: "GRÁTIS", en: "FREE" },
  badgePaidPrefix: { pt: "EXPERIÊNCIA PAGA • desde", en: "PAID EXPERIENCE • from" },
  badgeFeatured: { pt: "DESTAQUE", en: "SPONSORED" },
  modalTipsTitle: { pt: "Dicas úteis", en: "Useful tips" },
  modalLocationTitle: { pt: "Localização", en: "Location" },
  modalScheduleTitle: { pt: "Horário / Data", en: "Schedule / Dates" },
  modalOpenMaps: { pt: "Abrir no Google Maps / Como Chegar", en: "Open in Google Maps / Directions" },
  modalShare: { pt: "Partilhar", en: "Share" },
  modalShareCopied: {
    pt: "Ligação copiada para partilhar!",
    en: "Link copied to share!",
  },
  modalWhatsapp: { pt: "Reservar / Falar no WhatsApp", en: "Book / Chat on WhatsApp" },
  modalWebsite: { pt: "Visitar Website", en: "Visit Website" },
  modalFromPrice: { pt: "Desde", en: "From" },
  modalPerPerson: { pt: "por pessoa", en: "per person" },
  mapOpenDetail: { pt: "Ver detalhes", en: "View details" },
  mapLegendFree: { pt: "Grátis", en: "Free" },
  mapLegendPaid: { pt: "Experiência Paga", en: "Paid Experience" },
  mapLegendFeatured: { pt: "Destaque", en: "Sponsored" },
  mapLoading: { pt: "A carregar mapa interativo...", en: "Loading interactive map..." },
  footerTagline: {
    pt: "DescobrePT — Guia hiperlocal de experiências gratuitas e operadores portugueses.",
    en: "DescobrePT — Hyperlocal guide to free gems and Portuguese local operators.",
  },
  bizEyebrow: { pt: "Para Operadores & Negócios Locais", en: "For Operators & Local Businesses" },
  bizTitle: {
    pt: "Coloca a tua experiência no radar de quem já está no concelho.",
    en: "Put your experience in front of travelers already in your municipality.",
  },
  bizSubtitle: {
    pt: "Submete a tua atividade paga no DescobrePT ou pede o selo de Destaque para apareceres no topo da lista e do mapa.",
    en: "Submit your paid activity to DescobrePT or request Featured placement to appear at the top of list and map results.",
  },
  bizRequestType: { pt: "Tipo de pedido", en: "Request type" },
  bizOptionListing: {
    pt: "Submeter atividade paga",
    en: "Submit a paid activity",
  },
  bizOptionFeatured: {
    pt: "Pedir destaque no concelho",
    en: "Request municipality spotlight",
  },
  bizNameLabel: { pt: "Nome do negócio ou experiência", en: "Business or experience name" },
  bizNamePlaceholder: {
    pt: "Ex.: Passeio de Barco na Ria Formosa",
    en: "e.g., Ria Formosa Boat Excursion",
  },
  bizCategoryLabel: { pt: "Categoria", en: "Category" },
  bizPriceLabel: { pt: "Preço inicial (€)", en: "Starting price (€)" },
  bizWhatsappLabel: { pt: "WhatsApp / Telefone", en: "WhatsApp / Phone" },
  bizEmailLabel: { pt: "Email de contacto", en: "Contact email" },
  bizWebsiteLabel: { pt: "Website (opcional)", en: "Website (optional)" },
  bizDescLabel: { pt: "Descrição breve e horários", en: "Short description & schedule" },
  bizDescPlaceholder: {
    pt: "Conta-nos o que inclui a experiência, ponto de encontro e horários habituais...",
    en: "Tell us what is included, meeting point, and regular schedule...",
  },
  bizSubmit: { pt: "Enviar pedido", en: "Submit request" },
  bizSuccessTitle: { pt: "Pedido recebido com sucesso!", en: "Request received!" },
  bizSuccessBody: {
    pt: "A equipa DescobrePT vai rever os dados da tua atividade para o concelho selecionado e entrar em contacto em breve.",
    en: "The DescobrePT team will review your activity details for the selected municipality and get in touch shortly.",
  },
  bizSubmitAnother: { pt: "Submeter outra atividade", en: "Submit another activity" },
} as const;