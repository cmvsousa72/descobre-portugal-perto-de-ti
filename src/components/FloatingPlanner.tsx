import { useEffect, useState } from "react";
import { Loader2, MessageSquareText, Route as RouteIcon, Send, Sparkles, X } from "lucide-react";
import { PlanGenerator } from "@/components/PlanGenerator";
import { supabase } from "@/lib/supabase";
import { useVisitor } from "@/lib/visitor";

type LangCode = "pt" | "en" | "fr" | "es" | "de";

type LocalCard = {
  id: string;
  slug?: string;
  nome: string;
  nome_en?: string;
  nome_fr?: string;
  nome_es?: string;
  nome_de?: string;
  categoria?: string;
  distrito?: string;
  concelho?: string;
  preco_entrada?: string;
};

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  cards?: LocalCard[];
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
    thinking: string;
    freeLabel: string;
    viewPlace: string;
    prompts: string[];
  }
> = {
  pt: {
    openBtn: "Criar Plano do Dia",
    headerTitle: "Guia Portugal365",
    myItinerary: "O Meu Roteiro",
    tabChat: "Conversar com o Guia",
    tabPlan: "Criar Plano do Dia",
    welcome: "Olá! Sou o Guia IA do Portugal365. Diz-me onde estás ou o que procuras (ex: «estou em Albufeira com crianças e cão, o que fazer?»).",
    placeholder: "Escreve a tua pergunta...",
    thinking: "A pensar...",
    freeLabel: "Grátis",
    viewPlace: "Ver detalhes",
    prompts: ["Grátis em Lisboa", "Com crianças no Porto", "Visitar no Algarve", "Aldeias Históricas"],
  },
  en: {
    openBtn: "Create Daily Plan",
    headerTitle: "Portugal365 Guide",
    myItinerary: "My Itinerary",
    tabChat: "Ask the Guide",
    tabPlan: "Create Daily Plan",
    welcome: "Hi! I'm the Portugal365 AI Guide. Tell me where you are or what you're looking for (e.g. «I'm in Albufeira with kids and a dog, what can we do?»).",
    placeholder: "Type your question...",
    thinking: "Thinking...",
    freeLabel: "Free",
    viewPlace: "View details",
    prompts: ["Free in Lisbon", "With kids in Porto", "Visit Algarve", "Historic Villages"],
  },
  fr: {
    openBtn: "Créer un Plan",
    headerTitle: "Guide Portugal365",
    myItinerary: "Mon Itinéraire",
    tabChat: "Parler au Guide",
    tabPlan: "Créer un Plan",
    welcome: "Bonjour ! Je suis le Guide IA Portugal365. Dites-moi où vous êtes ou ce que vous cherchez (ex : « je suis à Albufeira avec des enfants et un chien »).",
    placeholder: "Écrivez votre question...",
    thinking: "Réflexion...",
    freeLabel: "Gratuit",
    viewPlace: "Voir détails",
    prompts: ["Gratuit à Lisbonne", "Enfants à Porto", "Visiter l'Algarve", "Villages Historiques"],
  },
  es: {
    openBtn: "Crear Plan del Día",
    headerTitle: "Guía Portugal365",
    myItinerary: "Mi Itinerario",
    tabChat: "Hablar con el Guía",
    tabPlan: "Crear Plan del Día",
    welcome: "¡Hola! Soy el Guía IA de Portugal365. Dime dónde estás o qué buscas (ej: «estoy en Albufeira con niños y perro, ¿qué hacer?»).",
    placeholder: "Escribe tu pregunta...",
    thinking: "Pensando...",
    freeLabel: "Gratis",
    viewPlace: "Ver detalles",
    prompts: ["Gratis en Lisboa", "Con niños en Oporto", "Visitar Algarve", "Pueblos Históricos"],
  },
  de: {
    openBtn: "Tagesplan erstellen",
    headerTitle: "Portugal365 Guide",
    myItinerary: "Meine Route",
    tabChat: "Guide fragen",
    tabPlan: "Tagesplan erstellen",
    welcome: "Hallo! Ich bin der Portugal365 KI-Guide. Sag mir, wo du bist oder was du suchst (z. B. «Ich bin in Albufeira mit Kindern und Hund»).",
    placeholder: "Schreibe deine Frage...",
    thinking: "Denke nach...",
    freeLabel: "Kostenlos",
    viewPlace: "Details ansehen",
    prompts: ["Kostenlos Lissabon", "Mit Kindern Porto", "Algarve besuchen", "Historische Dörfer"],
  },
};

