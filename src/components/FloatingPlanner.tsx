import { useEffect, useState } from "react";
import { MessageSquareText, Plus, Route as RouteIcon, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { PlanGenerator } from "@/components/PlanGenerator";
import type { Place } from "@/data/place-types";
import { PLACES } from "@/data/places";
import { fetchInventoryPlaces } from "@/lib/pontos-interesse";
import { getLocalSlug, getPriceBadge, mergeDuplicatePlaces } from "@/lib/place-meta";
import { useVisitor } from "@/lib/visitor";

type LangCode = "pt" | "en" | "fr" | "es" | "de";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  places?: Place[];
};

const UI_TEXT: Record<
  LangCode,
  {
    openBtn: string;
    headerTitle: string;
    myItinerary: string;
    tabChat: string;
    tabPlan: string;
    welcome: string;
    placeholder: string;
    searching: string;
    savedToast: string;
    addBtn: string;
    freeLabel: string;
    prompts: string[];
  }
> = {
  pt: {
    openBtn: "Criar Plano do Dia",
    headerTitle: "Guia Portugal365",
    myItinerary: "O Meu Roteiro",
    tabChat: "Conversar com o Guia",
    tabPlan: "Criar Plano do Dia",
    welcome: "Olá! Pergunta-me onde ir ou o que visitar (ex: «grátis em Sintra», «com crianças no Porto», «almoço em Albufeira») ou cria um plano completo.",
    placeholder: "Pergunta onde ir, o que fazer...",
    searching: "A pesquisar locais...",
    savedToast: "Atualizado n'O Meu Roteiro.",
    addBtn: "Roteiro",
    freeLabel: "GRÁTIS",
    prompts: ["Grátis em Lisboa", "Com crianças no Porto", "Visitar no Algarve", "Castelos no Alentejo"],
  },
  en: {
    openBtn: "Create Daily Plan",
    headerTitle: "Portugal365 Guide",
    myItinerary: "My Itinerary",
    tabChat: "Ask the Guide",
    tabPlan: "Create Daily Plan",
    welcome: "Hi! Ask me where to go or what to visit (e.g. «free in Sintra», «with kids in Porto», «lunch in Albufeira») or build a full day plan.",
    placeholder: "Ask where to go, what to do...",
    searching: "Searching places...",
    savedToast: "Updated in My Itinerary.",
    addBtn: "Itinerary",
    freeLabel: "FREE",
    prompts: ["Free in Lisbon", "With kids in Porto", "Visit Algarve", "Castles in Alentejo"],
  },
  fr: {
    openBtn: "Créer un Plan",
    headerTitle: "Guide Portugal365",
    myItinerary: "Mon Itinéraire",
    tabChat: "Parler au Guide",
    tabPlan: "Créer un Plan",
    welcome: "Bonjour ! Demandez-moi où aller ou quoi visiter (ex : « gratuit à Sintra », « avec enfants à Porto », « déjeuner à Albufeira »).",
    placeholder: "Demandez où aller, quoi faire...",
    searching: "Recherche en cours...",
    savedToast: "Mis à jour dans Mon Itinéraire.",
    addBtn: "Itinéraire",
    freeLabel: "GRATUIT",
    prompts: ["Gratuit à Lisbonne", "Enfants à Porto", "Visiter l'Algarve", "Châteaux Alentejo"],
  },
  es: {
    openBtn: "Crear Plan del Día",
    headerTitle: "Guía Portugal365",
    myItinerary: "Mi Itinerario",
    tabChat: "Hablar con el Guía",
    tabPlan: "Crear Plan del Día",
    welcome: "¡Hola! Pregúntame dónde ir o qué visitar (ej: «gratis en Sintra», «con niños en Oporto», «almorzar en Albufeira»).",
    placeholder: "Pregunta dónde ir, qué hacer...",
    searching: "Buscando lugares...",
    savedToast: "Actualizado en Mi Itinerario.",
    addBtn: "Itinerario",
    freeLabel: "GRATIS",
    prompts: ["Gratis en Lisboa", "Con niños en Oporto", "Visitar Algarve", "Castillos Alentejo"],
  },
  de: {
    openBtn: "Tagesplan erstellen",
    headerTitle: "Portugal365 Guide",
    myItinerary: "Meine Route",
    tabChat: "Guide fragen",
    tabPlan: "Tagesplan erstellen",
    welcome: "Hallo! Frag mich, wohin du gehen kannst (z. B. «kostenlos in Sintra», «mit Kindern in Porto», «Mittagessen in Albufeira»).",
    placeholder: "Frag wohin, was unternehmen...",
    searching: "Suche Orte...",
    savedToast: "In Meine Route gespeichert.",
    addBtn: "Route",
    freeLabel: "KOSTENLOS",
    prompts: ["Kostenlos Lissabon", "Mit Kindern Porto", "Algarve besuchen", "Burgen Alentejo"],
  },
};

