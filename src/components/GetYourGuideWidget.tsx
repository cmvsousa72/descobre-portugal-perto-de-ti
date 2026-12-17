import { useEffect } from "react";

declare global {
  interface Window {
    gyg?: {
      widgets?: {
        init?: () => void;
      };
    };
  }
}

interface GetYourGuideWidgetProps {
  locationId: string;
  localeCode: string;
  campaign: string;
}

export function GetYourGuideWidget({ locationId, localeCode, campaign }: GetYourGuideWidgetProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.gyg?.widgets?.init?.();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [locationId, localeCode]);

  const frameHref = "https://widget.getyourguide" + ".com/default/city.frame";

  return (
    <div
      key={`${locationId}-${localeCode}`}
      data-gyg-href={frameHref}
      data-gyg-location-id={locationId}
      data-gyg-locale-code={localeCode}
      data-gyg-widget="city"
      data-gyg-partner-id="KQ9YODF"
      data-gyg-cmp={campaign}
    />
  );
}
