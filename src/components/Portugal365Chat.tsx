import { useState, useRef, useEffect } from "react";
import { Compass, X, Send, Sparkles, ExternalLink } from "lucide-react";

type SupportedLang = "pt" | "en" | "fr" | "es" | "de";

interface ChatCard {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  image?: string;
  url?: string;
  type: "place" | "gyg";
}

interface ChatMessage {
  role: "bot" | "user";
  text: string;
  cards?: ChatCard[];
}

const UI_COPY: Record<
  SupportedLang,
  {
    title: string;
    subtitle: string;
    greeting: string;
    placeholder: string;
    searching: string;
    fallback: string;
    error: string;
    chips: string[];
  }
> = {
  pt: {
    title: "Guia Portugal365",
    subtitle: "1.781 locais + experiências",
    greeting: "Olá! Sou o Guia Portugal365. Diz-me que zona de Portugal queres explorar, pede ideias grátis ou pergunta sobre parcerias sem comissões!",
    placeholder: "Escreve a tua pergunta...",
    searching: "A pensar...",
    fallback: "Explora mais de 1.780 locais gratuitos e experiências no Portugal365!",
    error: "Erro de ligação. Tenta novamente dentro de instantes.",
    chips: ["Locais grátis", "Experiências e tours", "Parceiros (0% comissão)"],
  },
  en: {
    title: "Portugal365 Guide",
    subtitle: "1,781 places + experiences",
    greeting: "Hi! I'm the Portugal365 Guide. Tell me which region of Portugal you'd like to explore, ask for free spots, or inquire about 0% fee partnerships!",
    placeholder: "Ask a question...",
    searching: "Thinking...",
    fallback: "Explore over 1,780 free places and tours on Portugal365!",
    error: "Connection error. Please try again in a moment.",
    chips: ["Free spots", "Tours & experiences", "Partners (0% fee)"],
  },
  fr: {
    title: "Guide Portugal365",
    subtitle: "1 781 lieux + expériences",
    greeting: "Bonjour ! Je suis le Guide Portugal365. Dites-moi quelle région du Portugal vous souhaitez visiter ou demandez des idées gratuites !",
    placeholder: "Posez votre question...",
    searching: "Recherche...",
    fallback: "Découvrez plus de 1 780 lieux gratuits et expériences sur Portugal365 !",
    error: "Erreur de connexion. Veuillez réessayer.",
    chips: ["Lieux gratuits", "Visites & expériences", "Partenaires (0% commission)"],
  },
  es: {
    title: "Guía Portugal365",
    subtitle: "1.781 lugares + experiencias",
    greeting: "¡Hola! Soy el Guía Portugal365. Dime qué zona de Portugal quieres visitar, pide ideas gratis o consulta nuestros planes sin comisiones.",
    placeholder: "Escribe tu pregunta...",
    searching: "Pensando...",
    fallback: "¡Explora más de 1.780 lugares gratuitos y experiencias en Portugal365!",
    error: "Error de conexión. Inténtalo de nuevo en un momento.",
    chips: ["Lugares gratis", "Tours y experiencias", "Socios (0% comisión)"],
  },
  de: {
    title: "Portugal365 Guide",
    subtitle: "1.781 Orte + Erlebnisse",
    greeting: "Hallo! Ich bin der Portugal365 Guide. Sag mir, welche Region Portugals du entdecken möchtest oder frag nach kostenlosen Tipps!",
    placeholder: "Stelle deine Frage...",
    searching: "Überlege...",
    fallback: "Entdecke über 1.780 kostenlose Orte und Touren auf Portugal365!",
    error: "Verbindungsfehler. Bitte versuche es gleich noch einmal.",
    chips: ["Kostenlose Orte", "Touren & Erlebnisse", "Partner (0% Provision)"],
  },
};

export function Portugal365Chat({ lang = "pt" }: { lang?: SupportedLang }) {
  const safeLang: SupportedLang = UI_COPY[lang] ? lang : "pt";
  const t = UI_COPY[safeLang];

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "bot", text: t.greeting },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].role === "bot" ? [{ role: "bot", text: t.greeting }] : prev
    );
  }, [t.greeting]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);
  const sendMessage = async (customText?: string) => {
    const q = (customText ?? input).trim();
    if (!q || loading) return;

    const recentHistory = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!customText) setInput("");
    setLoading(true);

    try {
      const base =
        import.meta.env.VITE_SUPABASE_URL ||
        String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47) +
          ["iqzrbkqbueheumabtbuk", "supabase", "co"].join(".");
      const anon = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

      const res = await fetch(`${base}/functions/v1/guia-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(anon ? { apikey: anon, Authorization: `Bearer ${anon}` } : {}),
        },
        body: JSON.stringify({
          message: q,
          lang: safeLang,
          history: recentHistory,
        }),
      });

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text: data.reply || t.fallback,
          cards: Array.isArray(data.cards) ? data.cards : [],
        },
      ]);
    } catch {
      setMessages((prev) => [...prev, { role: "bot", text: t.error }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {open && (
        <div className="fixed bottom-36 right-4 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:bottom-20">
          <div className="flex items-center justify-between bg-[#14532d] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-emerald-950">
                <Compass className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">{t.title}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {t.subtitle}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-emerald-100 hover:bg-emerald-800"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex h-72 flex-col gap-2.5 overflow-y-auto bg-stone-50 p-3 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[88%] rounded-2xl px-3 py-2 leading-relaxed ${
                  m.role === "user"
                    ? "self-end rounded-br-sm bg-[#15803d] text-white"
                    : "self-start rounded-bl-sm border border-stone-200 bg-white text-stone-800 shadow-sm"
                }`}
              >
                <p className="whitespace-pre-line">{m.text}</p>
                {m.cards && m.cards.length > 0 && (
                  <div className="mt-2 flex flex-col gap-1.5">
                    {m.cards.map((c) => {
                      const href =
                        c.url && c.url.startsWith("/")
                          ? c.url
                          : c.type === "gyg" && c.url
                          ? c.url
                          : `/?q=${encodeURIComponent(c.title)}`;
                      return (
                        <a
                          key={c.id}
                          href={href}
                          target={c.type === "gyg" ? "_blank" : "_self"}
                          rel={c.type === "gyg" ? "noopener noreferrer" : undefined}
                          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2 text-left transition hover:bg-emerald-100/80"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold text-emerald-950">{c.title}</div>
                            <div className="truncate text-[10px] text-emerald-800">{c.subtitle}</div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#15803d] px-2 py-1 text-[10px] font-semibold text-white">
                            {c.badge}
                            {c.type === "gyg" && <ExternalLink className="h-2.5 w-2.5" />}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="self-start rounded-2xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-500">
                {t.searching}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-stone-100 bg-stone-50 px-3 py-2">
            {t.chips.map((chip, i) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  i === 2
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                    : "border-stone-300 bg-white text-stone-700 hover:border-emerald-700 hover:text-emerald-800"
                }`}
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-1.5 border-t border-stone-200 bg-white p-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.placeholder}
              className="flex-1 rounded-full border border-stone-300 px-3 py-1.5 text-xs outline-none focus:border-emerald-700"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#15803d] text-white disabled:opacity-40"
              aria-label="Send"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-full border-2 border-white bg-[#14532d] px-4 py-3 text-xs font-semibold text-white shadow-xl transition hover:bg-[#166534] sm:bottom-6"
      >
        <Sparkles className="h-4 w-4 text-emerald-300" />
        <span>{t.title}</span>
      </button>
    </>
  );
}
