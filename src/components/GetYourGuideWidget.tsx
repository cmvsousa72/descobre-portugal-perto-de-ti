import { useEffect } from "react";

interface GetYourGuideWidgetProps {
  locationId: string;
  localeCode: string;
  campaign: string;
}

export function GetYourGuideWidget({ locationId, localeCode, campaign }: GetYourGuideWidgetProps) {
  useEffect(() => {
    const id = "gyg-widget-loader";
    document.getElementById(id)?.remove();
    const script = document.createElement("script");
    script.id = id;
    script.src = "https://getyourguide.com";
    script.async = true;
    document.body.appendChild(script);
  }, [locationId, localeCode, campaign]);

  const html = `<div data-gyg-href="https://widget.getyourguide.com/default/city.frame" data-gyg-location-id="${locationId}" data-gyg-locale-code="${localeCode}" data-gyg-widget="city" data-gyg-partner-id="KQ9YODF" data-gyg-cmp="${campaign}" data-gyg-number-of-items="9"></div>`;

  return <div key={`${locationId}-${localeCode}`} className="w-full" dangerouslySetInnerHTML={{ __html: html }} />;
}
