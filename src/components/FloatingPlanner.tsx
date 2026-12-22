import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MessageSquareText, Plus, Route as RouteIcon, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { PlanGenerator } from "@/components/PlanGenerator";
import type { Place } from "@/data/place-types";
import { PLACES } from "@/data/places";
import { getHomeInventory } from "@/lib/inventory.functions";
import { getLocalSlug, getPriceBadge, mergeDuplicatePlaces } from "@/lib/place-meta";
import { useVisitor } from "@/lib/visitor";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  places?: Place[];
};

const QUICK_PROMPTS = [
  "Grátis perto de Lisboa",
  "Passeios com crianças no Porto",
  "O que visitar no Algarve",
  "Cultura e castelos no Alentejo",
];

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

function getActiveLang(question?: string): "pt" | "en" | "fr" | "es" | "de" {
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/googtrans=\/pt\/([a-z]{2})/i);
    if (match && ["en", "fr", "es", "de"].includes(match[1].toLowerCase())) {
      return match[1].toLowerCase() as "en" | "fr" | "es" | "de";
    }
  }
  if (question) {
    const q = normalizeText(question);
    if (/\b(what|where|with|and|lunch|dog|kids|free|today|aim|iam)\b/.test(q)) return "en";
    if (/\b(quoi|avec|chien|enfants|gratuit|dejeuner)\b/.test(q)) return "fr";
    if (/\b(que|donde|con|perro|ninos|gratis|almorzar)\b/.test(q)) return "es";
    if (/\b(was|wo|mit|hund|kinder|kostenlos|mittagessen)\b/.test(q)) return "de";
  }
  return "pt";
}

