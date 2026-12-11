import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { validateEmpresaForm } from "@/lib/empresas";
import { checkFounderCode, registerEmpresa } from "@/lib/empresas-registo.server";

const formInput = z.object({
  plan: z.enum(["comercio_local", "operador_turistico", "multi_experiencia"]),
  period: z.enum(["anual", "semestral"]),
  founderCode: z.string().max(40),
  area: z.enum(["turismo", "comercio_local"]),
  name: z.string().min(1).max(160),
  district: z.enum([
    "porto", "lisboa", "algarve", "alentejo", "aveiro", "beja", "braga", "braganca", "castelo_branco",
    "coimbra", "evora", "faro", "guarda", "leiria", "portalegre", "santarem", "setubal",
    "viana_do_castelo", "vila_real", "viseu",
  ]),
  municipality: z.string().min(1).max(80),
  category: z.enum(["gardens", "markets", "events", "tours", "gastronomy"]),
  priceFrom: z.string().max(12),
  whatsapp: z.string().min(1).max(40),
  email: z.string().email().max(160),
  website: z.string().max(300),
  description: z.string().min(1).max(2000),
});

/** Checks a founding partner code and how many of its uses are left. */
export const validateFounderCode = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ code: z.string().max(40) }).parse(data))
  .handler(async ({ data }) => checkFounderCode(data.code));

/** Saves a listing as pending approval and alerts the Portugal365 inbox. */
export const submitEmpresaRegistration = createServerFn({ method: "POST" })
  .inputValidator((data) => formInput.parse(data))
  .handler(async ({ data }) => {
    const invalid = validateEmpresaForm(data, "pt");
    if (invalid) return { ok: false as const, message: invalid };
    return registerEmpresa(data, new URL(getRequest().url).origin);
  });
