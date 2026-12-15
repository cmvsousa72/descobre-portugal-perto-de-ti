<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project Architecture

- Keep `src/data/places.json` (loaded via `src/data/places.ts`), `src/lib/lisbon-time.ts`, `src/lib/weather.ts`, and `src/lib/places-filter.ts` free of browser-only imports so SSR routes, client UI, and Vitest share one source of truth.
- Load `src/components/InteractiveMap.tsx` (Leaflet) only via `React.lazy` inside `<ClientOnly>` so SSR never imports Leaflet.
- Store PT/EN language state in `src/lib/i18n.tsx` (`LanguageProvider` mounted in `__root.tsx`) and read `localStorage` inside `useEffect` to prevent hydration mismatches.
- Connect external Supabase via `src/lib/supabase.ts` reading `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (with SSR-safe null guard when unset), and keep plan definitions, slug generation, validation, and insert logic in `src/lib/empresas.ts` so routes and Vitest share them.
- Keep national administrative lists in `src/data/distritos.ts` and national inventory access in `src/lib/recursos-turisticos.ts`; preserve legacy regional IDs through compatibility mapping rather than rewriting existing place or business records.
- Fetch national inventory rows with stable paginated queries and retain raw rows on adapted places; numeric visit minutes and coordinates must survive adaptation for future itinerary planning.
- Derive the home page theme of a place through `getPlaceTheme`/`THEMES` in `src/data/places.ts` (category map plus optional `theme` override) and keep database category IDs unchanged, so grouping changes without touching Supabase rows.
- Read the contact address from `src/lib/contact.ts` and render the shared `src/components/SiteFooter.tsx` on every page, so the official email lives in one place.
- Resolve the Supabase URL through `resolveSupabaseUrl` in `src/lib/supabase.ts`; a misconfigured env value must fall back to the project URL instead of breaking every request.
- Read `empresas` and `recursos_turisticos` for pages through the server functions in `src/lib/inventory.functions.ts` (route loaders), with the direct browser read only as fallback; some visitor networks cannot reach the database host.
- Show only a listing's own photo: `ownPhoto`/`coverSources` and the fallback icon `getCoverIconKey` (`src/lib/place-cover.ts`); no stock-photo banks.
- Keep price badges, partner/free rules, pins, search, proximity, fair rotation and duplicate merging in `src/lib/place-meta.ts`, and schedule parsing in `src/lib/opening-hours.ts`; cards, map and detail page must not re-derive them.
- Read visitor state (passport, itinerary, own recommendations) only through `useVisitor` in `src/lib/visitor.tsx`, and time-dependent labels through `useNow`; both resolve after hydration to avoid SSR mismatches.
- Submit business listings through `submitEmpresaRegistration` (`src/lib/empresas.functions.ts`), never from the browser: the server validates the founder code, creates the approval token and sends the Resend alert.
- Approve listings only through the `aprovar_empresa` database function called by `/api/public/aprovar-empresa`; the anon key cannot update rows, and the one-time token is the caller check.
- Keep plan IDs, prices and Stripe links in `src/lib/empresas.ts`; ship schema changes for the external Supabase as SQL files in `db/` for the owner to run, and make code degrade gracefully until they are run.
- Build day plans only in `src/lib/plan-generator.ts` (pure, seeded, tested); `PlanGenerator.tsx` is UI only.
- Get a municipality's position from `getMunicipalityCoords` (`src/lib/concelhos.ts`); never guess coordinates.
- Render listing photos through `PlaceCover`; it owns the icon fallback.
- Read `recursos_turisticos` with `select("*")` and treat newer columns as optional, so a read never breaks before the owner runs SQL.
- Add inventory categories in `src/data/distritos.ts` (`RECURSO_CATEGORIES` and the KIDS/FULL_DAY/OPEN_ACCESS lists); filters, prices and plans derive from them.
- Send inbox emails through `sendToInbox` (`src/lib/empresas-registo.server.ts`).
- Keep `/sitemap.xml` reading the same feeds as the home page, with the official origin.
- Add a region, its municipalities and its map framing in `src/data/distritos.ts` (`NATIONAL_DISTRICTS`, `MAP_FRAMES`, `canonicalMunicipality`) and its town coordinates in `concelho-coords.json`; municipality names must stay unique site-wide because filters and coordinates key on them.

- Read the inventory for plans and the sitemap through `fetchInventoryPlaces` (`src/lib/pontos-interesse.ts`): table rows plus the unified view.
- The home feed reads only database rows that have their own photo (`requirePhoto`/`withComercioPhoto` in `src/lib/home-feed.ts`), never `PLACES`; cards hide via `onPhotoUnavailable` when the photo fails, so the home page shows only real, photographed records.
- Read the home list only through `fetchHomeFeedPage`/`fetchNearbyFeed` (`src/lib/home-feed.ts`): area, category rules and free price go into the query before the page range; text, open-now, proximity and the map reuse `filterPlaces`; paged and full reads must give the same order.
- Derive database category conditions from `VIEW_CATEGORY_VALUES` samples; add a monument or viewpoint kind in `SUBTYPE_LABELS`; map pins read the light view via `FeedSource.mapRows`.

- Read district/municipality SEO counters and page slugs through `src/lib/areas.ts` and its server functions; disambiguate shared municipality slugs by district so pages never mix two municipalities.
- Reuse `PlaceDetail` for dedicated place pages and redirect legacy inventory URLs to `/local/$slug`, keeping place IDs unchanged for saved visitor state.
- Keep itinerary day/proximity/share rules in `src/lib/roteiro.ts`; persist edits only through `useVisitor` so all pages share the same saved list.
- Save community suggestions through `suggestPlace` to `sugestoes_comunidade` as pending without selecting them back, so public submissions never expose contact details.
