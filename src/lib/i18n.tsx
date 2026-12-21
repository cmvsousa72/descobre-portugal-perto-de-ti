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
  weatherError: {
    pt: "Meteorologia temporariamente indisponível — continua a explorar as sugestões abertas hoje.",
    en: "Weather temporarily unavailable — keep exploring spots open today.",
    fr: "Météo temporairement indisponible — continuez à explorer les lieux ouverts aujourd'hui.",
    es: "Clima temporalmente no disponible — sigue explorando los lugares abiertos hoy.",
    de: "Wetter vorübergehend nicht verfügbar — entdecke weiterhin heute geöffnete Orte.",
  },
  weatherApplyOutdoors: {
    pt: "Ver atividades ao ar livre",
    en: "Explore outdoor picks",
    fr: "Voir les activités en plein air",
    es: "Ver actividades al aire libre",
    de: "Outdoor-Aktivitäten ansehen",
  },
  weatherApplyMarkets: {
    pt: "Ver mercados cobertos",
    en: "Explore covered markets",
    fr: "Voir les marchés couverts",
    es: "Ver mercados cubiertos",
    de: "Überdachte Märkte ansehen",
  },
  weatherSuggestedSpot: { pt: "Sugestão agora", en: "Suggested now", fr: "Suggestion du moment", es: "Sugerencia ahora", de: "Empfehlung jetzt" },
  distanceLabel: { pt: "Distância", en: "Distance", fr: "Distance", es: "Distancia", de: "Entfernung" },
  durationLabel: { pt: "Duração", en: "Duration", fr: "Durée", es: "Duración", de: "Dauer" },
  difficultyLabel: { pt: "Dificuldade", en: "Difficulty", fr: "Difficulté", es: "Dificultad", de: "Schwierigkeit" },
  bestTimeLabel: { pt: "Melhor hora / época", en: "Best time / season", fr: "Meilleur moment / saison", es: "Mejor hora / época", de: "Beste Zeit / Saison" },
  freeParkingLabel: { pt: "Estacionamento gratuito", en: "Free parking tip", fr: "Parking gratuit", es: "Aparcamiento gratuito", de: "Kostenloses Parken" },
  openDaysLabel: { pt: "Dias abertos", en: "Open days", fr: "Jours d'ouverture", es: "Días abierto", de: "Öffnungstage" },
  coordinatesLabel: { pt: "Coordenadas GPS", en: "GPS Coordinates", fr: "Coordonnées GPS", es: "Coordenadas GPS", de: "GPS-Koordinaten" },
  petFriendly: { pt: "Pet-Friendly", en: "Pet-Friendly", fr: "Animaux acceptés", es: "Admiten mascotas", de: "Haustierfreundlich" },
  notPetFriendly: { pt: "Sem animais", en: "No pets", fr: "Animaux non admis", es: "Sin mascotas", de: "Keine Haustiere" },
  familyFriendly: { pt: "Para Famílias", en: "Family-Friendly", fr: "Idéal en famille", es: "Para familias", de: "Familienfreundlich" },
  notFamilyFriendly: { pt: "Recomendado adultos", en: "Adults recommended", fr: "Conseillé aux adultes", es: "Recomendado adultos", de: "Für Erwachsene empfohlen" },
  whatToBringTitle: { pt: "O que levar", en: "What to bring", fr: "Quoi apporter", es: "Qué llevar", de: "Was mitbringen" },
  viewOnGoogleMaps: { pt: "Ver no Google Maps", en: "View on Google Maps", fr: "Voir sur Google Maps", es: "Ver en Google Maps", de: "Auf Google Maps ansehen" },
  openInGoogleMaps: { pt: "Abrir no Google Maps", en: "Open in Google Maps", fr: "Ouvrir dans Google Maps", es: "Abrir en Google Maps", de: "In Google Maps öffnen" },
  placeNotFoundTitle: { pt: "Local não encontrado", en: "Place not found", fr: "Lieu introuvable", es: "Lugar no encontrado", de: "Ort nicht gefunden" },
  placeNotFoundBody: {
    pt: "Não encontrámos este local no guia Portugal365. Volta à listagem para explorar todas as experiências.",
    en: "We couldn't find this spot in the Portugal365 guide. Head back to explore all experiences.",
    fr: "Nous n'avons pas trouvé ce lieu dans le guide Portugal365. Retournez à la liste pour explorer toutes les expériences.",
    es: "No encontramos este lugar en la guía Portugal365. Vuelve al listado para explorar todas las experiencias.",
    de: "Wir konnten diesen Ort im Portugal365-Guide nicht finden. Kehre zur Liste zurück, um alle Erlebnisse zu entdecken.",
  },
  modalTipsTitle: { pt: "Dicas úteis", en: "Useful tips", fr: "Conseils utiles", es: "Consejos útiles", de: "Nützliche Tipps" },
  modalLocationTitle: { pt: "Localização", en: "Location", fr: "Emplacement", es: "Ubicación", de: "Standort" },
  modalScheduleTitle: { pt: "Horário / Data", en: "Schedule / Dates", fr: "Horaires / Dates", es: "Horario / Fecha", de: "Öffnungszeiten / Datum" },
  modalOpenMaps: { pt: "Abrir no Google Maps / Como Chegar", en: "Open in Google Maps / Directions", fr: "Ouvrir dans Google Maps / Itinéraire", es: "Abrir en Google Maps / Cómo llegar", de: "In Google Maps öffnen / Route" },
  modalShare: { pt: "Partilhar", en: "Share", fr: "Partager", es: "Compartir", de: "Teilen" },
  modalShareCopied: {
    pt: "Ligação copiada para partilhar!",
    en: "Link copied to share!",
    fr: "Lien copié pour partager !",
    es: "¡Enlace copiado para compartir!",
    de: "Link zum Teilen kopiert!",
  },
  modalWhatsapp: { pt: "Reservar / Falar no WhatsApp", en: "Book / Chat on WhatsApp", fr: "Réserver / Discuter sur WhatsApp", es: "Reservar / Hablar por WhatsApp", de: "Buchen / Auf WhatsApp schreiben" },
  modalWebsite: { pt: "Visitar Website", en: "Visit Website", fr: "Visiter le site web", es: "Visitar sitio web", de: "Webseite besuchen" },
  modalFromPrice: { pt: "Desde", en: "From", fr: "Dès", es: "Desde", de: "Ab" },
  modalPerPerson: { pt: "por pessoa", en: "per person", fr: "par personne", es: "por persona", de: "pro Person" },
  mapOpenDetail: { pt: "Ver detalhes", en: "View details", fr: "Voir les détails", es: "Ver detalles", de: "Details ansehen" },
  mapLegendFree: { pt: "Grátis", en: "Free", fr: "Gratuit", es: "Gratis", de: "Kostenlos" },
  mapLegendPaid: { pt: "Operador Local", en: "Local Operator", fr: "Opérateur Local", es: "Operador Local", de: "Lokaler Anbieter" },
  mapLegendFeatured: { pt: "Destaque", en: "Featured", fr: "À la une", es: "Destacado", de: "Highlight" },
  mapLoading: { pt: "A carregar mapa interativo...", en: "Loading interactive map...", fr: "Chargement de la carte interactive...", es: "Cargando mapa interactivo...", de: "Interaktive Karte wird geladen..." },
  footerTagline: {
    pt: "Portugal365 — Guia hiperlocal de eventos gratuitos e operadores turísticos sem comissões.",
    en: "Portugal365 — Hyperlocal guide to free events and zero-commission local operators.",
    fr: "Portugal365 — Guide hyperlocal d'événements gratuits et d'opérateurs touristiques sans commission.",
    es: "Portugal365 — Guía hiperlocal de eventos gratuitos y operadores turísticos sin comisiones.",
    de: "Portugal365 — Hyperlokaler Guide für kostenlose Events und lokale Anbieter ohne Provisionen.",
  },
  bizEyebrow: {
    pt: "Para Operadores & Negócios Locais • 0% Comissões",
    en: "For Operators & Local Businesses • 0% Commissions",
    fr: "Pour Opérateurs & Commerces Locaux • 0% Commission",
    es: "Para Operadores y Negocios Locales • 0% Comisiones",
    de: "Für Anbieter & Lokale Geschäfte • 0% Provision",
  },
  bizTitle: {
    pt: "Coloca a tua experiência no radar de quem já está no concelho.",
    en: "Put your experience in front of travelers already in your municipality.",
    fr: "Placez votre expérience devant les voyageurs déjà présents dans votre commune.",
    es: "Pon tu experiencia en el radar de quienes ya están en el municipio.",
    de: "Bringe dein Erlebnis auf den Radar von Reisenden direkt vor Ort.",
  },
  bizSubtitle: {
    pt: "No Portugal365 cobramos 0% de comissões por reserva: os clientes falam diretamente contigo por WhatsApp, telefone ou site. Regista a tua atividade ou pede o selo de Destaque no topo do concelho.",
    en: "On Portugal365 we charge 0% booking commissions: travelers contact you directly via WhatsApp, phone, or website. List your experience or request Featured placement in your municipality.",
    fr: "Sur Portugal365, nous prélevons 0% de commission : les clients vous contactent directement via WhatsApp, téléphone ou site web.",
    es: "En Portugal365 cobramos 0% de comisiones por reserva: los clientes hablan directamente contigo por WhatsApp, teléfono o web.",
    de: "Auf Portugal365 berechnen wir 0% Buchungsprovision: Kunden kontaktieren dich direkt per WhatsApp, Telefon oder Website.",
  },
  bizAreaLabel: { pt: "Área de atividade", en: "Business area", fr: "Secteur d'activité", es: "Área de actividad", de: "Tätigkeitsbereich" },
  bizRequestType: { pt: "Tipo de pedido", en: "Request type", fr: "Type de demande", es: "Tipo de solicitud", de: "Anfragetyp" },
  bizOptionListing: {
    pt: "Registar operador / experiência",
    en: "List operator / experience",
    fr: "Inscrire un opérateur / expérience",
    es: "Registrar operador / experiencia",
    de: "Anbieter / Erlebnis eintragen",
  },
  bizOptionFeatured: {
    pt: "Pedir destaque no concelho",
    en: "Request municipality spotlight",
    fr: "Demander la mise en avant",
    es: "Solicitar destacado en el municipio",
    de: "Highlight in der Gemeinde anfragen",
  },
  bizNameLabel: { pt: "Nome do negócio ou experiência", en: "Business or experience name", fr: "Nom de l'entreprise ou expérience", es: "Nombre del negocio o experiencia", de: "Name des Unternehmens oder Erlebnisses" },
  bizNamePlaceholder: {
    pt: "Ex.: Passeio de Barco na Ria Formosa",
    en: "e.g., Ria Formosa Boat Excursion",
    fr: "Ex. : Excursion en bateau dans la Ria Formosa",
    es: "Ej.: Paseo en barco por la Ría Formosa",
    de: "z. B. Bootstour in der Ria Formosa",
  },
  bizCategoryLabel: { pt: "Categoria", en: "Category", fr: "Catégorie", es: "Categoría", de: "Kategorie" },
  bizPriceLabel: { pt: "Preço inicial (€)", en: "Starting price (€)", fr: "Prix de départ (€)", es: "Precio inicial (€)", de: "Startpreis (€)" },
  bizWhatsappLabel: { pt: "WhatsApp / Telefone", en: "WhatsApp / Phone", fr: "WhatsApp / Téléphone", es: "WhatsApp / Teléfono", de: "WhatsApp / Telefon" },
  bizEmailLabel: { pt: "Email de contacto", en: "Contact email", fr: "Email de contact", es: "Email de contacto", de: "Kontakt-E-Mail" },
  bizWebsiteLabel: { pt: "Website ou Instagram (opcional)", en: "Website or Instagram (optional)", fr: "Site web ou Instagram (optionnel)", es: "Web o Instagram (opcional)", de: "Website oder Instagram (optional)" },
  bizDescLabel: { pt: "Descrição breve e horários", en: "Short description & schedule", fr: "Brève description et horaires", es: "Breve descripción y horarios", de: "Kurze Beschreibung & Zeiten" },
  bizDescPlaceholder: {
    pt: "Conta-nos o que inclui a experiência, ponto de encontro e horários habituais...",
    en: "Tell us what is included, meeting point, and regular schedule...",
    fr: "Décrivez ce qui est inclus, le point de rendez-vous et les horaires...",
    es: "Cuéntanos qué incluye la experiencia, punto de encuentro y horarios...",
    de: "Erzähle uns, was enthalten ist, Treffpunkt und reguläre Zeiten...",
  },
  bizSubmit: { pt: "Enviar pedido", en: "Submit request", fr: "Envoyer la demande", es: "Enviar solicitud", de: "Anfrage senden" },
  bizSubmitting: { pt: "A gravar registo...", en: "Saving registration...", fr: "Enregistrement...", es: "Guardando registro...", de: "Wird gespeichert..." },
  bizSuccessTitle: { pt: "Registo gravado com sucesso!", en: "Registration saved!", fr: "Inscription enregistrée !", es: "¡Registro guardado con éxito!", de: "Registrierung gespeichert!" },
  bizSuccessBody: {
    pt: "Os dados foram gravados na base de dados com estado pendente. A equipa Portugal365 vai rever o teu registo em breve — se preferires acelerar, podes também enviar confirmação por WhatsApp ou Email.",
    en: "Your details have been saved to our database with pending status. The Portugal365 team will review your listing shortly — if you'd like to speed things up, you can also send confirmation via WhatsApp or Email.",
    fr: "Vos données ont été enregistrées. L'équipe Portugal365 examinera votre fiche prochainement.",
    es: "Los datos se han guardado correctamente. El equipo de Portugal365 revisará tu ficha en breve.",
    de: "Deine Daten wurden gespeichert. Das Portugal365-Team wird deinen Eintrag in Kürze prüfen.",
  },
  bizSubmitAnother: { pt: "Submeter outra atividade", en: "Submit another activity", fr: "Soumettre une autre activité", es: "Enviar otra actividad", de: "Weitere Aktivität eintragen" },
} as const;
