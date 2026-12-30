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
