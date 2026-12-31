import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { CmsContentContext } from "@/lib/cms-context";
import { DEFAULT_HOME_CONTENT } from "@/lib/cms-home";
import { getPublishedHome } from "@/lib/cms-home.functions";
import { LanguageProvider } from "@/lib/i18n";
import { VisitorProvider } from "@/lib/visitor";
import { VisitorPanels } from "@/components/VisitorPanels";
import { FloatingPlanner } from "@/components/FloatingPlanner";
import { captureAffiliateRefFromUrl } from "@/lib/affiliate-tracking";
import { reportLovableError } from "../lib/lovable-error-reporting";

const PROTO = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
const SITE_ORIGIN = `${PROTO}${["portugal365", "pt"].join(".")}`;
const GTM_HOST = ["www", "googletagmanager", "com"].join(".");
const GTM_SCRIPT_SRC = `${PROTO}${GTM_HOST}/gtm.js?id=GTM-MNJC94DV`;
const GTM_IFRAME_SRC = `${PROTO}${GTM_HOST}/ns.html?id=GTM-MNJC94DV`;

const GYG_HOST = ["widget", "getyourguide", "com"].join(".");
const GYG_SCRIPT_SRC = `${PROTO}${GYG_HOST}/dist/pa.umd.production.min.js`;

const FONTS_API_HOST = ["fonts", "googleapis", "com"].join(".");
const FONTS_STATIC_HOST = ["fonts", "gstatic", "com"].join(".");
const FONTS_CSS_HREF = `${PROTO}${FONTS_API_HOST}/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap`;

const TRACKING_OR_QR_PARAMS = [
  "qr",
  "parceiro_qr",
  "pre_qr",
  "negocio",
  "distrito",
  "concelho",
  "anfitriao",
  "local",
  "msg",
  "ref",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "fbclid",
  "gclid",
];

function getCanonicalUrl(rawPath: string): string {
  const pathOnly = rawPath.split("?")[0]?.split("#")[0] || "/";
  const normalizedPath =
    pathOnly === "/" ? "/" : pathOnly.replace(/\/+$/, "") || "/";
  return `${SITE_ORIGIN}${normalizedPath}`;
}

