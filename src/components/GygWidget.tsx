interface GygWidgetProps {
  query: string;
  cmp?: string;
  items?: number;
}

export function GygWidget({ query, cmp = "portugal365-home", items = 3 }: GygWidgetProps) {
  const host = ["widget", "getyourguide", "com"].join(".");
  const scriptSrc = `https://${host}/dist/pa.umd.production.min.js`;
  const trimmed = query.trim();
  const contextualQuery =
    !trimmed || trimmed.toLowerCase() === "portugal"
      ? "Algarve, Portugal"
      : trimmed.toLowerCase().includes("portugal")
        ? trimmed
        : `${trimmed}, Portugal`;
  const cleanQuery = contextualQuery.replace(/"/g, "&quot;");

  const srcDoc = `<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { margin: 0; padding: 0; background: transparent; font-family: system-ui, -apple-system, sans-serif; }
  </style>
</head>
<body>
  <div
    data-gyg-widget="activities"
    data-gyg-partner-id="KQ9YODF"
    data-gyg-locale-code="pt-PT"
    data-gyg-currency="EUR"
    data-gyg-number-of-items="${items}"
    data-gyg-cmp="${cmp}"
    data-gyg-q="${cleanQuery}"
  ></div>
  <script async defer src="${scriptSrc}" data-gyg-partner-id="KQ9YODF"></script>
</body>
</html>`;

  return (
    <iframe
      key={`${cleanQuery}-${items}`}
      srcDoc={srcDoc}
      title={`Atividades GetYourGuide em ${contextualQuery}`}
      className="h-[430px] w-full border-0 bg-transparent"
      loading="lazy"
    />
  );
}