const LOCAL_ALIASES: Record<string, string[]> = {
  carvoeiro: ["lagoa", "faro"],
  carvoerio: ["lagoa", "faro"],
  "armacao de pera": ["silves", "faro"],
  alvor: ["portimao", "faro"],
  vilamoura: ["loule", "faro"],
  quarteira: ["loule", "faro"],
  sagres: ["vila do bispo", "faro"],
  ericeira: ["mafra", "lisboa"],
  comporta: ["alcacer do sal", "setubal"],
  troia: ["grandola", "setubal"],
  geres: ["terras de bouro", "braga"],
  douro: ["peso da regua", "pinhao", "vila real"],
  monsaraz: ["reguengos de monsaraz", "evora"],
  algarve: ["faro", "albufeira", "lagos", "portimao", "loule", "tavira", "silves", "lagoa"],
  alentejo: ["evora", "beja", "portalegre", "elvas", "marvao", "monsaraz", "mora"],
  lisbon: ["lisboa"],
  lisbonne: ["lisboa"],
  lissabon: ["lisboa"],
  oporto: ["porto"],
};

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function hasWholeWord(haystack: string, needle: string) {
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(haystack);
}

function detectCookieLang(): LangCode {
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/googtrans=\/pt\/([a-z]{2})/i);
    if (match && ["en", "fr", "es", "de"].includes(match[1].toLowerCase())) {
      return match[1].toLowerCase() as LangCode;
    }
  }
  return "pt";
}

function getPlaceTitle(place: Place, lang: LangCode): string {
  if (typeof place.name === "string") return place.name;
  const map = place.name as unknown as Record<string, string | undefined>;
  return map[lang] || map["en"] || map["pt"] || "";
}

