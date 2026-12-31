import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);

    const detailMatches = router.matchRoutes("/locais/passadicos-do-alamal");
    expect(detailMatches.at(-1)?.routeId).toBe("/locais/$placeId");

    expect(router.matchRoutes("/local/castelo-de-montalegre").at(-1)?.routeId).toBe("/local/$slug");
    expect(router.matchRoutes("/distrito/viana-do-castelo").at(-1)?.routeId).toBe("/distrito/$slug");
    expect(router.matchRoutes("/concelho/tavira").at(-1)?.routeId).toBe("/concelho/$slug");

    expect(router.matchRoutes("/roteiro").at(-1)?.routeId).toBe("/roteiro");
    expect(router.matchRoutes("/sugerir").at(-1)?.routeId).toBe("/sugerir");
    expect(router.matchRoutes("/afiliados").at(-1)?.routeId).toBe("/afiliados");
    expect(router.matchRoutes("/embaixadores").at(-1)?.routeId).toBe("/embaixadores");

    const bizMatches = router.matchRoutes("/empresas");
    expect(bizMatches.at(-1)?.routeId).toBe("/empresas/");
  });
});
