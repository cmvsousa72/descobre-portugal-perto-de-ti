function bilingual(
  ptVal: string,
  enVal?: string | null,
  frVal?: string | null,
  esVal?: string | null,
  deVal?: string | null,
): { pt: string; en: string; fr?: string; es?: string; de?: string } {
  return {
    pt: ptVal,
    en: enVal || ptVal,
    ...(frVal ? { fr: frVal } : {}),
    ...(esVal ? { es: esVal } : {}),
    ...(deVal ? { de: deVal } : {}),
  };
}

export function formatRecursoDuration(minutes: number): { pt: string; en: string } {
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
  if (safeMinutes === 0) return { pt: "—", en: "—" };
  const hours = Math.floor(safeMinutes / 60);
  const remainder = safeMinutes % 60;
  const value = hours
    ? remainder
      ? `${hours}h${String(remainder).padStart(2, "0")}`
      : `${hours}h`
    : `${remainder} min`;
  return { pt: value, en: value };
}

function normalizeDifficulty(value: string | null): DifficultyLevel {
  const normalized = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  if (normalized === "facil" || normalized === "easy") return "easy";
  if (["moderado", "moderada", "moderate"].includes(normalized)) return "moderate";
  if (["dificil", "exigente", "challenging", "hard"].includes(normalized)) return "challenging";
  return "unspecified";
}

function validOpenDays(days: number[] | null): readonly DayOfWeek[] {
  return (days ?? []).filter((day): day is DayOfWeek => Number.isInteger(day) && day >= 0 && day <= 6);
}

/** Monuments and viewpoints come from their own tables, so they carry their own prefix. */
export function getRecursoPlaceId(row: Pick<RecursoTuristicoRow, "slug" | "categoria">): string {
  if (row.categoria === "monumentos") return `monumento:${row.slug}`;
  if (row.categoria === "miradouros") return `miradouro:${row.slug}`;
  return `recurso:${row.slug}`;
}

export function mapRecursoTuristicoToPlace(row: RecursoTuristicoRow & Record<string, any>): Place {
  const type = row.preco_entrada === null ? "unknown" : row.preco_entrada > 0 ? "paid" : "free";
  const tags: readonly PlaceTag[] =
    row.categoria === "mercados_feiras" ? ["market"] : row.categoria === "miradouros" ? ["viewpoint"] : [];
  const forKids = KIDS_CATEGORIES.includes(row.categoria);
  const address = [row.morada, row.freguesia, row.concelho].filter(Boolean).join(", ");
  const website = row.website || row.fonte_oficial;

  return {
    id: getRecursoPlaceId(row),
    name: bilingual(row.nome, row.nome_en, row.nome_fr, row.nome_es, row.nome_de),
    district: row.distrito,
    municipality: row.concelho,
    type,
    outdoors: ["passadicos", "jardins", "miradouros"].includes(row.categoria) || forKids,
    category: row.categoria,
    ...(type === "paid" && row.preco_entrada !== null ? { priceFrom: row.preco_entrada } : {}),
    featured: false,
    happeningSoon: false,
    openDays: validOpenDays(row.dias_semana),
    tags,
    schedule: row.horarios
      ? bilingual(row.horarios)
      : row.periodicidade
        ? bilingual(row.periodicidade)
        : { pt: "Horário não indicado", en: "Schedule not provided" },
    description: row.descricao
      ? bilingual(row.descricao, row.descricao_en, row.descricao_fr, row.descricao_es, row.descricao_de)
      : { pt: "Descrição não indicada", en: "Description not provided" },
    address: bilingual(address || row.concelho),
    distanceKm: row.extensao_km ?? 0,
    duration: row.duracao_texto ? bilingual(row.duracao_texto) : formatRecursoDuration(row.duracao_estimada),
    difficulty: normalizeDifficulty(row.dificuldade),
    bestTime: { pt: "Por confirmar", en: "To be confirmed" },
    freeParkingTip: row.estacionamento ? bilingual(row.estacionamento) : { pt: "Não indicado", en: "Not provided" },
    petFriendly: null,
    familyFriendly: forKids ? true : null,
    whatToBring: { pt: [], en: [] },
    tips: { pt: [], en: [] },
    lat: row.latitude,
    lng: row.longitude,
    image: ownPhoto(row.imagem_url),
    inventory: row,
    ...(row.subtipo ? { subtype: row.subtipo } : {}),
    ...(typeof row.acessivel_carrinhos === "boolean" ? { strollerFriendly: row.acessivel_carrinhos } : {}),
    ...(typeof row.casas_de_banho === "boolean" ? { toilets: row.casas_de_banho } : {}),
    ...(website ? { website } : {}),
  };
}
  return {
    id: text(raw["id"]) ?? slug,
    slug,
    nome,
    nome_en: text(raw["nome_en"]),
    nome_fr: text(raw["nome_fr"]),
    nome_es: text(raw["nome_es"]),
    nome_de: text(raw["nome_de"]),
    categoria,
    distrito,
    concelho: canonicalMunicipality(distrito, text(raw["concelho"]) ?? ""),
    freguesia: text(raw["freguesia"]),
    morada: text(raw["morada"]),
    latitude,
    longitude,
    descricao: text(raw["descricao"]),
    descricao_en: text(raw["descricao_en"]),
    descricao_fr: text(raw["descricao_fr"]),
    descricao_es: text(raw["descricao_es"]),
    descricao_de: text(raw["descricao_de"]),
    horarios: text(raw["horarios"]),
    preco_entrada: parseRecursoPrice(raw["preco_entrada"]),
    periodicidade: text(raw["periodicidade"]),
    dias_semana: dias,
    extensao_km: numberOrNull(raw["extensao_km"]),
    duracao_estimada: parseRecursoDurationMinutes(raw["duracao_estimada"]),
    dificuldade: text(raw["dificuldade"]),
    acessibilidade: text(raw["acessibilidade"]),
    estacionamento: text(raw["estacionamento"]),
    contactos: text(raw["contactos"]),
    website: text(raw["website"]),
    fonte_oficial: text(raw["fonte_oficial"]),
    estado_funcionamento: estado,
    verificado: raw["verificado"] === true || raw["verificado"] === "true",
    created_at: text(raw["created_at"]) ?? "",
    preco_texto: freeText(raw["preco_entrada"]),
    duracao_texto: freeText(raw["duracao_estimada"]),
    dias_texto: dias?.length || Array.isArray(raw["dias_semana"]) ? null : text(raw["dias_semana"]),
    acessivel_carrinhos: booleanOrNull(raw["acessivel_carrinhos"]),
    casas_de_banho: booleanOrNull(raw["casas_de_banho"]),
    imagem_url: text(raw["imagem_url"]),
    subtipo,
  } as RecursoTuristicoRow;
