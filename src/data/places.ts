import type { BilingualText } from "@/lib/i18n";

export type DistrictId = "porto" | "lisboa" | "algarve" | "alentejo";
export type PlaceType = "free" | "paid";
export type CategoryId = "gardens" | "markets" | "events" | "tours" | "gastronomy";

export interface Place {
  id: string;
  name: BilingualText;
  district: DistrictId;
  municipality: string;
  type: PlaceType;
  category: CategoryId;
  priceFrom?: number;
  featured?: boolean;
  happeningSoon: boolean;
  schedule: BilingualText;
  description: BilingualText;
  address: BilingualText;
  tips: { pt: string[]; en: string[] };
  lat: number;
  lng: number;
  image: string;
  whatsapp?: string;
  website?: string;
}

export const DISTRICTS: ReadonlyArray<{
  id: DistrictId;
  label: BilingualText;
  municipalities: readonly string[];
}> = [
  {
    id: "porto",
    label: { pt: "Porto", en: "Porto" },
    municipalities: ["Porto", "Vila Nova de Gaia", "Matosinhos", "Vila do Conde", "Amarante"],
  },
  {
    id: "lisboa",
    label: { pt: "Lisboa", en: "Lisbon" },
    municipalities: ["Lisboa", "Sintra", "Cascais", "Mafra", "Setúbal"],
  },
  {
    id: "algarve",
    label: { pt: "Algarve", en: "Algarve" },
    municipalities: ["Lagoa", "Albufeira", "Lagos", "Portimão", "Silves", "Loulé", "Faro", "Olhão", "Tavira"],
  },
  {
    id: "alentejo",
    label: { pt: "Alentejo", en: "Alentejo" },
    municipalities: ["Évora", "Reguengos de Monsaraz", "Estremoz", "Elvas", "Beja", "Grândola", "Marvão"],
  },
];

export const CATEGORIES: ReadonlyArray<{ id: CategoryId; label: BilingualText }> = [
  { id: "gardens", label: { pt: "Jardins & Natureza", en: "Gardens & Nature" } },
  { id: "markets", label: { pt: "Feiras & Mercados", en: "Fairs & Markets" } },
  { id: "events", label: { pt: "Eventos & Festas", en: "Events & Festivals" } },
  { id: "tours", label: { pt: "Tours & Barcos", en: "Tours & Boats" } },
  { id: "gastronomy", label: { pt: "Gastronomia & Vinhos", en: "Food & Wine" } },
];

export function getDistrictLabel(districtId: DistrictId): BilingualText {
  return DISTRICTS.find((d) => d.id === districtId)?.label ?? { pt: districtId, en: districtId };
}

export function getCategoryLabel(categoryId: CategoryId): BilingualText {
  return CATEGORIES.find((c) => c.id === categoryId)?.label ?? { pt: categoryId, en: categoryId };
}

