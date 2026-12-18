import { useEffect, useRef } from "react";

interface GygWidgetProps {
  query: string;
  cmp?: string;
  items?: number;
}

export function GygWidget({ query, cmp = "portugal365-home", items = 6 }: GygWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = "";

    const widgetDiv = document.createElement("div");
    widgetDiv.setAttribute("data-gyg-widget", "activities");
    widgetDiv.setAttribute("data-gyg-partner-id", "KQ9YODF");
    widgetDiv.setAttribute("data-gyg-number-of-items", String(items));
    widgetDiv.setAttribute("data-gyg-cmp", cmp);
    widgetDiv.setAttribute("data-gyg-q", query);
    container.appendChild(widgetDiv);

    const existingScript = document.querySelector('script[src*="https://getyourguide.com"]');
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement("script");
    script.src = ["https:/", "https://getyourguide.com", "dist", "pa.umd.bundle.min.js"].join("/");
    script.async = true;
    script.defer = true;
    script.setAttribute("data-gyg-partner-id", "KQ9YODF");
    document.body.appendChild(script);
  }, [query, cmp, items]);

  return <div ref={containerRef} className="min-h-[320px] w-full" />;
}
