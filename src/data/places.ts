export const THEMES: ReadonlyArray<{ id: ThemeId; label: BilingualText; hint: BilingualText }> = [
  {
    id: "cultura",
    label: { pt: "Cultura", en: "Culture" },
    hint: { pt: "Museus, monumentos e património", en: "Museums, monuments and heritage" },
  },
  {
    id: "natureza",
    label: { pt: "Natureza", en: "Nature" },
    hint: { pt: "Jardins, trilhos e miradouros", en: "Gardens, trails and viewpoints" },
  },
  {
    id: "mercados",
    label: { pt: "Feiras & Mercados", en: "Fairs & Markets" },
    hint: { pt: "Feiras e mercados municipais", en: "Fairs and municipal markets" },
  },
  {
    id: "atividades",
    label: { pt: "Atividades Turísticas", en: "Tourist Activities" },
    hint: { pt: "Tours, barcos e provas", en: "Tours, boats and tastings" },
  },
  {
    id: "comercio",
    label: { pt: "Gastronomia & Comércio Local", en: "Gastronomy & Local Commerce" },
    hint: { pt: "Restaurantes, cafés, lojas e artesanato", en: "Restaurants, cafes, shops and crafts" },
  },
];
