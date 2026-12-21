import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Language = "pt" | "en" | "fr" | "es" | "de";

export interface BilingualText {
  pt: string;
  en: string;
  fr?: string;
  es?: string;
  de?: string;
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (text: BilingualText) => string;
}

const STORAGE_KEY = "portugal365-lang";
const LanguageContext = createContext<LanguageContextValue | null>(null);

function applyGoogleTranslate(targetLang: Language) {
  if (typeof document === "undefined") return;
  const host = window.location.hostname;
  const cookieVal = targetLang === "pt" ? "/pt/pt" : `/pt/${targetLang}`;
  document.cookie = `googtrans=${cookieVal}; path=/`;
  if (host && host !== "localhost") {
    document.cookie = `googtrans=${cookieVal}; path=/; domain=.${host}`;
  }
  const select = document.querySelector<HTMLSelectElement>(".goog-te-combo");
  if (select && select.value !== targetLang) {
    select.value = targetLang === "pt" ? "" : targetLang;
    select.dispatchEvent(new Event("change"));
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("pt");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY) as Language | null;
      if (stored === "pt" || stored === "en" || stored === "fr" || stored === "es" || stored === "de") {
        setLangState(stored);
        if (stored !== "pt") applyGoogleTranslate(stored);
      }
    } catch {}
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    applyGoogleTranslate(next);
    if (next === "pt") {
      window.location.reload();
    }
  };

  const t = (text: BilingualText) => text[lang] || text.en || text.pt;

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
  forBusinesses: { pt: "Para Empresas", en: "For Businesses", fr: "Entreprises", es: "Empresas", de: "Für Unternehmen" },
  backToGuide: { pt: "Voltar ao Guia", en: "Back to Guide", fr: "Retour au Guide", es: "Volver a la Guía", de: "Zurück zum Guide" },
  navExperiences: { pt: "Experiências", en: "Experiences", fr: "Expériences", es: "Experiencias", de: "Erlebnisse" },
  navSuggestShort: { pt: "Sugerir", en: "Suggest", fr: "Suggérer", es: "Sugerir", de: "Vorschlagen" },
  navSuggestLong: { pt: "Sugerir um Local", en: "Suggest a Place", fr: "Suggérer un Lieu", es: "Sugerir un Lugar", de: "Ort vorschlagen" },
  navItineraryShort: { pt: "Roteiro", en: "Itinerary", fr: "Itinéraire", es: "Itinerario", de: "Route" },
  navItineraryLong: { pt: "O Meu Roteiro", en: "My Itinerary", fr: "Mon Itinéraire", es: "Mi Itinerario", de: "Meine Route" },
  navLevel: { pt: "Nível", en: "Level", fr: "Niveau", es: "Nivel", de: "Stufe" },
  navVisitSingular: { pt: "visita", en: "visit", fr: "visite", es: "visita", de: "Besuch" },
  navVisitPlural: { pt: "visitas", en: "visits", fr: "visites", es: "visitas", de: "Besuche" },
  heroEyebrow: {
    pt: "Porto • Lisboa • Algarve • Alentejo",
    en: "Porto • Lisbon • Algarve • Alentejo",
    fr: "Porto • Lisbonne • Algarve • Alentejo",
    es: "Oporto • Lisboa • Algarve • Alentejo",
    de: "Porto • Lissabon • Algarve • Alentejo",
  },
  heroTitle: {
    pt: "Descobre o melhor de Portugal, de joias grátis a experiências locais.",
    en: "Discover the best of Portugal, from free local gems to curated tours.",
    fr: "Découvrez le meilleur du Portugal, des trésors gratuits aux expériences locales.",
    es: "Descubre lo mejor de Portugal, desde joyas gratis hasta experiencias locales.",
    de: "Entdecke das Beste Portugals, von kostenlosen Schätzen bis zu lokalen Erlebnissen.",
  },
  heroSubtitle: {
    pt: "Jardins, miradouros, feiras semanais e festas populares sem pagar nada — lado a lado com operadores locais diretos e sem comissões.",
    en: "Gardens, viewpoints, weekly markets and street festivals for free — alongside direct local tour operators with zero commissions.",
    fr: "Jardins, belvédères, marchés hebdomadaires et fêtes populaires gratuits — aux côtés d'opérateurs locaux directs sans commission.",
    es: "Jardines, miradores, mercados semanales y fiestas populares gratis — junto a operadores locales directos y sin comisiones.",
    de: "Gärten, Aussichtspunkte, Wochenmärkte und Volksfeste kostenlos — direkt neben lokalen Anbietern ohne Provisionen.",
  },
  districtLabel: { pt: "Região", en: "Region", fr: "Région", es: "Región", de: "Region" },
  municipalityLabel: { pt: "Concelho", en: "Municipality", fr: "Commune", es: "Municipio", de: "Gemeinde" },
  typeLabel: { pt: "Tipo", en: "Type", fr: "Type", es: "Tipo", de: "Typ" },
  all: { pt: "Todos", en: "All", fr: "Tous", es: "Todos", de: "Alle" },
  allMunicipalities: { pt: "Todos os concelhos", en: "All municipalities", fr: "Toutes les communes", es: "Todos los municipios", de: "Alle Gemeinden" },
  typeFree: { pt: "Grátis", en: "Free", fr: "Gratuit", es: "Gratis", de: "Kostenlos" },
  typePaid: { pt: "Operadores", en: "Operators", fr: "Opérateurs", es: "Operadores", de: "Anbieter" },
  listView: { pt: "Vista em Lista", en: "List View", fr: "Vue Liste", es: "Vista de Lista", de: "Listenansicht" },
  mapView: { pt: "Mapa Interativo", en: "Interactive Map", fr: "Carte Interactive", es: "Mapa Interactivo", de: "Interaktive Karte" },
  clearFilters: { pt: "Limpar filtros", en: "Clear filters", fr: "Effacer les filtres", es: "Limpiar filtros", de: "Filter zurücksetzen" },
  resultsSingular: { pt: "descoberta encontrada", en: "discovery found", fr: "découverte trouvée", es: "descubrimiento encontrado", de: "Entdeckung gefunden" },
  resultsPlural: { pt: "descobertas encontradas", en: "discoveries found", fr: "découvertes trouvées", es: "descubrimientos encontrados", de: "Entdeckungen gefunden" },
  emptyTitle: {
    pt: "Nenhum resultado com estes filtros",
    en: "No results match these filters",
    fr: "Aucun résultat avec ces filtres",
    es: "Ningún resultado con estos filtros",
    de: "Keine Ergebnisse für diese Filter",
  },
  emptySubtitle: {
    pt: "Experimenta mudar o concelho, a categoria ou desativar o filtro de fim de semana.",
    en: "Try changing the municipality, category, or turning off the weekend filter.",
    fr: "Essayez de changer la commune, la catégorie ou de désactiver le filtre week-end.",
    es: "Prueba a cambiar el municipio, la categoría o desactivar el filtro de fin de semana.",
    de: "Versuche die Gemeinde oder Kategorie zu ändern oder den Wochenend-Filter auszuschalten.",
  },
  badgeFree: { pt: "GRÁTIS", en: "FREE", fr: "GRATUIT", es: "GRATIS", de: "KOSTENLOS" },
  badgeOutdoors: { pt: "AO AR LIVRE", en: "OUTDOORS", fr: "PLEIN AIR", es: "AL AIRE LIBRE", de: "IM FREIEN" },
  badgePaidPrefix: { pt: "OPERADOR • desde", en: "OPERATOR • from", fr: "OPÉRATEUR • dès", es: "OPERADOR • desde", de: "ANBIETER • ab" },
  badgeFeatured: { pt: "DESTAQUE", en: "FEATURED", fr: "À LA UNE", es: "DESTACADO", de: "HIGHLIGHT" },
  quickFilterFree: { pt: "Grátis", en: "Free", fr: "Gratuit", es: "Gratis", de: "Kostenlos" },
  quickFilterOutdoors: { pt: "Ao Ar Livre", en: "Outdoors", fr: "Plein air", es: "Al aire libre", de: "Im Freien" },
  quickFilterViewpoints: { pt: "Miradouros", en: "Viewpoints", fr: "Belvédères", es: "Miradores", de: "Aussichtspunkte" },
  quickFilterMarkets: { pt: "Mercados e Feiras", en: "Markets & Fairs", fr: "Marchés & Foires", es: "Mercados y Ferias", de: "Märkte & Messen" },
  quickFilterAllRegions: { pt: "Todas as regiões", en: "All regions", fr: "Toutes les régions", es: "Todas las regiones", de: "Alle Regionen" },
  quickFiltersAria: { pt: "Filtros rápidos", en: "Quick filters", fr: "Filtres rapides", es: "Filtros rápidos", de: "Schnellfilter" },
  todaySectionTitle: {
    pt: "Acontece Hoje / Este Fim de Semana",
    en: "Happening Today / This Weekend",
    fr: "Aujourd'hui / Ce Week-end",
    es: "Ocurre Hoy / Este Fin de Semana",
    de: "Heute / Dieses Wochenende",
  },
  todaySectionSubtitle: {
    pt: "Sincronizado com o fuso horário Europe/Lisbon — locais abertos hoje e eventos deste fim de semana.",
    en: "Synced with Europe/Lisbon time — spots open today and this weekend's highlights.",
    fr: "Synchronisé sur l'heure de Lisbonne — lieux ouverts aujourd'hui et événements du week-end.",
    es: "Sincronizado con la hora de Lisboa — lugares abiertos hoy y eventos de este fin de semana.",
    de: "Synchronisiert mit Lissabon-Zeit — heute geöffnete Orte und Wochenend-Highlights.",
  },
  todayTabToday: { pt: "Aberto Hoje", en: "Open Today", fr: "Ouvert Aujourd'hui", es: "Abierto Hoy", de: "Heute Geöffnet" },
  todayTabWeekend: { pt: "Este Fim de Semana", en: "This Weekend", fr: "Ce Week-end", es: "Este Fin de Semana", de: "Dieses Wochenende" },
  todaySeeAll: { pt: "Ver todos na listagem", en: "See all in listing", fr: "Voir tout dans la liste", es: "Ver todos en la lista", de: "Alle in der Liste ansehen" },
  weatherTitle: {
    pt: "Meteorologia em Direto & Sugestões",
    en: "Live Weather & Smart Picks",
    fr: "Météo en Direct & Suggestions",
    es: "Clima en Directo y Sugerencias",
    de: "Live-Wetter & Empfehlungen",
  },
  weatherSource: {
    pt: "Open-Meteo • Hora de Lisboa",
    en: "Open-Meteo • Lisbon Time",
    fr: "Open-Meteo • Heure de Lisbonne",
    es: "Open-Meteo • Hora de Lisboa",
    de: "Open-Meteo • Lissabon-Zeit",
  },
  weatherLoading: {
    pt: "A carregar meteorologia de Portugal...",
    en: "Loading Portugal weather...",
    fr: "Chargement de la météo du Portugal...",
    es: "Cargando el clima de Portugal...",
    de: "Wetter für Portugal wird geladen...",
  },
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Language = "pt" | "en" | "fr" | "es" | "de";

