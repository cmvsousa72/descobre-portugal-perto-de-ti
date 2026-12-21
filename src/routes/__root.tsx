function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt">
      <head>
        <meta charSet="utf-8" />
        <HeadContent />
        <style>{`.goog-te-banner-frame,iframe.skiptranslate,.VIpgJd-ZVi9od-ORHb-OEVmcd{display:none!important;}body{top:0!important;}`}</style>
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

function AutoTranslateSync() {
  const { lang } = useLanguage();

  useEffect(() => {
    const cookieVal = lang === "pt" ? "/pt/pt" : `/pt/${lang}`;
    document.cookie = `googtrans=${cookieVal}; path=/`;
    const host = window.location.hostname;
    if (host && host !== "localhost") {
      document.cookie = `googtrans=${cookieVal}; path=/; domain=.${host}`;
    }

    if (lang === "pt") {
      const sel = document.querySelector(".goog-te-combo") as HTMLSelectElement | null;
      if (sel && sel.value) {
        window.location.reload();
      }
      return;
    }

    let box = document.getElementById("gt_hidden_box");
    if (!box) {
      box = document.createElement("div");
      box.id = "gt_hidden_box";
      box.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;";
      document.body.appendChild(box);
    }

    const triggerCombo = () => {
      const sel = document.querySelector(".goog-te-combo") as HTMLSelectElement | null;
      if (sel) {
        sel.value = lang;
        sel.dispatchEvent(new Event("change"));
        return true;
      }
      return false;
    };

    if (triggerCombo()) return;

    (window as unknown as Record<string, unknown>).gtInitPt365 = () => {
      const g = (window as unknown as { google?: { translate?: { TranslateElement?: new (opts: Record<string, unknown>, id: string) => void } } }).google;
      if (g?.translate?.TranslateElement) {
        new g.translate.TranslateElement(
          { pageLanguage: "pt", includedLanguages: "en,fr,es,de", autoDisplay: false },
          "gt_hidden_box"
        );
        window.setTimeout(triggerCombo, 400);
      }
    };

    if (!document.getElementById("gt_script_pt365")) {
      const s = document.createElement("script");
      s.id = "gt_script_pt365";
      s.src = GT_SCRIPT_SRC;
      s.async = true;
      document.body.appendChild(s);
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