function detectCookieLang(): LangCode {
  if (typeof document !== "undefined") {
    const htmlLang = (document.documentElement.lang || "").slice(0, 2).toLowerCase();
    if (["pt", "en", "fr", "es", "de"].includes(htmlLang)) {
      return htmlLang as LangCode;
    }
  }
  return "pt";
}

function getCardTitle(card: LocalCard, lang: LangCode): string {
  if (lang === "en" && card.nome_en) return card.nome_en;
  if (lang === "fr" && card.nome_fr) return card.nome_fr;
  if (lang === "es" && card.nome_es) return card.nome_es;
  if (lang === "de" && card.nome_de) return card.nome_de;
  return card.nome;
}
export function FloatingPlanner() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "plan">("chat");
  const [uiLang, setUiLang] = useState<LangCode>("pt");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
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

  const handleAsk = async (question: string) => {
    const clean = question.trim();
    if (!clean || loading) return;

    const activeLang = detectCookieLang();
    setUiLang(activeLang);

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const apiMessages = nextHistory.slice(-8).map((m) => ({
        role: m.role,
        content: m.text,
      }));

      let rawReply = "";
      let returnedLocais: LocalCard[] = [];

      if (supabase) {
        const { data, error } = await supabase.functions.invoke("guia-ia", {
          body: { messages: apiMessages, lang: activeLang },
        });
        if (!error && data?.reply) {
          rawReply = String(data.reply);
          returnedLocais = Array.isArray(data.locais) ? data.locais : [];
        }
      }

      if (!rawReply) {
        rawReply =
          activeLang === "pt"
            ? "Não consegui ligar ao guia neste momento. Experimenta novamente ou usa o separador «Criar Plano do Dia»."
            : "Could not reach the guide right now. Please try again or use «Create Daily Plan».";
      }

      const matchedIds = Array.from(rawReply.matchAll(/\[\[ID:([^\]]+)\]\]/g)).map((m) => m[1].trim());
      const cleanReply = rawReply.replace(/\[\[ID:[^\]]+\]\]/g, "").replace(/\s{2,}/g, " ").trim();

      const cards = matchedIds
        .map((id) => returnedLocais.find((l) => String(l.id) === id))
        .filter((item): item is LocalCard => Boolean(item))
        .slice(0, 4);

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: cleanReply,
        cards,
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setLoading(false);
    }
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
          <div className="flex shrink-0 items-center justify-between border-b border-border bg-sand px-3.5 py-2.5">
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

          <div className="grid shrink-0 grid-cols-2 border-b border-border bg-sand/40 p-1 text-xs font-semibold">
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
                      className={`inline-block max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-sand/70 text-foreground"
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.cards && m.cards.length > 0 ? (
                      <div className="space-y-1.5 text-left">
                        {m.cards.map((card) => (
                          <a
                            key={card.id}
                            href={`/locais/${encodeURIComponent(card.id)}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5 text-xs transition-colors hover:border-primary"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">{getCardTitle(card, uiLang)}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {card.concelho} · {card.preco_entrada || copy.freeLabel}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-primary">
                              {copy.viewPlace}
                            </span>
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
                {loading ? (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{copy.thinking}</span>
                  </div>
                ) : null}
              </div>

              <div className="flex shrink-0 gap-1.5 overflow-x-auto border-t border-border/60 bg-sand/30 px-3 py-2">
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

              <div className="flex shrink-0 items-center gap-2 border-t border-border bg-background p-2.5">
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
                  disabled={loading}
                  onClick={() => void handleAsk(input)}
                  aria-label="Send"
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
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
