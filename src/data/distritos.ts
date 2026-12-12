import type { NationalDistrictId, RecursoCategoryId } from "@/data/place-types";
import type { BilingualText } from "@/lib/i18n";

export interface NationalDistrict {
  id: NationalDistrictId;
  label: BilingualText;
  municipalities: readonly string[];
}

/**
 * Os 18 distritos de Portugal Continental e as duas regiões autónomas, com os 308 concelhos.
 * Nomes repetidos nas ilhas levam a ilha ou região entre parênteses, para cada concelho ser único.
 */
export const NATIONAL_DISTRICTS: readonly NationalDistrict[] = [
  {
    id: "aveiro",
    label: { pt: "Aveiro", en: "Aveiro" },
    municipalities: [
      "Águeda", "Albergaria-a-Velha", "Anadia", "Arouca", "Aveiro", "Castelo de Paiva",
      "Espinho", "Estarreja", "Ílhavo", "Mealhada", "Murtosa", "Oliveira de Azeméis",
      "Oliveira do Bairro", "Ovar", "Santa Maria da Feira", "São João da Madeira",
      "Sever do Vouga", "Vagos", "Vale de Cambra",
    ],
  },
  {
    id: "beja",
    label: { pt: "Beja", en: "Beja" },
    municipalities: [
      "Aljustrel", "Almodôvar", "Alvito", "Barrancos", "Beja", "Castro Verde", "Cuba",
      "Ferreira do Alentejo", "Mértola", "Moura", "Odemira", "Ourique", "Serpa", "Vidigueira",
    ],
  },
  {
    id: "braga",
    label: { pt: "Braga", en: "Braga" },
    municipalities: [
      "Amares", "Barcelos", "Braga", "Cabeceiras de Basto", "Celorico de Basto", "Esposende",
      "Fafe", "Guimarães", "Póvoa de Lanhoso", "Terras de Bouro", "Vieira do Minho",
      "Vila Nova de Famalicão", "Vila Verde", "Vizela",
    ],
  },
  {
    id: "braganca",
    label: { pt: "Bragança", en: "Bragança" },
    municipalities: [
      "Alfândega da Fé", "Bragança", "Carrazeda de Ansiães", "Freixo de Espada à Cinta",
      "Macedo de Cavaleiros", "Miranda do Douro", "Mirandela", "Mogadouro", "Torre de Moncorvo",
      "Vila Flor", "Vimioso", "Vinhais",
    ],
  },
  {
    id: "castelo_branco",
    label: { pt: "Castelo Branco", en: "Castelo Branco" },
    municipalities: [
      "Belmonte", "Castelo Branco", "Covilhã", "Fundão", "Idanha-a-Nova", "Oleiros",
      "Penamacor", "Proença-a-Nova", "Sertã", "Vila de Rei", "Vila Velha de Ródão",
    ],
  },
  {
    id: "coimbra",
    label: { pt: "Coimbra", en: "Coimbra" },
    municipalities: [
      "Arganil", "Cantanhede", "Coimbra", "Condeixa-a-Nova", "Figueira da Foz", "Góis",
      "Lousã", "Mira", "Miranda do Corvo", "Montemor-o-Velho", "Oliveira do Hospital",
      "Pampilhosa da Serra", "Penacova", "Penela", "Soure", "Tábua", "Vila Nova de Poiares",
    ],
  },
  {
    id: "evora",
    label: { pt: "Évora", en: "Évora" },
    municipalities: [
      "Alandroal", "Arraiolos", "Borba", "Estremoz", "Évora", "Montemor-o-Novo", "Mora",
      "Mourão", "Portel", "Redondo", "Reguengos de Monsaraz", "Vendas Novas",
      "Viana do Alentejo", "Vila Viçosa",
    ],
  },
  {
    id: "faro",
    label: { pt: "Faro", en: "Faro" },
    municipalities: [
      "Albufeira", "Alcoutim", "Aljezur", "Castro Marim", "Faro", "Lagoa", "Lagos", "Loulé",
      "Monchique", "Olhão", "Portimão", "São Brás de Alportel", "Silves", "Tavira",
      "Vila do Bispo", "Vila Real de Santo António",
    ],
  },
  {
    id: "guarda",
    label: { pt: "Guarda", en: "Guarda" },
    municipalities: [
      "Aguiar da Beira", "Almeida", "Celorico da Beira", "Figueira de Castelo Rodrigo",
      "Fornos de Algodres", "Gouveia", "Guarda", "Manteigas", "Mêda", "Pinhel", "Sabugal",
      "Seia", "Trancoso", "Vila Nova de Foz Côa",
    ],
  },
  {
    id: "leiria",
    label: { pt: "Leiria", en: "Leiria" },
    municipalities: [
      "Alcobaça", "Alvaiázere", "Ansião", "Batalha", "Bombarral", "Caldas da Rainha",
      "Castanheira de Pera", "Figueiró dos Vinhos", "Leiria", "Marinha Grande", "Nazaré",
      "Óbidos", "Pedrógão Grande", "Peniche", "Pombal", "Porto de Mós",
    ],
  },
  {
    id: "lisboa",
    label: { pt: "Lisboa", en: "Lisbon" },
    municipalities: [
      "Alenquer", "Amadora", "Arruda dos Vinhos", "Azambuja", "Cadaval", "Cascais", "Lisboa",
      "Loures", "Lourinhã", "Mafra", "Odivelas", "Oeiras", "Sintra", "Sobral de Monte Agraço",
      "Torres Vedras", "Vila Franca de Xira",
    ],
  },
  {
    id: "portalegre",
    label: { pt: "Portalegre", en: "Portalegre" },
    municipalities: [
      "Alter do Chão", "Arronches", "Avis", "Campo Maior", "Castelo de Vide", "Crato", "Elvas",
      "Fronteira", "Gavião", "Marvão", "Monforte", "Nisa", "Ponte de Sor", "Portalegre", "Sousel",
    ],
  },
  {
    id: "porto",
    label: { pt: "Porto", en: "Porto" },
    municipalities: [
      "Amarante", "Baião", "Felgueiras", "Gondomar", "Lousada", "Maia", "Marco de Canaveses",
      "Matosinhos", "Paços de Ferreira", "Paredes", "Penafiel", "Porto", "Póvoa de Varzim",
      "Santo Tirso", "Trofa", "Valongo", "Vila do Conde", "Vila Nova de Gaia",
    ],
  },
  {
    id: "santarem",
    label: { pt: "Santarém", en: "Santarém" },
    municipalities: [
      "Abrantes", "Alcanena", "Almeirim", "Alpiarça", "Benavente", "Cartaxo", "Chamusca",
      "Constância", "Coruche", "Entroncamento", "Ferreira do Zêzere", "Golegã", "Mação",
      "Ourém", "Rio Maior", "Salvaterra de Magos", "Santarém", "Sardoal", "Tomar",
      "Torres Novas", "Vila Nova da Barquinha",
    ],
  },
  {
    id: "setubal",
    label: { pt: "Setúbal", en: "Setúbal" },
    municipalities: [
      "Alcácer do Sal", "Alcochete", "Almada", "Barreiro", "Grândola", "Moita", "Montijo",
      "Palmela", "Santiago do Cacém", "Seixal", "Sesimbra", "Setúbal", "Sines",
    ],
  },
  {
    id: "viana_do_castelo",
    label: { pt: "Viana do Castelo", en: "Viana do Castelo" },
    municipalities: [
      "Arcos de Valdevez", "Caminha", "Melgaço", "Monção", "Paredes de Coura", "Ponte da Barca",
      "Ponte de Lima", "Valença", "Viana do Castelo", "Vila Nova de Cerveira",
    ],
  },
  {
    id: "vila_real",
    label: { pt: "Vila Real", en: "Vila Real" },
    municipalities: [
      "Alijó", "Boticas", "Chaves", "Mesão Frio", "Mondim de Basto", "Montalegre", "Murça",
      "Peso da Régua", "Ribeira de Pena", "Sabrosa", "Santa Marta de Penaguião", "Valpaços",
      "Vila Pouca de Aguiar", "Vila Real",
    ],
  },
  {
    id: "viseu",
    label: { pt: "Viseu", en: "Viseu" },
    municipalities: [
      "Armamar", "Carregal do Sal", "Castro Daire", "Cinfães", "Lamego", "Mangualde",
      "Moimenta da Beira", "Mortágua", "Nelas", "Oliveira de Frades", "Penalva do Castelo",
      "Penedono", "Resende", "Santa Comba Dão", "São João da Pesqueira", "São Pedro do Sul",
      "Sátão", "Sernancelhe", "Tabuaço", "Tarouca", "Tondela", "Vila Nova de Paiva", "Viseu", "Vouzela",
    ],
  },
  {
    id: "madeira",
    label: { pt: "Madeira", en: "Madeira" },
    municipalities: [
      "Calheta", "Câmara de Lobos", "Funchal", "Machico", "Ponta do Sol", "Porto Moniz",
      "Porto Santo", "Ribeira Brava", "Santa Cruz", "Santana", "São Vicente",
    ],
  },
  {
    id: "acores",
    label: { pt: "Açores", en: "Azores" },
    municipalities: [
      "Angra do Heroísmo", "Calheta (São Jorge)", "Corvo", "Horta", "Lagoa (Açores)",
      "Lajes das Flores", "Lajes do Pico", "Madalena", "Nordeste", "Ponta Delgada", "Povoação",
      "Praia da Vitória", "Ribeira Grande", "Santa Cruz da Graciosa", "Santa Cruz das Flores",
      "São Roque do Pico", "Velas", "Vila do Porto", "Vila Franca do Campo",
    ],
  },
];

