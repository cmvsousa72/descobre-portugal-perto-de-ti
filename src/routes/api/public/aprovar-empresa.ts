import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { approveEmpresa } from "@/lib/empresas-registo.server";

const input = z.object({
  slug: z.string().min(1).max(200),
  token: z.string().uuid(),
});

function page(title: string, body: string, status: number): Response {
  return new Response(
    `<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title} — Portugal365</title></head><body style="font-family:Arial,sans-serif;max-width:520px;margin:15vh auto;padding:0 20px;color:#1B365D"><h1>${title}</h1><p style="color:#333;line-height:1.5">${body}</p><p><a href="/" style="color:#1E7E53;font-weight:bold">Abrir o Portugal365</a></p></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

/**
 * One-click approval from the alert email. The caller is verified by the one-time token stored
 * with the pending listing; the database function rejects any slug/token pair that does not match.
 */
export const Route = createFileRoute("/api/public/aprovar-empresa")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const parsed = input.safeParse({
          slug: url.searchParams.get("slug"),
          token: url.searchParams.get("token"),
        });
        if (!parsed.success) return page("Ligação inválida", "Esta ligação de aprovação não é válida.", 400);
        const approved = await approveEmpresa(parsed.data.slug, parsed.data.token);
        return approved
          ? page("Ficha aprovada", "A ficha foi aprovada e já está visível no site.", 200)
          : page(
              "Não foi possível aprovar",
              "A ligação já foi usada, a ficha não existe ou a atualização da base de dados ainda não foi executada.",
              409,
            );
      },
    },
  },
});
