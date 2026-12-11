import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sendPlaceSuggestion } from "@/lib/sugestoes.server";

const suggestionInput = z.object({
  name: z.string().trim().min(2).max(160),
  municipality: z.string().trim().min(1).max(80),
  kind: z.enum(["passeio_gratis", "parque_criancas", "outro"]),
  note: z.string().trim().max(600),
  email: z.union([z.literal(""), z.string().trim().email().max(160)]),
  /** Hidden field real visitors leave empty. */
  website: z.string().max(200),
});

/** A visitor suggests a free walk or a place for children; it goes to the Portugal365 inbox only. */
export const suggestPlace = createServerFn({ method: "POST" })
  .inputValidator((data) => suggestionInput.parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.website) return { ok: true };
    const { website: _website, ...suggestion } = data;
    return { ok: await sendPlaceSuggestion(suggestion) };
  });
