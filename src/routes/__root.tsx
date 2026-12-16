import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import { LanguageProvider } from "@/hooks/useLanguage";

const GTM_HOST = "www." + "googletagmanager.com";
const GTM_SCRIPT_SRC = "https://" + GTM_HOST + "/gtm.js?id=GTM-MNJC94DV";
const GTM_IFRAME_SRC = "https://" + GTM_HOST + "/ns.html?id=GTM-MNJC94DV";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
    scripts: [
      {
        children: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='${GTM_SCRIPT_SRC}';f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-MNJC94DV');`,
      },
    ],
  }),
  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="pt">
      <head>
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
        <LanguageProvider>
          <Outlet />
        </LanguageProvider>
        <Scripts />
      </body>
    </html>
  );
}
