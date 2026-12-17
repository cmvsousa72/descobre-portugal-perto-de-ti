import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { supabase } from "../lib/supabase";
import type { GygTour } from "./experiencias.index";

export const Route = createFileRoute("/experiencias/$slug")({
  loader: async ({ params }) => {
    if (!supabase) throw notFound();

    const { data, error } = await supabase
      .from("gyg_tours")
      .select("*")
      .eq("slug", params.slug)
      .eq("ativo", true)
      .maybeSingle();

    if (error || !data) {
      throw notFound();
    }

    return { tour: data as GygTour };
  },
  head: ({ loaderData }) => {
    const tour = loaderData?.tour;
    return {
      meta: [
        {
          title: tour
            ? `${tour.titulo} | Experiências Portugal365`
            : "Experiência | Portugal365",
        },
        {
          name: "description",
          content:
            tour?.descricao?.slice(0, 155) ??
            "Reserva esta atividade em Portugal com confirmação imediata.",
        },
      ],
    };
  },
  component: ExperienciaDetalhePage,
});

function ExperienciaDetalhePage() {
  const { tour } = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="mb-6 flex items-center gap-3 text-sm text-emerald-800">
          <Link to="/experiencias" className="hover:underline font-medium">
            ← Todas as Experiências
          </Link>
          {tour.distrito && (
            <>
              <span className="text-stone-400">/</span>
              <span>{tour.distrito}</span>
            </>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
          <div className="aspect-[16/9] w-full bg-stone-100">
            <img
              src={tour.foto_url}
              alt={tour.titulo}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-wider text-amber-700 mb-3">
              <span>Parceiro Oficial GetYourGuide</span>
              {tour.duracao && (
                <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 normal-case font-medium">
                  ⏱ Duração: {tour.duracao}
                </span>
              )}
              {tour.avaliacao && (
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 normal-case font-medium">
                  ★ {Number(tour.avaliacao).toFixed(1)}
                  {tour.total_reviews ? ` (${tour.total_reviews} avaliações)` : ""}
                </span>
              )}
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-stone-900 leading-tight">
              {tour.titulo}
            </h1>

            <p className="mt-2 text-sm text-stone-500">
              {[tour.concelho, tour.distrito, "Portugal"].filter(Boolean).join(", ")}
            </p>

            {tour.descricao && (
              <div className="mt-6 prose prose-stone max-w-none text-stone-700 leading-relaxed whitespace-pre-line">
                {tour.descricao}
              </div>
            )}

            <div className="mt-8 p-6 rounded-2xl bg-[#FAF8F5] border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                {tour.preco_desde != null ? (
                  <>
                    <span className="block text-xs uppercase tracking-wider text-stone-500">
                      Preço desde
                    </span>
                    <span className="text-3xl font-bold text-stone-900">
                      {Number(tour.preco_desde).toFixed(2)} €
                    </span>
                    <span className="block text-xs text-stone-500 mt-0.5">
                      Por pessoa • Cancelamento gratuito na maioria das opções
                    </span>
                  </>
                ) : (
                  <span className="text-base font-semibold text-stone-800">
                    Consulta datas e disponibilidade em tempo real
                  </span>
                )}
              </div>

              <a
                href={tour.affiliate_url}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl bg-emerald-900 text-white font-semibold text-base hover:bg-emerald-800 transition shadow-sm"
              >
                Verificar Disponibilidade na GetYourGuide →
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
