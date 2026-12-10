import { supabase } from "@/lib/supabase";
import { isSealId, type SealId } from "@/lib/visitor-level";

export interface RecommendationCount {
  total: number;
  /** Most voted seal, if any visitor chose one. */
  seal: SealId | null;
}

export type RecommendationCounts = Record<string, RecommendationCount>;

/** Positive recommendation totals per place; empty when the table is not installed yet. */
export async function fetchRecommendationCounts(): Promise<RecommendationCounts> {
  if (!supabase) return {};
  const { data, error } = await supabase.rpc("contagem_recomendacoes");
  if (error || !Array.isArray(data)) return {};
  const counts: RecommendationCounts = {};
  for (const row of data as Array<{ local_id?: unknown; total?: unknown; selo_top?: unknown }>) {
    if (typeof row.local_id !== "string") continue;
    counts[row.local_id] = {
      total: Number(row.total) || 0,
      seal: isSealId(row.selo_top) ? row.selo_top : null,
    };
  }
  return counts;
}

export async function insertRecommendation(localId: string, seal: SealId | null): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from("recomendacoes").insert({ local_id: localId, selo: seal });
  return !error;
}
