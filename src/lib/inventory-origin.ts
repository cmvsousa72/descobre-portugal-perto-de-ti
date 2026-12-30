/** Category describes the attraction, not the table from which its public row originated. */
export function usesRecursoDetails(raw: Record<string, unknown>, category = raw["categoria"]): boolean {
  if (raw["origem_tabela"] === "recurso") return true;
  if (raw["origem_tabela"] === "monumento" || raw["origem_tabela"] === "miradouro") return false;
  return category !== "monumentos" && category !== "miradouros";
}

/** Never overwrite the subtype of a resource with a similarly named legacy viewpoint. */
export function usesLegacyMiradouroType(raw: Record<string, unknown>): boolean {
  return raw["origem_tabela"] === "miradouro" || (raw["origem_tabela"] !== "recurso" && raw["categoria"] === "miradouros");
}
