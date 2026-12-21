function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt">
      <head>
        <meta charSet="utf-8" />
        <HeadContent />
        <style>{`.goog-te-banner-frame,iframe.skiptranslate,.VIpgJd-ZVi9od-ORHb-OEVmcd{display:none!important;}body{top:0!important;}#gt_hidden_box{position:fixed;left:-9999px;top:-9999px;visibility:hidden;}`}</style>
      </head>
      <body>
        <div id="gt_hidden_box" aria-hidden="true" />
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

function AutoTranslateSync() {
  const { lang } = useLanguage();

  useEffect(() => {
    const cookieVal = lang === "pt" ? "/pt/pt" : `/pt/${lang}`;
    const currentCookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("googtrans="))
      ?.split("=")[1];

    if (currentCookie !== cookieVal) {
      document.cookie = `googtrans=${cookieVal}; path=/`;
      const host = window.location.hostname;
      if (host && host !== "localhost") {
        document.cookie = `googtrans=${cookieVal}; path=/; domain=.${host}`;
      }
      window.location.reload();
    }
  }, [lang]);

  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AutoTranslateSync />
        <VisitorProvider>
          <Outlet />
          <VisitorPanels />
        </VisitorProvider>
        <Toaster position="bottom-center" />
      </LanguageProvider>
    </QueryClientProvider>
  );
}
