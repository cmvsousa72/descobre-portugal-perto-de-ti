import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  fetchAreaPlaces,
  fetchConcelhoPage,
  fetchDistritoPage,
  fetchLocalPage,
  type AreaPlacesPage,
  type ConcelhoPageData,
  type DistritoPageData,
  type LocalPageData,
} from "@/lib/areas";

const slugInput = z.object({ slug: z.string().min(1).max(200) });

/** A district page: its counters, its municipalities and the first 24 places. */
export const getDistritoPage = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<DistritoPageData | null> => fetchDistritoPage(data.slug));

export const getConcelhoPage = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<ConcelhoPageData | null> => fetchConcelhoPage(data.slug));

const placesInput = z.object({
  district: z.string().min(1).max(80),
  municipality: z.string().min(1).max(120).nullable(),
  offset: z.number().int().min(0).max(100_000),
});

/** The next 24 places of a district or municipality. */
export const getAreaPlaces = createServerFn({ method: "GET" })
  .inputValidator((data) => placesInput.parse(data))
  .handler(async ({ data }): Promise<AreaPlacesPage> => fetchAreaPlaces(data.district, data.municipality, data.offset));

export const getLocalPage = createServerFn({ method: "GET" })
  .inputValidator((data) => slugInput.parse(data))
  .handler(async ({ data }): Promise<LocalPageData | null> => fetchLocalPage(data.slug));
