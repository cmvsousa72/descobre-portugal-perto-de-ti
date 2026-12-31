import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { normalizeBusinessText } from "@/lib/business-categories";
import { supabase } from "../lib/supabase";

export type GygTour = {
  id: string;
  gyg_id: string;
  titulo: string;
  slug: string;
  descricao: string | null;
  distrito: string | null;
  concelho: string | null;
  freguesia?: string|null;
  preco_desde: number | null;
  moeda: string | null;
  duracao: string | null;
  avaliacao: number | null;
  total_reviews: number | null;
  foto_url: string;
  affiliate_url: string;
};

export const Route = createFileRoute("/experiencias/")({
  loader: async (): Promise<{ tours: GygTour[] }> => {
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
  const [municipio,setMunicipio]=useState("");
  const [freguesia,setFreguesia]=useState("");
  const [query,setQuery]=useState("");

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

  const distritos: string[] = [
    "Todos",
    ...Array.from(
      new Set<string>(tours.map((t: GygTour) => t.distrito).filter((d): d is string => Boolean(d)))
    ).sort(),
  ];

  const scoped=tours.filter(tour=>distritoSelecionado==="Todos"||tour.distrito===distritoSelecionado);
  const municipios=[...new Set(scoped.flatMap(tour=>tour.concelho?[tour.concelho]:[]))].sort((a,b)=>a.localeCompare(b,"pt"));
  const parishes=[...new Set(scoped.filter(tour=>!municipio||tour.concelho===municipio).flatMap(tour=>tour.freguesia?[tour.freguesia]:[]))].sort((a,b)=>a.localeCompare(b,"pt"));
  const toursFiltrados=scoped.filter(tour=>(!municipio||tour.concelho===municipio)&&(!freguesia||tour.freguesia===freguesia)&&(!query.trim()||normalizeBusinessText([tour.titulo,tour.descricao,tour.distrito,tour.concelho,tour.freguesia].join(" ")).includes(normalizeBusinessText(query))));

  return (
    <div className="min-h-screen bg-background text-foreground">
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
            Passeios guiados, cruzeiros, entradas sem fila e atividades locais com reserva online através dos operadores externos. O Portugal365 pode receber uma comissão de afiliado; aplicam-se as condições da plataforma de reserva.
          </p>
        </div>

        {/* Filtro por Região / Distrito */}
        {distritos.length > 1 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {distritos.map((distrito) => (
              <button
                key={distrito}
                onClick={() => {setDistritoSelecionado(distrito);setMunicipio("");setFreguesia("");}}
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
        )}

        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium">Concelho<select className="mt-1 h-10 w-full rounded-md border bg-background px-2" value={municipio} onChange={event=>{setMunicipio(event.target.value);setFreguesia("");}}><option value="">Todos os concelhos</option>{municipios.map(item=><option key={item}>{item}</option>)}</select></label>
          <label className="text-sm font-medium">Freguesia<select className="mt-1 h-10 w-full rounded-md border bg-background px-2" disabled={!parishes.length} value={freguesia} onChange={event=>setFreguesia(event.target.value)}><option value="">{parishes.length?"Todas as freguesias":"Sem freguesia indicada pelo operador"}</option>{parishes.map(item=><option key={item}>{item}</option>)}</select></label>
          <label className="text-sm font-medium">Pesquisar<input className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Atividade, localidade ou freguesia"/></label>
        </div>
        {!toursFiltrados.length&&<p className="mb-6 text-sm text-muted-foreground">Não existem experiências selecionadas nestes filtros.</p>}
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