function getPlaceHref(place: Place): string {
  if (place.id.startsWith("gyg:") && place.website) return place.website;
  return `/local/${getLocalSlug(place)}`;
}
export function FloatingPlanner() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "plan">("chat");
  const [input, setInput] = useState("");
  const [allPlaces, setAllPlaces] = useState<Place[] | null>(null);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [lastGeoTokens, setLastGeoTokens] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Olá! Sou o Guia Portugal365. Pergunta-me o que queres visitar (ex: «grátis em Sintra», «parques com crianças no Porto», «miradouros») ou muda para «Criar Plano do Dia».",
    },
  ]);

  const visitor = useVisitor();
  const loadInventory = useServerFn(getHomeInventory);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("open-portugal365-planner", handleOpen);
    return () => window.removeEventListener("open-portugal365-planner", handleOpen);
  }, []);

  const ensurePlaces = async (): Promise<Place[]> => {
    if (allPlaces) return allPlaces;
    setLoadingPlaces(true);
    try {
      const inventory = await loadInventory().catch(() => null);
      const merged = mergeDuplicatePlaces([
        ...(inventory?.empresas ?? []),
        ...PLACES,
        ...(inventory?.recursos ?? []),
        ...(inventory?.comercio ?? []),
      ]);
      setAllPlaces(merged);
      return merged;
    } finally {
      setLoadingPlaces(false);
    }
  };

  const handleAsk = async (question: string) => {
    const clean = question.trim();
    if (!clean) return;

    const replyLang = getActiveLang(clean);
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    const catalog = await ensurePlaces();
    const q = normalizeText(clean);
    const wantsFree = /\b(gratis|gratuito|gratuita|sem pagar|livre|free|gratuit|kostenlos)\b/.test(q);
    const wantsKids = /\b(crianca|criancas|familia|familias|filhos|miudos|kid|kids|child|children|younger|family|enfants|ninos|kinder)\b/.test(q);
    const wantsDog = /\b(cao|caes|animal|animais|dog|dogs|pet|pets|chien|perro|hund)\b/.test(q);
    const wantsFood = /\b(almoco|almocar|jantar|comer|restaurante|restaurantes|tasca|gastronomia|cafe|lunch|dinner|eat|food|restaurant|where|were)\b/.test(q);

    const stopWords = new Set([
      "o", "a", "os", "as", "de", "da", "do", "das", "dos", "em", "no", "na", "nos", "nas",
      "para", "com", "que", "visitar", "fazer", "ver", "gratis", "gratuito", "criancas",
      "familia", "onde", "perto", "aim", "iam", "have", "has", "had", "what", "can", "today",
      "the", "and", "for", "free", "with", "younger", "kid", "kids", "dog", "dogs", "pet",
      "lunch", "dinner", "eat", "food", "almoco", "almocar", "comer", "alone", "where", "were",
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

    const foundText: Record<typeof replyLang, string> = {
      pt: `Encontrei ${scored.length} sugestões reais para ti. Clica no nome para abrir ou guarda no roteiro:`,
      en: `I found ${scored.length} real suggestions for you. Click a name to open details or save to your itinerary:`,
      fr: `J'ai trouvé ${scored.length} suggestions réelles pour vous. Cliquez pour ouvrir ou ajouter à votre itinéraire :`,
      es: `Encontré ${scored.length} sugerencias reales para ti. Haz clic para abrir o guardar en tu itinerario:`,
      de: `Ich habe ${scored.length} echte Vorschläge für dich gefunden. Klicke zum Öffnen oder Speichern:`,
    };

    const emptyText: Record<typeof replyLang, string> = {
      pt: "Não encontrei correspondência exata. Escreve um concelho ou distrito (ex: Aveiro, Albufeira, Évora, Sintra) ou usa «Criar Plano do Dia».",
      en: "No exact match found. Try typing a municipality or district (e.g. Aveiro, Albufeira, Évora, Sintra) or use «Create a Daily Plan».",
      fr: "Aucune correspondance exacte. Essayez une ville ou région (ex : Aveiro, Albufeira, Sintra) ou utilisez « Créer un Plan ».",
      es: "No encontré coincidencia exacta. Escribe un municipio o distrito (ej: Aveiro, Albufeira, Sintra) o usa «Crear Plan del Día».",
      de: "Keine genaue Übereinstimmung. Gib einen Ort ein (z. B. Aveiro, Albufeira, Sintra) oder nutze «Tagesplan erstellen».",
    };

    const reply: ChatMessage = {
      id: `a-${Date.now()}`,
      role: "assistant",
      text: scored.length > 0 ? foundText[replyLang] : emptyText[replyLang],
      places: scored,
    };
    setMessages((prev) => [...prev, reply]);
  };
  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir Guia e Planeador Portugal365"
          className="fixed right-4 bottom-4 z-50 inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/95 sm:right-6 sm:bottom-6"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Criar Plano do Dia</span>
          {visitor.itinerary.length > 0 ? (
            <span className="ml-0.5 rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs font-bold">
              {visitor.itinerary.length}
            </span>
          ) : null}
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="Guia e Planeador Portugal365"
          className="fixed inset-x-3 bottom-3 z-50 flex max-h-[85vh] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[420px]"
        >
          <div className="flex items-center justify-between border-b border-border bg-sand px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-display text-sm font-bold text-foreground">Guia Portugal365</span>
            </div>
            <div className="flex items-center gap-1.5">
              <a
                href="/roteiro"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-primary hover:border-primary/50"
              >
                <RouteIcon className="h-3 w-3" aria-hidden="true" />
                <span>O Meu Roteiro ({visitor.itinerary.length})</span>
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
              <span>Conversar com o Guia</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("plan")}
              className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg transition-colors ${
                tab === "plan" ? "bg-card text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Criar Plano do Dia</span>
            </button>
          </div>

          {tab === "chat" ? (
            <div className="flex min-h-[340px] flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
                {messages.map((m) => (
                  <div key={m.id} className={`space-y-2 ${m.role === "user" ? "text-right" : "text-left"}`}>
                    <div
                      className={`inline-block max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-sand/70 text-foreground"
                      }`}
                    >
                      <span>{m.text}</span>
                    </div>
                    {m.places && m.places.length > 0 ? (
                      <div className="space-y-1.5 text-left">
                        {m.places.map((p) => {
                          const isGyg = p.id.startsWith("gyg:");
                          const title = typeof p.name === "string" ? p.name : (p.name?.pt ?? "");
                          return (
                            <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5 text-xs">
                              <div className="min-w-0">
                                <a
                                  href={getPlaceHref(p)}
                                  target={isGyg ? "_blank" : undefined}
                                  rel={isGyg ? "noopener noreferrer sponsored" : undefined}
                                  className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
                                >
                                  <span>{title}</span>
                                </a>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  <span>{p.municipality} · {getPriceBadge(p, "pt").text}</span>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  visitor.toggleItinerary(p);
                                  toast.success("Atualizado n'O Meu Roteiro.");
                                }}
                                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-semibold text-primary hover:border-primary"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                <span>Roteiro</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ))}
                {loadingPlaces ? <p className="text-xs text-muted-foreground"><span>A pesquisar locais...</span></p> : null}
              </div>

              <div className="flex gap-1.5 overflow-x-auto border-t border-border/60 bg-sand/30 px-3 py-2">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => void handleAsk(qp)}
                    className="shrink-0 cursor-pointer rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary"
                  >
                    <span>{qp}</span>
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
                  placeholder="Pergunta onde ir, o que fazer..."
                  className="h-9 flex-1 rounded-full border border-input bg-card px-3.5 text-xs outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => void handleAsk(input)}
                  aria-label="Enviar pergunta"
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
    </>
  );
}
