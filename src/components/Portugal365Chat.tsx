import { useState, useRef, useEffect } from "react";
import { Compass, X, Send, Sparkles, ExternalLink } from "lucide-react";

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

export function Portugal365Chat({ lang = "pt" }: { lang?: "pt" | "en" }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "bot",
      text:
        lang === "en"
          ? "Hi! I'm the Portugal365 Guide. Ask me what to visit for free, local itineraries, or tours!"
          : "Olá! Sou o Guia Portugal365. Pergunta-me o que visitar grátis, roteiros por distrito ou experiências locais!",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const getPosition = (): Promise<{ lat: number; lng: number } | null> => {
    if (coords) return Promise.resolve(coords);
    if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCoords(c);
          resolve(c);
        },
        () => resolve(null),
        { timeout: 5000 }
      );
    });
  };

  const sendMessage = async (customText?: string) => {
    const q = (customText ?? input).trim();
    if (!q || loading) return;

    const recentHistory = messages.slice(-4).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!customText) setInput("");
    setLoading(true);

    try {
      let currentCoords = coords;
      if (q.toLowerCase().includes("perto") || q.toLowerCase().includes("near")) {
        currentCoords = await getPosition();
      }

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
          lang,
          history: recentHistory,
          lat: currentCoords?.lat ?? null,
          lng: currentCoords?.lng ?? null,
        }),
      });

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text:
            data.reply ||
            (lang === "en"
              ? "Explore over 1,780 free places and tours on Portugal365!"
              : "Explora mais de 1.780 locais gratuitos e experiências no Portugal365!"),
          cards: Array.isArray(data.cards) ? data.cards : [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text:
            lang === "en"
              ? "Connection error. Please try again in a moment."
              : "Erro de ligação. Tenta novamente dentro de instantes.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };
  const quickChips =
    lang === "en"
      ? ["📍 Near me now", "Free", "Tours & experiences", "Register business (0% fee)"]
      : ["📍 Perto de mim agora", "Grátis", "Experiências e tours", "Registar empresa (0% comissão)"];

  return (
    <>
      {open && (
        <div className="fixed bottom-36 right-4 z-50 flex w-[350px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:bottom-20">
          <div className="flex items-center justify-between bg-[#14532d] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-emerald-950">
                <Compass className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">
                  {lang === "en" ? "Portugal365 Guide" : "Guia Portugal365"}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  1.781 locais + experiências
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-emerald-100 hover:bg-emerald-800"
              aria-label="Fechar guia"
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
                      const href = c.type === "gyg" && c.url ? c.url : `/?q=${encodeURIComponent(c.title)}`;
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
                {lang === "en" ? "Searching Portugal365..." : "A pesquisar no Portugal365..."}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-stone-100 bg-stone-50 px-3 py-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className="shrink-0 rounded-full border border-stone-300 bg-white px-2.5 py-1 text-[11px] text-stone-700 hover:border-emerald-700 hover:text-emerald-800"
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
              placeholder={lang === "en" ? "Ask a question..." : "Escreve a tua pergunta..."}
              className="flex-1 rounded-full border border-stone-300 px-3 py-1.5 text-xs outline-none focus:border-emerald-700"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#15803d] text-white disabled:opacity-40"
              aria-label="Enviar"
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
        <span>{lang === "en" ? "Portugal365 Guide" : "Guia Portugal365"}</span>
      </button>
    </>
  );
}
