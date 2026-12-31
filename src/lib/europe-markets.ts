// Provisional market configuration; not connected to production routes or data.
export const europeMarkets = [
  { code: "ES", slug: "es", locale: "es-ES", currency: "EUR", name: "España" },
  { code: "FR", slug: "fr", locale: "fr-FR", currency: "EUR", name: "France" },
  { code: "IT", slug: "it", locale: "it-IT", currency: "EUR", name: "Italia" },
  { code: "DE", slug: "de", locale: "de-DE", currency: "EUR", name: "Deutschland" },
] as const;
export type EuropeMarket = (typeof europeMarkets)[number];
export type EuropeCountryCode = EuropeMarket["code"];
export const supportedLanguages = ["es", "fr", "it", "de", "en", "pt"] as const;
export function getEuropeMarket(code: string): EuropeMarket | undefined {
  return europeMarkets.find((market) => market.code === code.toUpperCase());
}
