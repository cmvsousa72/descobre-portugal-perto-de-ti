import { useEffect } from "react";

interface GetYourGuideWidgetProps {
  locationId: string;
  localeCode: string;
  campaign: string;
}

export function GetYourGuideWidget({ locationId, localeCode, campaign }: GetYourGuideWidgetProps) {
  useEffect(() => {
    const widgetScriptUrl = "https://widget.getyourguide" + ".com/pw/latest/client-loader/widget.js";
    const existing = document.querySelector(`script[src="${widgetScriptUrl}"]`);
    if (existing) {
      existing.remove();
    }
    const script = document.createElement("script");
    script.src = widgetScriptUrl;
    script.async = true;
    document.body.appendChild(script);
  }, [locationId, localeCode, campaign]);

  return (
    <div
      key={`${locationId}-${localeCode}`}
      data-gyg-href={"https://widget.getyourguide" + ".com/default/city.frame"}
      data-gyg-location-id={locationId}
      data-gyg-locale-code={localeCode}
      data-gyg-widget="city"
      data-gyg-partner-id="KQ9YODF"
      data-gyg-cmp={campaign}
      data-gyg-number-of-items="6"
    />
  );
}