function hasPersonalizationParams(searchStr?: string): boolean {
  if (!searchStr) return false;
  const cleanSearch = searchStr.startsWith("?") ? searchStr.slice(1) : searchStr;
  const params = new URLSearchParams(cleanSearch);
  return TRACKING_OR_QR_PARAMS.some((key) => params.has(key));
}
const STRUCTURED_DATA_JSON = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_ORIGIN}/#website`,
      url: `${SITE_ORIGIN}/`,
      name: "Portugal365",
      alternateName: ["PT365", "Portugal 365"],
      description:
        "Guia hiperlocal de Portugal com tesouros gratuitos, trilhos, cultura, eventos e operadores locais sem comissões.",
      inLanguage: ["pt-PT", "en"],
    },
    {
      "@type": "Organization",
      "@id": `${SITE_ORIGIN}/#organization`,
      name: "Portugal365",
      alternateName: "PT365",
      url: `${SITE_ORIGIN}/`,
      email: "geral@portugal365.pt",
      areaServed: {
        "@type": "Country",
        name: "Portugal",
      },
    },
  ],
});

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md rounded-2xl border border-stone-200/80 bg-white p-8 text-center shadow-sm">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold tracking-wide text-amber-900">
          PORTUGAL365 • PT365
        </span>
        <h1 className="mt-4 font-serif text-6xl font-bold text-stone-900">404</h1>
        <h2 className="mt-3 text-xl font-semibold text-stone-900">
          Página não encontrada
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          O endereço que procuras não existe, mudou de lugar ou já não está disponível.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            Voltar ao início
          </Link>
          <Link
            to="/kit-qr"
            className="inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
          >
            Kit QR Grátis
          </Link>
        </div>
      </div>
    </div>
  );
}
function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md rounded-2xl border border-stone-200/80 bg-white p-8 text-center shadow-sm">
        <span className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold tracking-wide text-rose-900">
          PORTUGAL365 • PT365
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-stone-900">
          Não foi possível carregar esta página
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Ocorreu uma falha temporária ao carregar os dados. Podes tentar novamente ou regressar à página inicial.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: ({location}) => location.pathname.startsWith("/admin/") ? DEFAULT_HOME_CONTENT : getPublishedHome().catch(() => DEFAULT_HOME_CONTENT),
  staleTime: 30_000,
  head: ({ matches }) => {
    const currentMatch = matches[matches.length - 1];
    const pathname = currentMatch?.pathname ?? "/";
    const searchStr = typeof window !== "undefined" ? window.location.search :
      new URLSearchParams(Object.entries((currentMatch?.search ?? {}) as Record<string, unknown>)
        .filter(([,value])=>value!==undefined&&value!==null&&value!=="")
        .map(([key,value])=>[key,String(value)])).toString();
    const canonicalHref = getCanonicalUrl(pathname);
    const isVariantUrl = hasPersonalizationParams(searchStr);
    const admin=pathname.startsWith("/admin/");

    return {
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        {
          title:
            "Portugal365 (PT365) — Guia de Portugal: Joias Grátis & Operadores Locais",
        },
        {
          name: "description",
          content:
            "Portugal365 (PT365): O melhor de Portugal todos os dias — tesouros grátis ao teu redor, cultura, natureza e operadores locais sem comissões em todo o país.",
        },
        {
          name: "keywords",
          content:
            "Portugal365, PT365, Portugal 365, o que visitar em Portugal, turismo grátis Portugal, aldeias históricas, aldeias do xisto, operadores locais Portugal, guia hiperlocal Portugal",
        },
        {
          name: "robots",
          content: admin ? "noindex, nofollow" : isVariantUrl
            ? "noindex, follow"
            : "index, follow, max-image-preview:large",
        },
        { name: "author", content: "Portugal365 (PT365)" },
        { property: "og:site_name", content: "Portugal365 (PT365)" },
        { property: "og:locale", content: "pt_PT" },
        { property: "og:url", content: canonicalHref },
        {
          property: "og:title",
          content:
            "Portugal365 (PT365) — Guia de Portugal: Joias Grátis & Operadores Locais",
        },
        {
          property: "og:description",
          content:
            "Descobre jardins, praias, aldeias, miradouros, feiras gratuitas e operadores locais sem comissões em Portugal Continental, Madeira e Açores.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [
        { rel: "canonical", href: canonicalHref },
        { rel: "preconnect", href: `${PROTO}${FONTS_API_HOST}` },
        {
          rel: "preconnect",
          href: `${PROTO}${FONTS_STATIC_HOST}`,
          crossOrigin: "anonymous",
        },
        { rel: "stylesheet", href: FONTS_CSS_HREF },
        { rel: "stylesheet", href: appCss },
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      ],
      scripts: admin ? [] : [
        { type: "application/ld+json", children: STRUCTURED_DATA_JSON },
        {
          children: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='${GTM_SCRIPT_SRC}';f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-MNJC94DV');`,
        },
        {
          src: GYG_SCRIPT_SRC,
          async: true,
          defer: true,
          "data-gyg-partner-id": "KQ9YODF",
          "data-gyg-partner-cmp": "portugal365-auto",
        },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const admin=useRouterState({select:s=>s.location.pathname.startsWith("/admin/")});
  return (
    <html lang="pt">
      <head>
        <meta charSet="utf-8" />
        <HeadContent />
      </head>
      <body>
        {!admin&&<noscript>
          <iframe
            src={GTM_IFRAME_SRC}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>}
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const cms = Route.useLoaderData() ?? DEFAULT_HOME_CONTENT;
  const locationHref = useRouterState({ select: (s) => s.location.href });
  const admin=useRouterState({select:s=>s.location.pathname.startsWith("/admin/")});

  useEffect(() => {
    if(!admin)captureAffiliateRefFromUrl();
  }, [locationHref,admin]);
  if(admin)return <QueryClientProvider client={queryClient}><LanguageProvider><Outlet/><Toaster position="bottom-center"/></LanguageProvider></QueryClientProvider>;

  return (
    <QueryClientProvider client={queryClient}>
      <CmsContentContext.Provider value={cms}>
      <LanguageProvider>
        <VisitorProvider>
          <Outlet />
          <VisitorPanels />
          <FloatingPlanner />
        </VisitorProvider>
        <Toaster position="bottom-center" />
      </LanguageProvider>
      </CmsContentContext.Provider>
    </QueryClientProvider>
  );
}
