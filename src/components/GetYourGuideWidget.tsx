interface GetYourGuideWidgetProps {
  locationId: string;
  localeCode: string;
  campaign: string;
}

export function GetYourGuideWidget({ locationId, localeCode, campaign }: GetYourGuideWidgetProps) {
  return (
    <div
      key={`${locationId}-${localeCode}`}
      data-gyg-href={"https://widget.getyourguide" + ".com/default/city.frame"}
      data-gyg-location-id={locationId}
      data-gyg-locale-code={localeCode}
      data-gyg-widget="city"
      data-gyg-partner-id="KQ9YODF"
      data-gyg-cmp={campaign}
    />
  );
}