export const PLACES: readonly Place[] = [
  // ==================== ALGARVE ====================
  {
    id: "benagil-boat-tour",
    name: {
      pt: "Passeio de Barco às Grutas de Benagil",
      en: "Benagil Sea Caves Boat Tour",
    },
    district: "algarve",
    municipality: "Lagoa",
    type: "paid",
    category: "tours",
    priceFrom: 30,
    featured: true,
    happeningSoon: true,
    schedule: {
      pt: "Partidas diárias • 09:30, 11:30, 14:30 e 16:30",
      en: "Daily departures • 09:30, 11:30, 14:30 & 16:30",
    },
    description: {
      pt: "Explora o Algar de Benagil e os arcos naturais da costa de Lagoa a bordo de embarcação rápida com guia local, passando pela Praia da Marinha e enseadas escondidas.",
      en: "Explore the iconic Benagil sea cave and dramatic limestone arches along the Lagoa coast with a local skipper, passing Marinha Beach and hidden coves.",
    },
    address: {
      pt: "Praia de Benagil / Carvoeiro, Lagoa",
      en: "Benagil Beach / Carvoeiro, Lagoa",
    },
    tips: {
      pt: [
        "Leva um casaco corta-vento leve, mesmo em manhãs de sol.",
        "As partidas da manhã têm mar mais calmo e luz ideal dentro da gruta.",
      ],
      en: [
        "Bring a light windbreaker, even on warm sunny mornings.",
        "Morning departures enjoy calmer swell and softer light inside the cave.",
      ],
    },
    lat: 37.0873,
    lng: -8.4258,
    image: "https://unsplash.com",
    whatsapp: "351910234567",
    website: "https://visitalgarve.pt",
  },
  {
    id: "sete-vales-suspensos-lagoa",
    name: {
      pt: "Trilho dos Sete Vales Suspensos",
      en: "Seven Hanging Valleys Cliff Trail",
    },
    district: "algarve",
    municipality: "Lagoa",
    type: "free",
    category: "gardens",
    happeningSoon: true,
    schedule: {
      pt: "Acesso livre todo o ano • Melhor ao início da manhã ou pôr do sol",
      en: "Open year-round • Best early morning or golden hour",
    },
    description: {
      pt: "Um dos percursos pedestres costeiros mais espetaculares da Europa, ligando a Praia da Marinha à Praia de Vale Centeanes sobre falésias douradas, algares e miradouros naturais.",
      en: "One of Europe's most scenic coastal trails connecting Marinha Beach to Vale Centeanes across golden cliffs, natural sinkholes, and panoramic ocean viewpoints.",
    },
    address: {
      pt: "Praia da Marinha, Caramujeira, Lagoa",
      en: "Marinha Beach, Caramujeira, Lagoa",
    },
    tips: {
      pt: [
        "Usa ténis com boa aderência e leva água; não há cafés a meio do trilho.",
        "Faz a paragem no miradouro sobre o Arco Natural da Praia da Marinha.",
      ],
      en: [
        "Wear grippy sneakers and carry water; there are no kiosks mid-trail.",
        "Stop at the heart-shaped natural rock arch viewpoint near Marinha Beach.",
      ],
    },
    lat: 37.0901,
    lng: -8.4126,
    image: "https://unsplash.com",
  },
  {
    id: "feira-de-silves",
    name: {
      pt: "Feira de Silves & Mercado Tradicional",
      en: "Silves Traditional Fair & Market",
    },
    district: "algarve",
    municipality: "Silves",
    type: "free",
    category: "markets",
    happeningSoon: true,
    schedule: {
      pt: "Todos os sábados de manhã • 07:30 – 13:00",
      en: "Every Saturday morning • 07:30 – 13:00",
    },
    description: {
      pt: "Aos pés do castelo de arenito vermelho, produtores da serra e do barrocal juntam-se junto ao Rio Arade com laranjas de Silves, mel de rosmaninho, figos secos e pão caseiro.",
      en: "Set beneath Silves' red-sandstone castle by the Arade river, local farmers sell famed Silves oranges, wild rosemary honey, figs, sourdough, and ceramics.",
    },
    address: {
      pt: "Junto ao Mercado Municipal e Ponte Romana, Silves",
      en: "Next to Municipal Market & Roman Bridge, Silves",
    },
    tips: {
      pt: [
        "Leva saco reutilizável e algum dinheiro vivo para bancas familiares.",
        "Chega antes das 10:00 para encontrar as melhores laranjas e queijo fresco.",
      ],
      en: [
        "Bring a reusable tote and small cash bills for family-run stalls.",
        "Arrive before 10:00 for the freshest citrus and local goat cheese.",
      ],
    },
    lat: 37.1886,
    lng: -8.4391,
    image: "https://unsplash.com",
  },
  {
    id: "mercado-municipal-loule",
    name: {
      pt: "Mercado Municipal de Loulé",
      en: "Loulé Municipal Market",
    },
    district: "algarve",
    municipality: "Loulé",
    type: "free",
    category: "markets",
    happeningSoon: true,
    schedule: {
      pt: "Segunda a sábado • 07:00 – 15:00 (Mercado de produtores ao sábado)",
      en: "Mon to Sat • 07:00 – 15:00 (Expanded farmers market on Saturdays)",
    },
    description: {
      pt: "O emblemático edifício neo-árabe de 1908 vibra com peixe fresco da costa algarvia, ervas aromáticas, amêndoas torradas e o maior encontro semanal de produtores locais ao sábado.",
      en: "Loulé's iconic 1908 Moorish-revival market hall brims with Atlantic seafood, roasted almonds, spices, and a vibrant Saturday-morning farmers market outside.",
    },
    address: {
      pt: "Praça da República, 8100-270 Loulé",
      en: "Praça da República, 8100-270 Loulé",
    },
    tips: {
      pt: [
        "Ao sábado estaciona na zona sul da vila e sobe 5 minutos a pé.",
        "Não percas as bancas de doçaria de amêndoa e alfarroba no corredor central.",
      ],
      en: [
        "On Saturdays, park on the southern edge of town and walk 5 minutes up.",
        "Look for traditional almond and carob sweets in the central aisle.",
      ],
    },
    lat: 37.1394,
    lng: -8.0235,
    image: "https://unsplash.com",
  },
  {
    id: "ponta-da-piedade-trilho",
    name: {
      pt: "Ponta da Piedade & Passadiços de Lagos",
      en: "Ponta da Piedade Cliff Boardwalks",
    },
    district: "algarve",
    municipality: "Lagos",
    type: "free",
    category: "gardens",
    happeningSoon: false,
    schedule: {
      pt: "Aberto todo o ano • Entrada gratuita",
      en: "Open year-round • Free entry",
    },
    description: {
      pt: "Passadiços de madeira suspensos sobre arcos marinhos e falésias esculpidas pelo Atlântico, com escadaria até à enseada turquesa e miradouros acessíveis a pé desde Lagos.",
      en: "Elevated wooden boardwalks winding above dramatic sea arches and golden limestone cliffs, complete with viewpoints and steps down to a turquoise cove.",
    },
    address: {
      pt: "Estrada da Ponta da Piedade, 8600-544 Lagos",
      en: "Estrada da Ponta da Piedade, 8600-544 Lagos",
    },
    tips: {
      pt: [
        "Calçado confortável é essencial para descer os 182 degraus até à água.",
        "Liga o passeio à Praia do Camilo pelos passadiços costeiros.",
      ],
      en: [
        "Wear sturdy sneakers if you plan to walk the 182 stone steps to the water.",
        "Connect your walk to Praia do Camilo along the wooden coastal boardwalk.",
      ],
    },
    lat: 37.0806,
    lng: -8.6695,
    image: "https://unsplash.com",
  },
  {
    id: "festa-ria-formosa-faro",
    name: {
      pt: "Encontros Culturais na Vila Adentro de Faro",
      en: "Old Town Cultural Evenings & Ria Formosa Sunset",
    },
    district: "algarve",
    municipality: "Faro",
