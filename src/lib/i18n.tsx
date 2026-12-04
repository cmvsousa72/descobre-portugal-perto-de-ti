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

const STORAGE_KEY = "portugal365-lang";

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
  heroEyebrow: {
    pt: "Porto • Lisboa • Algarve • Alentejo",
    en: "Porto • Lisbon • Algarve • Alentejo",
  },
  heroTitle: {
    pt: "Descobre o melhor de Portugal, de joias grátis a experiências locais.",
    en: "Discover the best of Portugal, from free local gems to curated tours.",
  },
  heroSubtitle: {
    pt: "Jardins, miradouros, feiras semanais e festas populares sem pagar nada — lado a lado com operadores locais diretos e sem comissões.",
    en: "Gardens, viewpoints, weekly markets and street festivals for free — alongside direct local tour operators with zero commissions.",
  },
  districtLabel: { pt: "Região", en: "Region" },
  municipalityLabel: { pt: "Concelho", en: "Municipality" },
  typeLabel: { pt: "Tipo", en: "Type" },
  all: { pt: "Todos", en: "All" },
  allMunicipalities: { pt: "Todos os concelhos", en: "All municipalities" },
  typeFree: { pt: "Grátis", en: "Free" },
  typePaid: { pt: "Operadores", en: "Operators" },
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
  badgeOutdoors: { pt: "AO AR LIVRE", en: "OUTDOORS" },
  badgeOpenToday: { pt: "Aberto Hoje", en: "Open Today" },
  badgePaidPrefix: { pt: "OPERADOR • desde", en: "OPERATOR • from" },
  badgeFeatured: { pt: "DESTAQUE", en: "FEATURED" },
  quickFilterFree: { pt: "Grátis", en: "Free" },
  quickFilterOutdoors: { pt: "Ao Ar Livre", en: "Outdoors" },
  quickFilterRiverBeaches: { pt: "Praias Fluviais", en: "River Beaches" },
  quickFilterViewpoints: { pt: "Miradouros", en: "Viewpoints" },
  quickFilterMarkets: { pt: "Mercados e Feiras", en: "Markets & Fairs" },
  quickFilterAllRegions: { pt: "Todas as regiões", en: "All regions" },
  quickFiltersAria: { pt: "Filtros rápidos", en: "Quick filters" },
  todaySectionTitle: {
    pt: "Acontece Hoje / Este Fim de Semana",
    en: "Happening Today / This Weekend",
  },
  todaySectionSubtitle: {
    pt: "Sincronizado com o fuso horário Europe/Lisbon — locais abertos hoje e eventos deste fim de semana.",
    en: "Synced with Europe/Lisbon time — spots open today and this weekend's highlights.",
  },
  todayTabToday: { pt: "Aberto Hoje", en: "Open Today" },
  todayTabWeekend: { pt: "Este Fim de Semana", en: "This Weekend" },
  todaySeeAll: { pt: "Ver todos na listagem", en: "See all in listing" },
  weatherTitle: {
    pt: "Meteorologia em Direto & Sugestões",
    en: "Live Weather & Smart Picks",
  },
  weatherSource: {
    pt: "Open-Meteo • Hora de Lisboa",
    en: "Open-Meteo • Lisbon Time",
  },
  weatherLoading: {
    pt: "A carregar meteorologia de Portugal...",
    en: "Loading Portugal weather...",
  },
  weatherError: {
    pt: "Meteorologia temporariamente indisponível — continua a explorar as sugestões abertas hoje.",
    en: "Weather temporarily unavailable — keep exploring spots open today.",
  },
  weatherApplyOutdoors: {
    pt: "Ver atividades ao ar livre",
    en: "Explore outdoor picks",
  },
  weatherApplyMarkets: {
    pt: "Ver mercados cobertos",
    en: "Explore covered markets",
  },
  weatherSuggestedSpot: { pt: "Sugestão agora", en: "Suggested now" },
  distanceLabel: { pt: "Distância", en: "Distance" },
  durationLabel: { pt: "Duração", en: "Duration" },
  difficultyLabel: { pt: "Dificuldade", en: "Difficulty" },
  bestTimeLabel: { pt: "Melhor hora / época", en: "Best time / season" },
  freeParkingLabel: { pt: "Estacionamento gratuito", en: "Free parking tip" },
  openDaysLabel: { pt: "Dias abertos", en: "Open days" },
  coordinatesLabel: { pt: "Coordenadas GPS", en: "GPS Coordinates" },
  petFriendly: { pt: "Pet-Friendly", en: "Pet-Friendly" },
  notPetFriendly: { pt: "Sem animais", en: "No pets" },
  familyFriendly: { pt: "Para Famílias", en: "Family-Friendly" },
  notFamilyFriendly: { pt: "Recomendado adultos", en: "Adults recommended" },
  whatToBringTitle: { pt: "O que levar", en: "What to bring" },
  viewOnGoogleMaps: { pt: "Ver no Google Maps", en: "View on Google Maps" },
  openInGoogleMaps: { pt: "Abrir no Google Maps", en: "Open in Google Maps" },
  placeNotFoundTitle: { pt: "Local não encontrado", en: "Place not found" },
  placeNotFoundBody: {
    pt: "Não encontrámos este local no guia Portugal365. Volta à listagem para explorar todas as experiências.",
    en: "We couldn't find this spot in the Portugal365 guide. Head back to explore all experiences.",
  },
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
  mapLegendPaid: { pt: "Operador Local", en: "Local Operator" },
  mapLegendFeatured: { pt: "Destaque", en: "Featured" },
  mapLoading: { pt: "A carregar mapa interativo...", en: "Loading interactive map..." },
  footerTagline: {
    pt: "Portugal365 — Guia hiperlocal de eventos gratuitos e operadores turísticos sem comissões.",
    en: "Portugal365 — Hyperlocal guide to free events and zero-commission local operators.",
  },
  bizEyebrow: {
    pt: "Para Operadores & Negócios Locais • 0% Comissões",
    en: "For Operators & Local Businesses • 0% Commissions",
  },
  bizTitle: {
    pt: "Coloca a tua experiência no radar de quem já está no concelho.",
    en: "Put your experience in front of travelers already in your municipality.",
  },
  bizSubtitle: {
    pt: "No Portugal365 cobramos 0% de comissões por reserva: os clientes falam diretamente contigo por WhatsApp, telefone ou site. Regista a tua atividade ou pede o selo de Destaque no topo do concelho.",
    en: "On Portugal365 we charge 0% booking commissions: travelers contact you directly via WhatsApp, phone, or website. List your experience or request Featured placement in your municipality.",
  },
  bizAreaLabel: { pt: "Área de atividade", en: "Business area" },
  bizRequestType: { pt: "Tipo de pedido", en: "Request type" },
  bizOptionListing: {
    pt: "Registar operador / experiência",
    en: "List operator / experience",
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
  bizWebsiteLabel: { pt: "Website ou Instagram (opcional)", en: "Website or Instagram (optional)" },
  bizDescLabel: { pt: "Descrição breve e horários", en: "Short description & schedule" },
  bizDescPlaceholder: {
    pt: "Conta-nos o que inclui a experiência, ponto de encontro e horários habituais...",
    en: "Tell us what is included, meeting point, and regular schedule...",
  },
  bizSubmit: { pt: "Enviar pedido", en: "Submit request" },
  bizSubmitting: { pt: "A gravar registo...", en: "Saving registration..." },
  bizSuccessTitle: { pt: "Registo gravado com sucesso!", en: "Registration saved!" },
  bizSuccessBody: {
    pt: "Os dados foram gravados na base de dados com estado pendente. A equipa Portugal365 vai rever o teu registo em breve — se preferires acelerar, podes também enviar confirmação por WhatsApp ou Email.",
    en: "Your details have been saved to our database with pending status. The Portugal365 team will review your listing shortly — if you'd like to speed things up, you can also send confirmation via WhatsApp or Email.",
  },
  bizSubmitAnother: { pt: "Submeter outra atividade", en: "Submit another activity" },
} as const;
