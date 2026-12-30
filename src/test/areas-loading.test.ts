import { beforeEach, describe, expect, it, vi } from "vitest";

const { from, result, hydrate } = vi.hoisted(() => ({ from: vi.fn(), result: vi.fn(), hydrate: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from } }));
vi.mock("@/lib/home-feed", () => ({ FEED_PAGE_SIZE: 24, hydratePoints: hydrate, supabaseFeedSource: {} }));
import { fetchAreaPlaces, fetchDistritoPage, fetchConcelhoPage } from "@/lib/areas";

beforeEach(() => {
  vi.resetAllMocks();
  hydrate.mockResolvedValue([]);
});

function source() {
  const builder = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), ilike: vi.fn().mockReturnThis(), or: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), range: vi.fn().mockReturnThis(), returns: result,
  };
  from.mockReturnValue(builder);
  return builder;
}

describe("area reads", () => {
  it.each(["faro", "lisboa", "porto", "madeira", "acores"])("opens %s without a district SEO row", async (slug) => {
    source();
    result.mockResolvedValue({ data: [], error: null, count: 0 });
    const page = await fetchDistritoPage(slug);
    expect(page?.area.slug).toBe(slug);
    expect(page?.concelhos.length).toBeGreaterThan(0);
    expect(from).toHaveBeenCalledWith("vw_todos_pontos_interesse");
  });

  it("opens Funchal from the official municipality fallback", async () => {
    source();
    result.mockResolvedValue({ data: [], error: null, count: 0 });
    const page = await fetchConcelhoPage("funchal");
    expect(page?.area?.district).toBe("Madeira");
    expect(page?.area?.name).toBe("Funchal");
  });

  it("queries autonomous region variants before applying the page range", async () => {
    const builder = source();
    result.mockResolvedValue({ data: [], error: null, count: 45 });
    const page = await fetchAreaPlaces("Região Autónoma dos Açores", null, 24);
    expect(builder.in).toHaveBeenCalledWith("distrito", expect.arrayContaining(["Açores", "acores", "Região Autónoma dos Açores"]));
    expect(builder.range).toHaveBeenCalledWith(24, 47);
    expect(page.total).toBe(45);
  });
});