/** Other ways a region is written in the database, by normalised key. */
export const DISTRICT_ALIASES: Readonly<Record<string, NationalDistrictId>> = {
  regiao_autonoma_da_madeira: "madeira",
  ilha_da_madeira: "madeira",
  porto_santo: "madeira",
  regiao_autonoma_dos_acores: "acores",
  azores: "acores",
};

/** Island municipalities that share their name with another one, by region. */
const HOMONYMS: Partial<Record<string, Readonly<Record<string, string>>>> = {
  acores: { Lagoa: "Lagoa (Açores)", Calheta: "Calheta (São Jorge)" },
};

/** The municipality name used across the site, so a row saved as "Lagoa" in Açores is not Lagoa in Faro. */
export function canonicalMunicipality(district: string, municipality: string): string {
  return HOMONYMS[district]?.[municipality.trim()] ?? municipality;
}

export type MapFrameId = "continente" | "madeira" | "acores";

/** Map framings: label and the south-west / north-east corners that show the whole territory. */
export const MAP_FRAMES: ReadonlyArray<{
  id: MapFrameId;
  label: BilingualText;
  bounds: readonly [readonly [number, number], readonly [number, number]];
}> = [
  { id: "continente", label: { pt: "Continente", en: "Mainland" }, bounds: [[36.9, -9.6], [42.2, -6.1]] },
  { id: "madeira", label: { pt: "Madeira", en: "Madeira" }, bounds: [[32.38, -17.3], [33.15, -16.25]] },
  { id: "acores", label: { pt: "Açores", en: "Azores" }, bounds: [[36.9, -31.3], [39.75, -25.0]] },
];