function getPlaceHref(place: Place): string {
  if (place.id.startsWith("gyg:") && place.website) return place.website;
  return `/local/${getLocalSlug(place)}`;
}
export function FloatingPlanner() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "plan">("chat");
  const [uiLang, setUiLang] = useState<LangCode>("pt");
  const [input, setInput] = useState("");
  const [allPlaces, setAllPlaces] = useState<Place[] | null>(null);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [lastGeoTokens, setLastGeoTokens] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const visitor = useVisitor();

  useEffect(() => {
    const syncLang = () => setUiLang(detectCookieLang());
    syncLang();
    const interval = window.setInterval(syncLang, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("open-portugal365-planner", handleOpen);
    return () => window.removeEventListener("open-portugal365-planner", handleOpen);
  }, []);

  const ensurePlaces = async (): Promise<Place[]> => {
    if (allPlaces) return allPlaces;
    setLoadingPlaces(true);
    try {
      const dbPlaces = await fetchInventoryPlaces().catch(() => []);
      const merged = mergeDuplicatePlaces([...PLACES, ...dbPlaces]);
      setAllPlaces(merged);
      return merged;
    } finally {
      setLoadingPlaces(false);
    }
  };

  const handleAsk = async (question: string) => {
    const clean = question.trim();
    if (!clean) return;

    const activeLang = detectCookieLang();
    setUiLang(activeLang);

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    const catalog = await ensurePlaces();
    const q = normalizeText(clean);
    const wantsFree = /\b(gratis|gratuito|gratuita|sem pagar|livre|free|gratuit|kostenlos)\b/.test(q);
    const wantsKids = /\b(crianca|criancas|familia|familias|filhos|miudos|kid|kids|child|children|younger|family|enfants|ninos|kinder)\b/.test(q);
    const wantsDog = /\b(cao|caes|animal|animais|dog|dogs|pet|pets|chien|perro|hund)\b/.test(q);
    const wantsFood = /\b(almoco|almocar|jantar|comer|restaurante|restaurantes|tasca|gastronomia|cafe|lunch|dinner|eat|food|restaurant|dejeuner|almorzar|mittagessen)\b/.test(q);

    const stopWords = new Set([
      "o", "a", "os", "as", "de", "da", "do", "das", "dos", "em", "no", "na", "nos", "nas",
      "para", "com", "que", "visitar", "fazer", "ver", "gratis", "gratuito", "criancas",
      "familia", "onde", "perto", "aim", "iam", "have", "has", "had", "what", "can", "today",
      "the", "and", "for", "free", "with", "younger", "kid", "kids", "dog", "dogs", "pet",
      "lunch", "dinner", "eat", "food", "almoco", "almocar", "comer", "alone", "where", "were",
      "visit", "visiter", "besuchen",
    ]);

    const rawTokens = q.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !stopWords.has(w));
    const expandedTokens = new Set<string>(rawTokens);
    for (const [alias, targets] of Object.entries(LOCAL_ALIASES)) {
      if (q.includes(alias)) {
        for (const t of targets) expandedTokens.add(t);
      }
    }

    const detectedGeo = catalog
      .filter((p) => {
        const muni = normalizeText(p.municipality ?? "");
        const dist = normalizeText(p.district ?? "");
        return Array.from(expandedTokens).some((t) => hasWholeWord(muni, t) || hasWholeWord(dist, t));
      })
      .flatMap((p) => [normalizeText(p.municipality ?? ""), normalizeText(p.district ?? "")])
      .filter(Boolean);

    const activeGeo = detectedGeo.length > 0 ? Array.from(new Set(detectedGeo)) : lastGeoTokens;
    if (detectedGeo.length > 0) {
      setLastGeoTokens(activeGeo);
    }

    const foodKeywords = ["gastronomia", "restaurante", "tasca", "petisco", "mercado", "padaria", "pastelaria", "adega", "vinho", "marisco"];

    const scored = catalog
      .map((p) => {
        const muni = normalizeText(p.municipality ?? "");
        const dist = normalizeText(p.district ?? "");
        const namePt = typeof p.name === "string" ? p.name : (p.name?.pt ?? "");
        const descPt = typeof p.description === "string" ? p.description : (p.description?.pt ?? "");
        const content = normalizeText(`${namePt} ${p.category ?? ""} ${descPt}`);
        let score = 0;

        for (const g of activeGeo) {
          if (hasWholeWord(muni, g)) score += 8;
          else if (hasWholeWord(dist, g)) score += 4;
        }
        for (const token of expandedTokens) {
          if (content.includes(token)) score += 3;
        }
        if (wantsFood) {
          const isFood = foodKeywords.some((fk) => content.includes(fk));
          if (isFood) score += 10;
          else if (activeGeo.length > 0) score -= 4;
        }
        if (wantsKids) {
          if (p.familyFriendly || /parque|jardim|praia|zoo|aquario|ludico|infantil/.test(content)) score += 6;
          else if (/museu/.test(content)) score -= 2;
        }
        if (wantsDog) {
          if (p.petFriendly || p.outdoor || /parque|jardim|trilho|passadico|praia|miradouro/.test(content)) score += 6;
          else if (/museu|igreja|basilica/.test(content)) score -= 4;
        }
        if (wantsFree && p.isFree) score += 2;
        if (activeGeo.length === 0 && expandedTokens.size === 0 && (wantsFree || wantsKids || wantsDog || wantsFood)) score += 1;
        return { place: p, score };
      })
      .filter((item) => item.score >= 3 && (!wantsFree || item.place.isFree))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((item) => item.place);

    const foundText: Record<LangCode, string> = {
      pt: `Encontrei ${scored.length} sugestões reais para ti. Clica para abrir ou guarda no roteiro:`,
      en: `I found ${scored.length} real suggestions for you. Click to open details or save to your itinerary:`,
      fr: `J'ai trouvé ${scored.length} suggestions réelles pour vous. Cliquez pour ouvrir ou ajouter à votre itinéraire :`,
      es: `Encontré ${scored.length} sugerencias reales para ti. Haz clic para abrir o guardar en tu itinerario:`,
      de: `Ich habe ${scored.length} echte Vorschläge für dich gefunden. Klicke zum Öffnen oder Speichern:`,
    };

    const emptyText: Record<LangCode, string> = {
      pt: "Não encontrei correspondência exata. Escreve um concelho ou distrito (ex: Aveiro, Albufeira, Évora, Sintra) ou usa «Criar Plano do Dia».",
      en: "No exact match found. Try typing a municipality or district (e.g. Aveiro, Albufeira, Évora, Sintra) or use «Create Daily Plan».",
      fr: "Aucune correspondance exacte. Essayez une ville ou région (ex : Aveiro, Albufeira, Sintra) ou utilisez « Créer un Plan ».",
      es: "No encontré coincidencia exacta. Escribe un municipio o distrito (ej: Aveiro, Albufeira, Sintra) o usa «Crear Plan del Día».",
      de: "Keine genaue Übereinstimmung. Gib einen Ort ein (z. B. Aveiro, Albufeira, Sintra) oder nutze «Tagesplan erstellen».",
    };

    const reply: ChatMessage = {
      id: `a-${Date.now()}`,
      role: "assistant",
      text: scored.length > 0 ? foundText[activeLang] : emptyText[activeLang],
      places: scored,
    };
    setMessages((prev) => [...prev, reply]);
  };
  const copy = UI_TEXT[uiLang];

  return (
    <div translate="no">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={copy.openBtn}
          className="fixed right-4 bottom-4 z-50 inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/95 sm:right-6 sm:bottom-6"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>{copy.openBtn}</span>
          {visitor.itinerary.length > 0 ? (
            <span className="ml-0.5 rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs font-bold">
              {visitor.itinerary.length}
            </span>
          ) : null}
        </button>
      ) : (
        <div
          role="dialog"
          aria-label={copy.headerTitle}
          className="fixed inset-x-3 bottom-3 z-50 flex max-h-[85vh] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[420px]"
        >
          <div className="flex items-center justify-between border-b border-border bg-sand px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-display text-sm font-bold text-foreground">{copy.headerTitle}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <a
                href="/roteiro"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-primary hover:border-primary/50"
              >
                <RouteIcon className="h-3 w-3" aria-hidden="true" />
                <span>{copy.myItinerary} ({visitor.itinerary.length})</span>
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-border/50 hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 border-b border-border bg-sand/40 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("chat")}
              className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg transition-colors ${
                tab === "chat" ? "bg-card text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.tabChat}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("plan")}
              className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg transition-colors ${
                tab === "plan" ? "bg-card text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.tabPlan}</span>
            </button>
          </div>

          {tab === "chat" ? (
            <div className="flex min-h-[340px] flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
                <div className="text-left">
                  <div className="inline-block max-w-[88%] rounded-2xl border border-border bg-sand/70 px-3.5 py-2 text-xs leading-relaxed text-foreground">
                    {copy.welcome}
                  </div>
                </div>
                {messages.map((m) => (
                  <div key={m.id} className={`space-y-2 ${m.role === "user" ? "text-right" : "text-left"}`}>
                    <div
                      className={`inline-block max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-sand/70 text-foreground"
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.places && m.places.length > 0 ? (
                      <div className="space-y-1.5 text-left">
                        {m.places.map((p) => {
                          const isGyg = p.id.startsWith("gyg:");
                          const title = getPlaceTitle(p, uiLang);
                          const priceText = p.isFree ? copy.freeLabel : getPriceBadge(p, "pt").text;
                          return (
                            <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5 text-xs">
                              <div className="min-w-0">
                                <a
                                  href={getPlaceHref(p)}
                                  target={isGyg ? "_blank" : undefined}
                                  rel={isGyg ? "noopener noreferrer sponsored" : undefined}
                                  className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
                                >
                                  {title}
                                </a>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {p.municipality} · {priceText}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  visitor.toggleItinerary(p);
                                  toast.success(copy.savedToast);
                                }}
                                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-semibold text-primary hover:border-primary"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                <span>{copy.addBtn}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ))}
                {loadingPlaces ? <p className="text-xs text-muted-foreground">{copy.searching}</p> : null}
              </div>

              <div className="flex gap-1.5 overflow-x-auto border-t border-border/60 bg-sand/30 px-3 py-2">
                {copy.prompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => void handleAsk(qp)}
                    className="shrink-0 cursor-pointer rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary"
                  >
                    {qp}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 border-t border-border bg-background p-2.5">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAsk(input);
                    }
                  }}
                  placeholder={copy.placeholder}
                  className="h-9 flex-1 rounded-full border border-input bg-card px-3.5 text-xs outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => void handleAsk(input)}
                  aria-label="Send"
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-y-auto p-3">
              <PlanGenerator defaultOpen={true} onNavigate={() => setOpen(false)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
