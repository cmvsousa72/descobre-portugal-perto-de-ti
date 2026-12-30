/** Independent editorial review states. A URL that opens is not proof of identity or licence. */
export type PhotoReviewState = "validada" | "incorreta" | "por_rever";
export type PhotoReviewAction = "validar" | "incorreta" | "reabrir" | "substituir" | "repor";
export type PhotoReview = {
  id: string;
  tabela: string;
  local_id: string;
  imagem_url: string | null;
  anterior_url: string | null;
  estado: PhotoReviewState;
  acao: PhotoReviewAction;
  nota: string;
  criado_em: string;
};
export function photoReviewKey(table: string, id: string) { return table + ":" + id; }
export function latestPhotoReviews(reviews: readonly PhotoReview[]) {
  const latest = new Map<string, PhotoReview>();
  for (const review of reviews) {
    const key = photoReviewKey(review.tabela, review.local_id);
    const previous = latest.get(key);
    if (!previous || review.criado_em > previous.criado_em ||
      (review.criado_em === previous.criado_em && review.id > previous.id)) latest.set(key, review);
  }
  return latest;
}
/** An external edit invalidates a prior decision rather than transferring it to a new photograph. */
export function editorialState(photo: string | null, review?: PhotoReview): PhotoReviewState {
  return review && review.imagem_url === photo ? review.estado : "por_rever";
}
export function normalizePhotoSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt").trim();
}
export function canValidatePhoto(loaded: boolean, rights: boolean, validUrl: boolean) {
  return loaded && rights && validUrl;
}

/** Move through the current ordered review filter without jumping to an unrelated record. */
export function nextReviewKey(keys: readonly string[], active: string | null): string | null {
  if (!keys.length) return null;
  const index = active ? keys.indexOf(active) : -1;
  if (index < 0) return keys[0] ?? null;
  return keys[index + 1] ?? null;
}

export function technicalBatchSummary(keys: readonly string[], checks: Readonly<Record<string, "loaded"|"failed">>) {
  const loaded=keys.filter(key=>checks[key]==="loaded").length;
  const failed=keys.filter(key=>checks[key]==="failed").length;
  return {total:keys.length,loaded,failed,pending:keys.length-loaded-failed};
}