/** The archipelago framing for a region filter, or null for the mainland and "all". */
export function getMapFrameForDistrict(district: string): MapFrameId | null {
  return district === "madeira" || district === "acores" ? district : null;
}

export const RECURSO_CATEGORIES: ReadonlyArray<{
  id: RecursoCategoryId;
  label: BilingualText;
}> = [
  { id: "passadicos", label: { pt: "Passadiços & Trilhos", en: "Boardwalks & Trails" } },
  { id: "museus", label: { pt: "Museus", en: "Museums" } },
  { id: "jardins", label: { pt: "Jardins & Natureza", en: "Gardens & Nature" } },
  { id: "mercados_feiras", label: { pt: "Feiras & Mercados", en: "Fairs & Markets" } },
  { id: "parques_tematicos", label: { pt: "Parques Temáticos", en: "Theme Parks" } },
  { id: "zoos_aquarios", label: { pt: "Zoos & Aquários", en: "Zoos & Aquariums" } },
  { id: "parques_aquaticos", label: { pt: "Parques Aquáticos & Piscinas", en: "Water Parks & Pools" } },
  { id: "praias", label: { pt: "Praias", en: "Beaches" } },
  { id: "parques_infantis", label: { pt: "Parques Infantis", en: "Playgrounds" } },
  { id: "quintas_pedagogicas", label: { pt: "Quintas Pedagógicas", en: "Educational Farms" } },
  { id: "monumentos", label: { pt: "Monumentos", en: "Monuments" } },
  { id: "miradouros", label: { pt: "Miradouros", en: "Viewpoints" } },
];

