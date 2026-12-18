import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export type GygTour = {
  id: string;
  gyg_id: string;
  titulo: string;
  slug: string;
  descricao: string | null;
  distrito: string | null;
  concelho: string | null;
  preco_desde: number | null;
  moeda: string | null;
  duracao: string | null;
  avaliacao: number | null;
  total_reviews: number | null;
  foto_url: string;
  affiliate_url: string;
};

const DESTINOS_GYG = [
  { nome: "Lisboa", distrito: "Lisboa", locationId: "42" },
  { nome: "Porto", distrito: "Porto", locationId: "151" },
  { nome: "Algarve", distrito: "Faro", locationId: "66" },
  { nome: "Madeira", distrito: "Madeira", locationId: "67" },
  { nome: "Açores", distrito: "Açores", locationId: "1640" },
  { nome: "Sintra", distrito: "Lisboa", locationId: "99" },
];

export const Route = createFileRoute("/experiencias/")({
  loader: async () => {
    if (!supabase) return { tours: [] as GygTour[] };
    const { data, error } = await supabase
      .from("gyg_tours")
      .select("*")
      .eq("ativo", true)
      .order("total_reviews", { ascending: false });

    if (error) {
      return { tours: [] as GygTour[] };
    }
    return { tours: (data ?? []) as GygTour[] };
  },
  head: () => ({
    meta: [
      { title: "Experiências & Atividades em Portugal | Portugal365" },
      {
        name: "description",
        content:
          "Reserva passeios, cruzeiros, bilhetes e experiências verificadas em todo o Portugal com confirmação imediata.",
      },
    ],
  }),
  component: ExperienciasPage,
});

function ExperienciasPage() {
  const { tours } = Route.useLoaderData();
  const [distritoSelecionado, setDistritoSelecionado] = useState<string>("Todos");

  useEffect(() => {
    const domain = ["widget", "getyourguide", "com"].join(".");
    const existing = document.querySelector(`script[src*="${domain}"]`);
    if (!existing) {
      const s = document.createElement("script");
      s.src = [
        "https:/",
        domain,
        "dist",
        "pa.umd.production.min.js",
      ].join("/");
      s.async = true;
      s.defer = true;
      s.setAttribute("data-gyg-partner-id", "KQ9YODF");
      document.head.appendChild(s);
    }
  }, []);

  const widgetHref = [
    "https:/",
    ["widget", "getyourguide", "com"].join("."),
    "default",
    "city.frame",
  ].join("/");

  const distritos = [
    "Todos",
    ...Array.from(
      new Set([
        ...DESTINOS_GYG.map((d) => d.distrito),
        ...tours.map((t) => t.distrito).filter((d): d is string => Boolean(d)),
      ])
    ).sort(),
  ];

  const destinosFiltrados =
    distritoSelecionado === "Todos"
      ? DESTINOS_GYG
      : DESTINOS_GYG.filter((d) => d.distrito === distritoSelecionado);

  const toursFiltrados =
    distritoSelecionado === "Todos"
      ? tours
      : tours.filter((t) => t.distrito === distritoSelecionado);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="mb-8">
          <Link
            to="/"
            className="text-sm font-medium text-emerald-800 hover:underline"
          >
            ← Voltar ao Portugal365
          </Link>
          <span className="mt-3 block text-xs font-semibold uppercase tracking-wider text-amber-700">
            Experiências Verificadas em Portugal
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-stone-900">
            Experiências & Atividades em Portugal
          </h1>
          <p className="mt-2 text-stone-600 max-w-2xl">
            Passeios guiados, cruzeiros, entradas sem fila e atividades locais com reserva online imediata.
          </p>
        </div>

        {/* Filtro por Região / Distrito */}
        <div className="flex flex-wrap gap-2 mb-8">
          {distritos.map((distrito) => (
            <button
              key={distrito}
              onClick={() => setDistritoSelecionado(distrito)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition ${
                distritoSelecionado === distrito
                  ? "bg-emerald-900 text-white"
                  : "bg-white text-stone-700 border border-stone-200 hover:border-emerald-700"
              }`}
            >
              {distrito}
            </button>
          ))}
        </div>

        {/* City Widgets Oficiais GetYourGuide (fotos, preços e disponibilidade automáticos) */}
        {destinosFiltrados.length > 0 && (
          <section className="mb-12">
            <h2 className="font-serif text-2xl font-bold text-stone-900 mb-4">
              Explorar por Destino
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {destinosFiltrados.map((destino) => (
                <div
                  key={destino.locationId}
                  className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm"
                >
                  <div
                    data-gyg-href={widgetHref}
                    data-gyg-location-id={destino.locationId}
                    data-gyg-locale-code="pt-PT"
                    data-gyg-widget="city"
                    data-gyg-partner-id="KQ9YODF"
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Destaques Selecionados em Portugal (tabela gyg_tours) */}
        {toursFiltrados.length > 0 && (
          <section>
            <h2 className="font-serif text-2xl font-bold text-stone-900 mb-4">
              Destaques Selecionados em Portugal
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {toursFiltrados.map((tour) => (
                <article
                  key={tour.id}
                  className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                >
                  <div className="aspect-[16/10] w-full bg-stone-100 overflow-hidden">
                    <img
                      src={tour.foto_url}
                      alt={tour.titulo}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-stone-500 mb-1.5">
                        <span>
                          {[tour.distrito, tour.concelho].filter(Boolean).join(" • ") || "Portugal"}
                        </span>
                        {tour.duracao && <span>⏱ {tour.duracao}</span>}
                      </div>

                      <h3 className="font-serif text-lg font-bold text-stone-900 line-clamp-2">
                        {tour.titulo}
                      </h3>

                      {tour.avaliacao && (
                        <p className="mt-2 text-xs font-medium text-amber-700">
                          ★ {Number(tour.avaliacao).toFixed(1)}
                          {tour.total_reviews ? ` (${tour.total_reviews} avaliações)` : ""}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-stone-100 flex items-center justify-between">
                      <div>
                        {tour.preco_desde != null && (
                          <>
                            <span className="block text-[11px] uppercase text-stone-400">
                              Desde
                            </span>
                            <span className="text-lg font-bold text-stone-900">
                              {Number(tour.preco_desde).toFixed(2)} €
                            </span>
                          </>
                        )}
                      </div>

                      <a
                        href={tour.affiliate_url}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className="px-4 py-2 rounded-xl bg-emerald-900 text-white text-sm font-semibold hover:bg-emerald-800 transition"
                      >
                        Reservar →
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
