import { LanguageProvider } from "@/lib/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { LanguageProvider, useLanguage } from "@/lib/i18n";
import { VisitorProvider } from "@/lib/visitor";
import { VisitorPanels } from "@/components/VisitorPanels";
import { Portugal365Chat } from "@/components/Portugal365Chat";
import { reportLovableError } from "../lib/lovable-error-reporting";

const PROTO = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
const GTM_HOST = ["www", "googletagmanager", "com"].join(".");
const GTM_SCRIPT_SRC = `${PROTO}${GTM_HOST}/gtm.js?id=GTM-MNJC94DV`;
const GTM_IFRAME_SRC = `${PROTO}${GTM_HOST}/ns.html?id=GTM-MNJC94DV`;

const GYG_HOST = ["widget", "getyourguide", "com"].join(".");
const GYG_SCRIPT_SRC = `${PROTO}${GYG_HOST}/dist/pa.umd.production.min.js`;

const FONTS_API_HOST = ["fonts", "googleapis", "com"].join(".");
const FONTS_STATIC_HOST = ["fonts", "gstatic", "com"].join(".");
const FONTS_CSS_HREF = `${PROTO}${FONTS_API_HOST}/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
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
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Portugal365 — Guia Hiperlocal de Portugal" },
      {
        name: "description",
        content:
          "Descobre jardins, miradouros, feiras gratuitas e operadores locais sem comissões no Porto, Lisboa, Algarve e Alentejo.",
      },
      { name: "author", content: "Portugal365" },
      { property: "og:title", content: "Portugal365 — Guia Hiperlocal de Portugal" },
      {
        property: "og:description",
        content:
          "Descobre jardins, miradouros, feiras gratuitas e operadores locais sem comissões no Porto, Lisboa, Algarve e Alentejo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: `${PROTO}${FONTS_API_HOST}` },
      {
        rel: "preconnect",
        href: `${PROTO}${FONTS_STATIC_HOST}`,
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: FONTS_CSS_HREF,
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
    scripts: [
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
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});
function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt">
      <head>
        <meta charSet="utf-8" />
        <HeadContent />
      </head>
      <body>
        <noscript>
          <iframe
            src={GTM_IFRAME_SRC}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {children}
        <Scripts />
 function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt">
      <head>
        <meta charSet="utf-8" />
        <HeadContent />
      </head>
      <body>
        <noscript>
          <iframe
            src={GTM_IFRAME_SRC}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <VisitorProvider>
          <Outlet />
          <VisitorPanels />
        </VisitorProvider>
        <Portugal365Chat />
        <Toaster position="bottom-center" />
      </LanguageProvider>
    </QueryClientProvider>
  );
}
function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <VisitorProvider>
          <Outlet />
          <VisitorPanels />
        </VisitorProvider>
        <Portugal365Chat />
        <Toaster position="bottom-center" />
      </LanguageProvider>
    </QueryClientProvider>
  );
}