/** Sub-types of monuments and viewpoints: the card badge and the key of the photo bank. */
export const SUBTYPE_LABELS: Readonly<Record<"monumentos" | "miradouros", Readonly<Record<string, BilingualText>>>> = {
  monumentos: {
    castelos: { pt: "Castelo", en: "Castle" },
    palacios: { pt: "Palácio", en: "Palace" },
    mosteiros_igrejas: { pt: "Mosteiro / Igreja", en: "Monastery / Church" },
    fortalezas: { pt: "Fortaleza", en: "Fortress" },
    sitios_arqueologicos: { pt: "Sítio Arqueológico", en: "Archaeological Site" },
  },
  miradouros: {
    costeiro_mar: { pt: "Costeiro / Mar", en: "Coast / Sea" },
    serra_montanha: { pt: "Serra / Montanha", en: "Mountain Range" },
    rio_vale: { pt: "Rio / Vale", en: "River / Valley" },
    urbano_historico: { pt: "Urbano / Histórico", en: "Urban / Historic" },
    ilha_vulcanico: { pt: "Ilha / Vulcânico", en: "Island / Volcanic" },
  },
};

/** "Parques & Crianças": categories filed under the family quick filter. */
export const KIDS_CATEGORIES: readonly RecursoCategoryId[] = [
  "parques_tematicos",
  "zoos_aquarios",
  "parques_aquaticos",
  "praias",
  "parques_infantis",
  "quintas_pedagogicas",
];

/** Attractions that take the whole day in a generated plan. */
export const FULL_DAY_CATEGORIES: readonly RecursoCategoryId[] = [
  "parques_tematicos",
  "zoos_aquarios",
  "parques_aquaticos",
];

/** Open-air public spaces with no ticket office: no published price means free access. */
export const OPEN_ACCESS_CATEGORIES: readonly RecursoCategoryId[] = [
  "passadicos",
  "jardins",
  "mercados_feiras",
  "praias",
  "parques_infantis",
  "miradouros",
];

/** Other spellings of a category accepted from the database. */
export const RECURSO_CATEGORY_ALIASES: Readonly<Record<string, RecursoCategoryId>> = {
  parque_tematico: "parques_tematicos",
  zoo: "zoos_aquarios",
  zoos: "zoos_aquarios",
  aquarios: "zoos_aquarios",
  zoos_e_aquarios: "zoos_aquarios",
  parque_aquatico: "parques_aquaticos",
  piscinas: "parques_aquaticos",
  parques_aquaticos_piscinas: "parques_aquaticos",
  parques_aquaticos_e_piscinas: "parques_aquaticos",
  praia: "praias",
  praias_fluviais: "praias",
  parque_infantil: "parques_infantis",
  quinta_pedagogica: "quintas_pedagogicas",
  monumento: "monumentos",
  castelo: "monumentos",
  castelos: "monumentos",
  patrimonio: "monumentos",
  miradouro: "miradouros",
};

export function getNationalDistrictForMunicipality(
  municipality: string,
): NationalDistrictId | undefined {
  return NATIONAL_DISTRICTS.find((district) => district.municipalities.includes(municipality))?.id;
}
