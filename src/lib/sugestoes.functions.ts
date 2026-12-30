import { createServerFn } from "@tanstack/react-start";
import { isCommunityPhoto, MAX_COMMUNITY_PHOTO_DATA } from "@/lib/community-photo";
import { z } from "zod";
import { insertCommunitySuggestion } from "@/lib/sugestoes-comunidade";
import { sendPlaceSuggestion } from "@/lib/sugestoes.server";

const suggestionInput = z.object({
  name: z.string().trim().min(2).max(160),
  district: z.string().trim().min(1).max(80),
  municipality: z.string().trim().min(1).max(120),
  category: z.string().trim().max(60),
  description: z.string().trim().max(1000),
  free: z.boolean(),
  mapsLink: z.union([z.literal(""), z.string().trim().url().max(600)]),
  authorName: z.string().trim().max(120),
  authorEmail: z.union([z.literal(""), z.string().trim().email().max(160)]),
  /** Hidden field real visitors leave empty. */
  website: z.string().max(200),
  photo: z.string().max(MAX_COMMUNITY_PHOTO_DATA).optional(),
  photoDeclared: z.boolean().optional(),
}).refine(data=>!data.photo || (data.photoDeclared && isCommunityPhoto(data.photo)), "Confirma a autoria e o ficheiro da fotografia.");

/** A visitor suggests a place: saved as pending in `sugestoes_comunidade`, with an alert to the inbox. */
export const suggestPlace = createServerFn({ method: "POST" })
  .inputValidator((data) => suggestionInput.parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.website) return { ok: true };
    const { website: _website, photo, photoDeclared, ...base } = data;
    const suggestion={...base,...(photo===undefined?{}:{photo}),...(photoDeclared===undefined?{}:{photoDeclared})};
    const ok = await insertCommunitySuggestion(suggestion);
    // The alert is a courtesy: the suggestion is already saved.
    if (ok) await sendPlaceSuggestion(suggestion).catch(() => false);
    return { ok };
  });
