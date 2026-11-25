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
    image: "https://images.unsplash.com/photo-1764077299247-bcf2cc7e4539?auto=format&fit=crop&w=900&q=80",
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
    image: "https://images.unsplash.com/photo-1508054850129-e74a603b18b9?auto=format&fit=crop&w=900&q=80",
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
    image: "https://images.unsplash.com/photo-1629245476290-df54ace878fb?auto=format&fit=crop&w=900&q=80",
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
    image: "https://images.unsplash.com/photo-1673530967119-c175760dc9db?auto=format&fit=crop&w=900&q=80",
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
    image: "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "festa-ria-formosa-faro",
    name: {
      pt: "Encontros Culturais na Vila Adentro de Faro",
      en: "Old Town Cultural Evenings & Ria Formosa Sunset",
    },
    district: "algarve",
    municipality: "Faro",
    type: "free",
    category: "events",
    happeningSoon: true,
    schedule: {
      pt: "Este fim de semana • Sábado e domingo, 17:30 – 22:30",
      en: "This weekend • Saturday & Sunday, 17:30 – 22:30",
    },
    description: {
      pt: "Concertos acústicos gratuitos, artesanato algarvio e exposições ao ar livre dentro das muralhas históricas de Faro, com vista aberta sobre os canais da Ria Formosa.",
      en: "Free open-air acoustic concerts, Algarvian craft stalls, and outdoor exhibitions inside Faro's walled Old Town overlooking the Ria Formosa lagoon.",
    },
    address: {
      pt: "Largo da Sé, Vila Adentro, 8000-138 Faro",
      en: "Largo da Sé, Vila Adentro, 8000-138 Faro",
    },
    tips: {
      pt: [
        "Entra pelo Arco da Vila ao final da tarde para ver as cegonhas nos ninhos sobre a muralha.",
        "Combina o evento com um passeio junto à doca de recreio de Faro.",
      ],
      en: [
        "Enter through Arco da Vila before dusk to spot white storks nesting on the stone arch.",
        "Pair the evening with a stroll along Faro's marina boardwalk.",
      ],
    },
    lat: 37.0132,
    lng: -7.9347,
    image: "https://images.unsplash.com/photo-1590941761838-60179f0ed248?auto=format&fit=crop&w=900&q=80",
  },

  // ==================== PORTO ====================
  {
    id: "gaia-port-wine-tasting",
    name: {
      pt: "Prova de Vinhos do Porto em Caves Históricas",
      en: "Port Wine Tasting in Historic Cellars",
    },
    district: "porto",
    municipality: "Vila Nova de Gaia",
    type: "paid",
    category: "gastronomy",
    priceFrom: 24,
    featured: true,
    happeningSoon: true,
    schedule: {
      pt: "Todos os dias • Visitas guiadas de hora a hora (10:00 – 18:00)",
      en: "Daily • Guided cellar visits every hour (10:00 – 18:00)",
    },
    description: {
      pt: "Descobre séculos de tradição vinícola nas caves centenárias da margem sul do Douro. Inclui visita entre balseiros de carvalho e prova comentada de 3 vinhos.",
      en: "Explore centuries of winemaking heritage in Vila Nova de Gaia's historic lodges. Includes a guided walk among oak casks and a seated tasting of three Port wines.",
    },
    address: {
      pt: "Cais de Gaia, Rua do Choupelo, Vila Nova de Gaia",
      en: "Cais de Gaia, Rua do Choupelo, Vila Nova de Gaia",
    },
    tips: {
      pt: [
        "Atravessa o tabuleiro superior da Ponte Luís I a pé antes de descer ao cais.",
        "Reserva o horário das 17:00 para terminar a prova com vista de pôr do sol sobre a Ribeira.",
      ],
      en: [
        "Walk across the upper deck of Luís I Bridge for views before heading down to the cellars.",
        "Book the 17:00 slot to finish your tasting as sunset hits the Ribeira skyline.",
      ],
    },
    lat: 41.1368,
    lng: -8.6138,
    image: "https://images.unsplash.com/photo-1714658588658-e0d5f4454f96?auto=format&fit=crop&w=900&q=80",
    whatsapp: "351910345678",
    website: "https://www.visitportoandnorth.travel",
  },
  {
    id: "jardins-palacio-cristal",
    name: {
      pt: "Jardins do Palácio de Cristal",
      en: "Crystal Palace Gardens",
    },
    district: "porto",
    municipality: "Porto",
    type: "free",
    category: "gardens",
    happeningSoon: true,
    schedule: {
      pt: "Todos os dias • 08:00 – 21:00 (Entrada livre)",
      en: "Daily • 08:00 – 21:00 (Free entry)",
    },
    description: {
      pt: "Jardins românticos do século XIX com miradouros panorâmicos sobre a foz do Douro, fontes, árvores centenárias e pavões à solta pelos trilhos sombreados.",
      en: "Nineteenth-century romantic terraced gardens offering sweeping views over the Douro estuary, shaded camellia paths, fountains, and roaming peacocks.",
    },
    address: {
      pt: "Rua de Dom Manuel II, 4050-346 Porto",
      en: "Rua de Dom Manuel II, 4050-346 Porto",
    },
    tips: {
      pt: [
        "Segue até ao Miradouro da Capela para a vista mais tranquila sobre o rio.",
        "Perfeito para piquenique ao final da tarde; há bebedouros e cafés junto à entrada.",
      ],
      en: [
        "Walk down to the lower western terrace for the quietest panoramic view of the river.",
        "Great for a late-afternoon picnic with shaded lawns and kiosks nearby.",
      ],
    },
    lat: 41.1483,
    lng: -8.6256,
    image: "https://images.unsplash.com/photo-1733596104045-acebdabccfbf?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "feira-da-vandoma",
    name: {
      pt: "Feira da Vandoma",
      en: "Vandoma Flea Market",
    },
    district: "porto",
    municipality: "Porto",
    type: "free",
    category: "markets",
    happeningSoon: true,
    schedule: {
      pt: "Todos os sábados de manhã • 08:00 – 13:00",
      en: "Every Saturday morning • 08:00 – 13:00",
    },
    description: {
      pt: "A feira da ladra mais autêntica do Porto: discos de vinil, azulejos antigos, ferramentas vintage, livros raros e conversas genuínas com colecionadores portuenses.",
      en: "Porto's most authentic open-air flea market: vintage vinyl records, antique ceramics, old books, collectibles, and lively neighborhood banter.",
    },
    address: {
      pt: "Avenida 25 de Abril, Campanhã, Porto",
      en: "Avenida 25 de Abril, Campanhã, Porto",
    },
    tips: {
      pt: [
        "Vai de Metro até à estação Nasoni ou Nau Vitória (Linha F) — fica a 3 minutos a pé.",
        "As melhores peças aparecem entre as 08:00 e as 10:00.",
      ],
      en: [
        "Take Metro Line F to Nasoni or Nau Vitória — a 3-minute walk away.",
        "Early birds between 08:00 and 10:00 find the best vintage gems.",
      ],
    },
    lat: 41.1619,
    lng: -8.5829,
    image: "https://images.unsplash.com/photo-1602426762942-6d43cf6ebd11?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "aula-surf-matosinhos",
    name: {
      pt: "Aula de Surf na Praia de Matosinhos",
      en: "Beginner Surf Lesson at Matosinhos Beach",
    },
    district: "porto",
    municipality: "Matosinhos",
    type: "paid",
    category: "tours",
    priceFrom: 30,
    happeningSoon: true,
    schedule: {
      pt: "Todos os dias • Sessões às 10:00 e às 15:00 (2h com equipamento)",
      en: "Daily • Sessions at 10:00 & 15:00 (2h with wetsuit & board)",
    },
    description: {
      pt: "Aprende a apanhar as primeiras ondas numa das praias mais seguras e consistentes do Norte de Portugal. Inclui prancha, fato térmico, seguro e instrutores certificados.",
      en: "Catch your first Atlantic waves on one of northern Portugal's safest sandy beach breaks. Includes surfboard, full wetsuit, insurance, and certified local coaches.",
    },
    address: {
      pt: "Avenida General Norton de Matos, Praia de Matosinhos",
      en: "Avenida General Norton de Matos, Matosinhos Beach",
    },
    tips: {
      pt: [
        "Traz apenas fato de banho, toalha e protetor solar resistente à água.",
        "Depois da aula, aproveita os restaurantes de peixe grelhado na Rua Heróis de França.",
      ],
      en: [
        "Just bring swimwear, a towel, and water-resistant sunscreen.",
        "Grab grilled sardines on Rua Heróis de França right after your session.",
      ],
    },
    lat: 41.1763,
    lng: -8.6908,
    image: "https://images.unsplash.com/photo-1508054850129-e74a603b18b9?auto=format&fit=crop&w=900&q=80",
    whatsapp: "351910567890",
    website: "https://www.visitportoandnorth.travel",
  },
  {
    id: "cruzeiro-seis-pontes-douro",
    name: {
      pt: "Cruzeiro das Seis Pontes em Barco Rabelo",
      en: "Six Bridges Cruise by Traditional Rabelo Boat",
    },
    district: "porto",
    municipality: "Porto",
    type: "paid",
    category: "tours",
    priceFrom: 18,
    happeningSoon: false,
    schedule: {
      pt: "Todos os dias • Partidas a cada 30 min (10:00 – 17:30)",
      en: "Daily • Departures every 30 min (10:00 – 17:30)",
    },
    description: {
      pt: "Um percurso de 50 minutos pelo Rio Douro em embarcação inspirada nos antigos barcos rabelos, passando sob as seis pontes históricas entre o Porto e Vila Nova de Gaia.",
      en: "A classic 50-minute Douro river voyage aboard a traditional rabelo-style vessel gliding beneath all six historic bridges connecting Porto and Gaia.",
    },
    address: {
      pt: "Cais da Estiva, Ribeira, 4050-080 Porto",
      en: "Cais da Estiva, Ribeira, 4050-080 Porto",
    },
    tips: {
      pt: [
        "Escolhe o lado direito no embarque para melhores fotos da fachada da Ribeira.",
        "As saídas a partir das 16:00 têm luz dourada sobre a Ponte Maria Pia.",
      ],
      en: [
        "Sit on the starboard side when boarding for prime Ribeira facades.",
        "Departures after 16:00 catch warm golden light across the arches.",
      ],
    },
    lat: 41.1404,
    lng: -8.6131,
    image: "https://images.unsplash.com/photo-1678364496064-1dbdd08056b0?auto=format&fit=crop&w=900&q=80",
    whatsapp: "351910678901",
    website: "https://www.visitportoandnorth.travel",
  },

  // ==================== LISBOA ====================
  {
    id: "tejo-sunset-sailboat",
    name: {
      pt: "Veleiro ao Pôr do Sol no Rio Tejo",
      en: "Sunset Sailboat Cruise on the Tagus",
    },
    district: "lisboa",
    municipality: "Lisboa",
    type: "paid",
    category: "tours",
    priceFrom: 42,
    featured: true,
    happeningSoon: true,
    schedule: {
      pt: "Quinta a domingo • 2 horas antes do pôr do sol",
      en: "Thu to Sun • 2 hours before sunset",
    },
    description: {
      pt: "Embarca num veleiro confortável na Doca de Santo Amaro e navega sob a Ponte 25 de Abril, passando pelo Padrão dos Descobrimentos, Torre de Belém e Praça do Comércio.",
      en: "Board a classic sailboat at Doca de Santo Amaro and glide past the 25 de Abril Bridge, Belém Tower, and Praça do Comércio with a welcome glass of Portuguese wine.",
    },
    address: {
      pt: "Doca de Santo Amaro, Portão 3, Alcântara, Lisboa",
      en: "Doca de Santo Amaro, Gate 3, Alcântara, Lisbon",
    },
    tips: {
      pt: [
        "Usa calçado com sola clara ou antiderrapante para andar no convés.",
        "Chega 15 minutos antes para escolher lugar à proa.",
      ],
      en: [
        "Wear soft-soled shoes for comfortable footing on deck.",
        "Arrive 15 minutes early to grab a bow seat for sunset photos.",
      ],
    },
    lat: 38.6989,
    lng: -9.1778,
    image: "https://images.unsplash.com/photo-1603788911909-f04a959b297d?auto=format&fit=crop&w=900&q=80",
    whatsapp: "351910456789",
    website: "https://www.visitlisboa.com",
  },
  {
    id: "miradouro-santa-luzia",
    name: {
      pt: "Miradouro de Santa Luzia",
      en: "Santa Luzia Viewpoint",
    },
    district: "lisboa",
    municipality: "Lisboa",
    type: "free",
    category: "gardens",
    happeningSoon: true,
    schedule: {
      pt: "Acesso livre 24h • Músicos de rua ao fim de semana",
      en: "Open 24h free • Live street musicians on weekends",
    },
    description: {
      pt: "Um dos terraços mais fotogénicos de Lisboa, emoldurado por pérgolas de buganvílias, painéis de azulejos históricos e uma vista inesquecível sobre os telhados de Alfama e o Tejo.",
      en: "One of Lisbon's most scenic terraces, framed by bougainvillea pergolas, hand-painted blue tiles, and sweeping views across Alfama rooftops and the Tagus river.",
    },
    address: {
      pt: "Largo Santa Luzia, Alfama, 1100-487 Lisboa",
      en: "Largo Santa Luzia, Alfama, 1100-487 Lisbon",
    },
    tips: {
      pt: [
        "Visita antes das 09:30 para fotografar os azulejos sem multidões.",
        "Desce depois pelas escadinhas de São Miguel para explorar Alfama a pé.",
      ],
      en: [
        "Visit before 09:30 to photograph the tiled colonnade without crowds.",
        "Continue downhill through Alfama's stairways right after your stop.",
      ],
    },
    lat: 38.7117,
    lng: -9.1304,
    image: "https://images.unsplash.com/photo-1640810223685-c90c84726df5?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "parque-marechal-carmona",
    name: {
      pt: "Parque Marechal Carmona",
      en: "Marechal Carmona Park",
    },
    district: "lisboa",
    municipality: "Cascais",
    type: "free",
    category: "gardens",
    happeningSoon: true,
    schedule: {
      pt: "Todos os dias • 08:30 – 19:45 (Entrada gratuita)",
      en: "Daily • 08:30 – 19:45 (Free entry)",
    },
    description: {
      pt: "Oásis verde no coração de Cascais com grandes relvados sombreados, lago de patos, parque infantil, pavões e trilhos que ligam diretamente à baía.",
      en: "A lush green oasis in central Cascais with shaded lawns, duck ponds, a family playground, free-roaming peacocks, and paths leading right to the bay.",
    },
    address: {
      pt: "Praça Dom Luís I, 2750-319 Cascais",
      en: "Praça Dom Luís I, 2750-319 Cascais",
    },
    tips: {
      pt: [
        "Ideal para famílias com crianças ou para descansar à sombra depois da praia.",
        "A biblioteca infantil dentro do parque costuma ter horas do conto ao sábado.",
      ],
      en: [
        "Ideal for families or a cool shaded break after walking the Cascais seafront.",
        "Check the small park kiosk for fresh lemonade and coffee.",
      ],
    },
    lat: 38.6931,
    lng: -9.4222,
    image: "https://images.unsplash.com/photo-1576851932540-c6fe66d1e5e0?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "noites-fado-alfama",
    name: {
      pt: "Festas de Bairro & Música ao Vivo em Alfama",
      en: "Alfama Street Gatherings & Open-Air Fado",
    },
    district: "lisboa",
    municipality: "Lisboa",
    type: "free",
    category: "events",
    happeningSoon: true,
    schedule: {
      pt: "Sextas e sábados à noite • 19:30 – 23:00",
      en: "Friday & Saturday evenings • 19:30 – 23:00",
    },
    description: {
      pt: "Arraiais comunitários nos largos de Alfama com guitarra portuguesa, vozes de fado vadio ao ar livre, marchas e convívio entre moradores e viajantes.",
      en: "Lively neighborhood squares in Alfama come alive with open-air Portuguese guitar, spontaneous fado singing, and warm local hospitality.",
    },
    address: {
      pt: "Largo de São Miguel, Alfama, Lisboa",
      en: "Largo de São Miguel, Alfama, Lisbon",
    },
    tips: {
      pt: [
        "Guarda silêncio respeitoso durante as canções de fado nas pequenas praças.",
        "Vai de metro até Santa Apolónia ou elétrico 28 até às Portas do Sol.",
      ],
      en: [
        "Keep conversation hushed whenever a fado singer starts performing.",
        "Reach Alfama easily via Santa Apolónia Metro or Tram 28 to Portas do Sol.",
      ],
    },
    lat: 38.7111,
    lng: -9.1286,
    image: "https://images.unsplash.com/photo-1773489425197-4ab5f8375058?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "rota-doces-sintra",
    name: {
      pt: "Rota de Travesseiros, Queijadas & Vinho de Colares",
      en: "Sintra Pastries & Colares Wine Walking Tasting",
    },
    district: "lisboa",
    municipality: "Sintra",
    type: "paid",
    category: "gastronomy",
    priceFrom: 28,
    happeningSoon: false,
    schedule: {
      pt: "Quarta a domingo • 11:00 e 15:30 (2h30 com guia local)",
      en: "Wed to Sun • 11:00 & 15:30 (2.5h local guided walk)",
    },
    description: {
      pt: "Caminhada gastronómica pelo centro histórico de Sintra com paragens em pastelarias centenárias para provar travesseiros quentes, queijadas artesanais e vinho de Colares.",
      en: "A small-group tasting walk through Sintra's historic center visiting century-old bakeries for warm travesseiros, queijadas, and rare sandy-soil Colares wine.",
    },
    address: {
      pt: "Praça da República, Vila de Sintra",
      en: "Praça da República, Sintra Historic Center",
    },
    tips: {
      pt: [
        "Apanha o comboio na estação do Rossio (40 min) para evitar trânsito na vila.",
        "Avisa previamente sobre alergias a amêndoa ou glúten.",
      ],
      en: [
        "Take the direct train from Rossio Station (40 min) to skip Sintra traffic.",
        "Let your host know in advance about nut or gluten preferences.",
      ],
    },
    lat: 38.7979,
    lng: -9.3906,
    image: "https://images.unsplash.com/photo-1561405387-c791112f49e5?auto=format&fit=crop&w=900&q=80",
    whatsapp: "351910789012",
    website: "https://www.visitlisboa.com",
  },

  // ==================== ALENTEJO ====================
  {
    id: "templo-romano-jardim-diana-evora",
    name: {
      pt: "Templo Romano & Jardim de Diana em Évora",
      en: "Roman Temple & Diana Garden in Évora",
    },
    district: "alentejo",
    municipality: "Évora",
    type: "free",
    category: "gardens",
    happeningSoon: true,
    schedule: {
      pt: "Acesso livre 24h • Luz dourada ao final da tarde",
      en: "Open 24h free • Golden light in late afternoon",
    },
    description: {
      pt: "No ponto mais alto da cidade Património Mundial, passeia entre as colunas coríntias do século I e descansa no Jardim de Diana com vista ampla sobre a planície alentejana.",
      en: "At the highest point of UNESCO-listed Évora, stroll beside first-century Corinthian columns and unwind in Diana Garden overlooking the sunlit Alentejo plains.",
    },
    address: {
      pt: "Largo do Conde de Vila Flor, 7000-804 Évora",
      en: "Largo do Conde de Vila Flor, 7000-804 Évora",
    },
    tips: {
      pt: [
        "Visita ao entardecer quando a iluminação realça o granito e o mármore do templo.",
        "O quiosque do Jardim de Diana tem esplanada tranquila com vista para o aqueduto.",
      ],
      en: [
        "Visit at dusk when warm uplighting highlights the temple's granite and marble.",
        "Grab a seat at the Diana Garden terrace kiosk for sweeping views.",
      ],
    },
    lat: 38.5726,
    lng: -7.9073,
    image: "https://images.unsplash.com/photo-1550324446-b1d3971d26af?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "mercado-tradicional-estremoz",
    name: {
      pt: "Mercado Tradicional & Feira de Velharias de Estremoz",
      en: "Estremoz Saturday Market & Antiques Fair",
    },
    district: "alentejo",
    municipality: "Estremoz",
    type: "free",
    category: "markets",
    happeningSoon: true,
    schedule: {
      pt: "Todos os sábados de manhã • 08:00 – 13:30",
      en: "Every Saturday morning • 08:00 – 13:30",
    },
    description: {
      pt: "Um dos mercados mais emblemáticos do Alentejo, no Rossio Marquês de Pombal: queijos de ovelha, enchidos artesanais, bonecos de barro de Estremoz e antiguidades locais.",
      en: "One of the Alentejo's most vibrant weekly markets in Rossio Marquês de Pombal, featuring sheep cheeses, artisanal charcuterie, UNESCO-recognized clay figurines, and antiques.",
    },
    address: {
      pt: "Rossio Marquês de Pombal, 7100-513 Estremoz",
      en: "Rossio Marquês de Pombal, 7100-513 Estremoz",
    },
    tips: {
      pt: [
        "Chega cedo para provar queijo fresco e pão alentejano ainda morno.",
        "Aproveita para subir depois ao castelo e à Torre das Três Coroas.",
      ],
      en: [
        "Arrive early for warm Alentejo bread and fresh farmstead cheese.",
        "Walk up to Estremoz Castle and its marble keep right after the market.",
      ],
    },
    lat: 38.8427,
    lng: -7.5881,
    image: "https://images.unsplash.com/photo-1673530967119-c175760dc9db?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "enoturismo-monsaraz-alqueva",
    name: {
      pt: "Prova de Vinhos de Talha & Pôr do Sol em Monsaraz",
      en: "Amphora Wine Tasting & Sunset in Monsaraz",
    },
    district: "alentejo",
    municipality: "Reguengos de Monsaraz",
    type: "paid",
    category: "gastronomy",
    priceFrom: 26,
    happeningSoon: true,
    schedule: {
      pt: "Quarta a domingo • 11:00 e 16:30 (1h30 com produtor local)",
      en: "Wed to Sun • 11:00 & 16:30 (1.5h hosted by local winemaker)",
    },
    description: {
      pt: "Visita uma adega familiar junto ao Grande Lago Alqueva com prova de vinhos alentejanos fermentados em talhas de barro, acompanhados por azeite virgem extra e queijos regionais.",
      en: "Visit a family winery near Lake Alqueva for a guided tasting of traditional clay-amphora Alentejo wines paired with estate olive oil and cured sheep cheeses.",
    },
    address: {
      pt: "Estrada de Monsaraz, Reguengos de Monsaraz",
      en: "Estrada de Monsaraz, Reguengos de Monsaraz",
    },
    tips: {
      pt: [
        "Fica até ao anoitecer na vila medieval de Monsaraz — faz parte da Reserva Dark Sky Alqueva.",
        "Marca com antecedência ao fim de semana para garantir prova na adega das talhas.",
      ],
      en: [
        "Stay past sunset in medieval Monsaraz — it sits inside the Dark Sky Alqueva Reserve.",
        "Book ahead on weekends to guarantee a seated tasting in the amphora room.",
      ],
    },
    lat: 38.4431,
    lng: -7.3806,
    image: "https://images.unsplash.com/photo-1714658588658-e0d5f4454f96?auto=format&fit=crop&w=900&q=80",
    whatsapp: "351910890123",
    website: "https://www.visitalentejo.pt",
  },
];
