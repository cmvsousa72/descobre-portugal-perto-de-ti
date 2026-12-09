import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Place } from "@/data/place-types";
import {
  fetchActiveEmpresaBySlug,
  fetchActiveEmpresasAsPlaces,
  type EmpresaDetailRow,
} from "@/lib/empresas-feed";
import {
  fetchRecursoTuristicoBySlug,
  fetchRecursosTuristicosAsPlaces,
} from "@/lib/recursos-turisticos";

export interface HomeInventory {
  empresas: Place[];
  recursos: Place[];
}

const slugInput = z.object({ slug: z.string().min(1).max(200) });

/** Reads the public inventory on the server, so visitors whose network blocks the database host still get it. */
export const getHomeInventory = createServerFn({ method: "GET" }).handler(
  async (): Promise<HomeInventory> => {
    const [empresas, recursos] = await Promise.all([
      fetchActiveEmpresasAsPlaces(),
      fetchRecursosTuristicosAsPlaces(),
    ]);
    return { empresas, recursos };
  },
);

export const getRecursoPlaceBySlug = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<Place | null> => fetchRecursoTuristicoBySlug(data.slug));

export const getEmpresaBySlug = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<EmpresaDetailRow | null> => fetchActiveEmpresaBySlug(data.slug));
