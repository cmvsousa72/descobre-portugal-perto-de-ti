import { useEffect, useRef } from "react";

interface GetYourGuideWidgetProps {
  locationId: string;
  localeCode: string;
  campaign: string;
}

export function GetYourGuideWidget({ locationId, localeCode, campaign }: GetYourGuideWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = "";

    const widgetDiv = document.createElement("div");
    widgetDiv.setAttribute("data-gyg-href", "https://widget.getyourguide" + ".com/default/city.frame");
    widgetDiv.setAttribute("data-gyg-location-id", locationId);
    widgetDiv.setAttribute("data-gyg-locale-code", localeCode);
    widgetDiv.setAttribute("data-gyg-widget", "city");
    widgetDiv.setAttribute("data-gyg-partner-id", "KQ9YODF");
    widgetDiv.setAttribute("data-gyg-cmp", campaign);
    container.appendChild(widgetDiv);

    const existingScript = document.querySelector('script[data-gyg-partner-id="KQ9YODF"]');
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement("script");
    script.src = "https://widget.getyourguide" + ".com/dist/pa.umd.production.min.js";
    script.async = true;
    script.defer = true;
    script.setAttribute("data-gyg-partner-id", "KQ9YODF");
    document.body.appendChild(script);
  }, [locationId, localeCode, campaign]);

  return <div ref={containerRef} className="min-h-[320px] w-full" />;
}