export interface BilingualText {
  pt: string;
  en: string;
  fr?: string;
  es?: string;
  de?: string;
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (text: BilingualText) => string;
}

const STORAGE_KEY = "portugal365-lang";
const LanguageContext = createContext<LanguageContextValue | null>(null);

function applyGoogleTranslate(targetLang: Language) {
  if (typeof document === "undefined") return;
  const host = window.location.hostname;
  const cookieVal = targetLang === "pt" ? "/pt/pt" : `/pt/${targetLang}`;
  document.cookie = `googtrans=${cookieVal}; path=/`;
  if (host && host !== "localhost") {
    document.cookie = `googtrans=${cookieVal}; path=/; domain=.${host}`;
  }
  const select = document.querySelector(".goog-te-combo") as HTMLSelectElement | null;
  if (select && select.value !== targetLang) {
    select.value = targetLang === "pt" ? "" : targetLang;
    select.dispatchEvent(new Event("change"));
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("pt");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY) as Language | null;
      if (stored === "pt" || stored === "en" || stored === "fr" || stored === "es" || stored === "de") {
        setLangState(stored);
        if (stored !== "pt") applyGoogleTranslate(stored);
      }
    } catch {}
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    applyGoogleTranslate(next);
    if (next === "pt") {
      window.location.reload();
    }
  };

  const t = (text: BilingualText) => text[lang] || text.en || text.pt;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>
  );
}
