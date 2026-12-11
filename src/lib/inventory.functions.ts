import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Place } from "@/data/place-types";
import { fetchComercioLocalAsPlaces, fetchComercioLocalBySlug } from "@/lib/comercio-local";
import {
  fetchActiveEmpresaBySlug,
  fetchActiveEmpresasAsPlaces,
  type EmpresaDetailRow,
} from "@/lib/empresas-feed";
import {
  fetchRecommendationCounts,
  insertRecommendation,
  type RecommendationCounts,
} from "@/lib/recomendacoes";
import { fetchInventoryPlaces, fetchPontoPlaceById } from "@/lib/pontos-interesse";
import { fetchRecursoTuristicoBySlug } from "@/lib/recursos-turisticos";

export interface HomeInventory {
  empresas: Place[];
  recursos: Place[];
  comercio: Place[];
  recommendations: RecommendationCounts;
}

export const EMPTY_INVENTORY: HomeInventory = {
  empresas: [],
  recursos: [],
  comercio: [],
  recommendations: {},
};

const slugInput = z.object({ slug: z.string().min(1).max(200) });

/** Reads the public inventory on the server, so visitors whose network blocks the database host still get it. */
export const getHomeInventory = createServerFn({ method: "GET" }).handler(
  async (): Promise<HomeInventory> => {
    const [empresas, recursos, comercio, recommendations] = await Promise.all([
      fetchActiveEmpresasAsPlaces(),
      fetchInventoryPlaces(),
      fetchComercioLocalAsPlaces(),
      fetchRecommendationCounts(),
    ]);
    return { empresas, recursos, comercio, recommendations };
  },
);

export interface PartnerInventory {
  partners: Place[];
  recommendations: RecommendationCounts;
}

/** Registered businesses and editorial suggestions, for the "nearby partners" of a free place. */
export const getPartnerInventory = createServerFn({ method: "GET" }).handler(
  async (): Promise<PartnerInventory> => {
    const [empresas, comercio, recommendations] = await Promise.all([
      fetchActiveEmpresasAsPlaces(),
      fetchComercioLocalAsPlaces(),
      fetchRecommendationCounts(),
    ]);
    return { partners: [...empresas, ...comercio], recommendations };
  },
);

export const getRecursoPlaceBySlug = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<Place | null> => fetchRecursoTuristicoBySlug(data.slug));

const placeIdInput = z.object({ placeId: z.string().min(1).max(200) });

/** A monument or viewpoint, read from the unified view. */
export const getPontoPlaceById = createServerFn({ method: "GET" })
  .inputValidator((data) => placeIdInput.parse(data))
  .handler(async ({ data }): Promise<Place | null> => fetchPontoPlaceById(data.placeId));

export const getComercioPlaceBySlug = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<Place | null> => fetchComercioLocalBySlug(data.slug));

export const getEmpresaBySlug = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<EmpresaDetailRow | null> => fetchActiveEmpresaBySlug(data.slug));

const recommendInput = z.object({
  placeId: z.string().min(1).max(200),
  seal: z.enum(["vista", "familias", "joia"]).nullable(),
});

/** Stores one positive recommendation. No text, no negative votes. */
export const recommendPlace = createServerFn({ method: "POST" })
  .inputValidator((data) => recommendInput.parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean }> => ({
    ok: await insertRecommendation(data.placeId, data.seal),
  }));
