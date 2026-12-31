import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  ChevronDown,
  Compass,
  HelpCircle,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAffiliateLoginMode } from "@/lib/afiliados.functions";
import { BUSINESS_PLANS, formatEuro, getListingMonths } from "@/lib/empresas";
import { CONTACT_EMAIL } from "@/lib/contact";

export interface AjudaSearch {
  tema?: string;
}

export const Route = createFileRoute("/ajuda")({
  validateSearch: (search: Record<string, unknown>): AjudaSearch => {
    const tema = search["tema"];
    return typeof tema === "string" ? { tema: tema.slice(0, 40) } : {};
  },
  head: () => ({
    meta: [
      { title: "Ajuda, Glossário & Perguntas Frequentes — Portugal365 (PT365)" },
      {
        name: "description",
        content:
          "Tudo sobre o projeto Portugal365, a nossa cultura, QR Code GRÁTIS, adesões comerciais, destaques por zona, afiliados e glossário de funcionalidades para visitantes.",
      },
    ],
  }),
  loader:()=>getAffiliateLoginMode().catch(()=>({passwordless:false})),
  component: AjudaPage,
});

interface FaqItem {
  tema: string;
  pergunta: string;
  resposta: string;
}

const TEMAS = [
  { id: "todos", label: "Todos os Temas", icon: HelpCircle },
  { id: "cultura", label: "Projeto & Cultura", icon: Compass },
  { id: "adesoes", label: "Adesões & Destaques", icon: Store },
  { id: "embaixadores", label: "Embaixadores", icon: Compass },
  { id: "municipios", label: "Municípios", icon: Compass },
  { id: "afiliados", label: "Afiliados", icon: TrendingUp },
  { id: "visitantes", label: "Visitantes", icon: Sparkles },
  { id: "privacidade", label: "Curadoria & Privacidade", icon: ShieldCheck },
  { id: "qr", label: "QR Grátis", icon: QrCode },
] as const;

const GLOSSARIO_VISITANTE = [
  {
    termo: "Descobertas GRÁTIS",
    descricao:
      "A seleção inicial mostra tesouros de acesso gratuito: praias, miradouros, trilhos, aldeias históricas, monumentos e feiras. Escolhe outras categorias para explorar experiências e comércio local.",
  },
  {
    termo: "Perto de Mim (GPS)",
    descricao:
      "Ordena os locais pela distância à tua localização. As experiências com apenas uma localização de concelho apresentam distância aproximada.",
  },
  {
    termo: "Estive Aqui & Nível de Explorador",
    descricao:
      "Regista os sítios que já visitaste diretamente no teu navegador, sem precisares de criar conta ou dar dados pessoais.",
  },
  {
    termo: "Criar Plano do Dia / Meu Roteiro",
    descricao:
      "Guarda os teus locais favoritos numa lista pessoal para organizares o teu passeio e abrires as direções GPS ponto a ponto.",
  },
  {
    termo: "Mapa Interativo (Continente & Ilhas)",
    descricao:
      "Explora Portugal de norte a sul, incluindo Madeira e Açores. Carrega na legenda para mostrar ou ocultar Grátis, Cultura e Património Pago, Experiências e Atividades, Gastronomia e Comércio Local.",
  },
  {
    termo: "Rotação Justa & Contacto Direto",
    descricao:
      "Os negócios locais e operadores turísticos surgem de forma equilibrada e falam diretamente contigo por telefone, WhatsApp ou site, sem intermediários.",
  },
  {
    termo: "Sugerir um Local",
    descricao:
      "Permite a qualquer visitante ou morador recomendar um tesouro gratuito ou evento tradicional da sua terra para validação pela nossa curadoria.",
  },
  {
    termo: "Saudação do Anfitrião (QR Code)",
    descricao:
      "Quando lês o cartaz QR num alojamento local, café ou serviço de Mobilidade (Táxis e Transfers), o guia abre com uma mensagem personalizada desse espaço e os pontos perto de ti.",
  },
] as const;
const FAQ_ITEMS: FaqItem[] = [
  {tema:"embaixadores",pergunta:"Quem pode ser Embaixador Portugal365?",resposta:"Todos podem participar gratuitamente: moradores, visitantes e portugueses em qualquer parte do mundo. Partilha locais, tradições, património e imagens originais. Com cinco contribuições aprovadas no teu painel desbloqueias o perfil público de Embaixador."},
  {tema:"embaixadores",pergunta:"Como sugiro um local depois de aderir?",resposta:"Na página Embaixadores, entra com código e chave privada. No painel seleciona Sugerir um local ou Fotografia original, preenche o nome, concelho e descrição e envia. As contribuições passam pela curadoria. Também podes sugerir sem registo, mas essas sugestões não contam para o selo pessoal."},
  {tema:"embaixadores",pergunta:"Como verificam as fotografias e os direitos de utilização?",resposta:"Envia um ficheiro JPEG, PNG ou WebP até 2 MB, tirado por ti, e confirma a declaração de autoria e autorização. O ficheiro fica privado. O Portugal365 verifica ficheiros idênticos e revê manualmente a localização, a imagem e a origem. Não há deteção infalível de imagens copiadas, pelo que podemos pedir comprovativos. Aprovar uma contribuição não publica automaticamente a fotografia."},
  {tema:"municipios",pergunta:"O Portugal365 é um serviço municipal oficial?",resposta:"Não. É um guia independente, aberto à colaboração com municípios e freguesias para valorizar o património, a cultura, o turismo e a economia local. Contactos em análise não significam adesão formal. Pede informações na página Municípios."},
  {tema:"municipios",pergunta:"Como experimento o guia do meu concelho?",resposta:"Na página Municípios, seleciona o concelho e carrega em Ver descobertas. Abre o guia daquele território com as fichas locais. Podes abrir o mapa, sugerir um local ou experimentar o QR Grátis já associado à zona."},
  {tema:"visitantes",pergunta:"Como encontro experiências pagas ou comércio local?",resposta:"O guia começa sempre com a seleção Grátis. Escolhe Todos ou usa a legenda interativa do mapa para pesquisar as categorias, incluindo Cultura e Património Pago, Experiências e Atividades e Gastronomia e Comércio Local. Os filtros de zona e proximidade são aplicados também a essas fichas."},
  {tema:"qr",pergunta:"O meu QR Grátis também cria uma ficha de pré-adesão?",resposta:"O QR Grátis nunca precisa de aprovação. Se criares um QR para um estabelecimento e consentires a publicação, o nome comercial, categoria, concelho e QR são publicados automaticamente numa ficha gratuita por 30 dias. Não implica adesão paga nem renovação automática. Os campos públicos não podem conter números de telefone, NIF, emails ou links. A curadoria pode ocultar fichas inadequadas."},

  {
    tema: "cultura",
    pergunta: "O que é o Portugal365 (PT365) e qual é a nossa cultura?",
    resposta:
      "O Portugal365 é um guia digital hiperlocal e independente criado para valorizar o património público, natural e cultural de Portugal durante os 365 dias do ano. A seleção inicial do guia é sempre dedicada a tesouros GRÁTIS — praias, miradouros, trilhos, aldeias históricas e monumentos — ligando os visitantes ao comércio local genuíno sem intermediários.",
  },
  {
    tema: "cultura",
    pergunta: "Os negócios locais pagam comissão por reserva?",
    resposta:
      "Acreditamos numa economia local justa e sustentável. Os negócios aderentes com contacto direto não pagam comissão por reserva ao Portugal365. Nas experiências reservadas através de plataformas externas podem existir condições e comissões de afiliação próprias.",
  },
  {
    tema: "qr",
    pergunta: "Um particular pode ter um QR Code para partilhar com amigos e família?",
    resposta:
      "Sim, 100% GRÁTIS e sem ser afiliado. Qualquer pessoa pode gerar o seu cartaz ou código QR pessoal para partilhar o guia ou os seus locais favoritos com amigos, familiares e visitas, sem qualquer compromisso comercial.",
  },
  {
    tema: "qr",
    pergunta: "Como funciona o Kit QR GRÁTIS para estabelecimentos?",
    resposta:
      "Alojamentos Locais, hotéis, snack-bars, cafés, restaurantes e serviços de Mobilidade (Táxis e Transfers) podem gerar gratuitamente um cartaz pronto a imprimir (A5, A6 ou A7) com o nome do espaço e o tipo de negócio. Quando o visitante aponta a câmara do telemóvel, abre logo o guia dos tesouros GRÁTIS à volta sem precisar de instalar nenhuma aplicação.",
  },
  {
    tema: "adesoes",
    pergunta: "Quais são os planos de adesão para empresas e serviços locais?",
    resposta:
      BUSINESS_PLANS.map(plan=>`${plan.name.pt}: ${formatEuro(plan.prices.anual.total,"pt")}/ano ou ${formatEuro(plan.prices.semestral.total,"pt")}/semestre, ${plan.listings} ${plan.listings===1?"ficha":"fichas"}${getListingMonths(plan.id,"anual")>12?` (condição anual de lançamento: ${getListingMonths(plan.id,"anual")} meses pelo preço de 12)`:""}.`).join(" ")+" Contacto direto com os negócios e 0% de comissão do Portugal365 sobre reservas diretas.",
  },
  {
    tema: "adesoes",
    pergunta: "Como posso pedir um destaque por zona?",
    resposta:
      `Os destaques por freguesia, concelho ou distrito são tratados separadamente dos planos base. Para confirmar vagas e condições atualizadas para a tua atividade, contacta ${CONTACT_EMAIL}.`,
  },
  {
    tema: "afiliados",
    pergunta: "Porquê ser nosso afiliado e como funciona?",
    resposta:
      "Podes recomendar o Portugal365 a negócios locais em part-time ou full-time, ao teu ritmo. As comissões de 10% a 20% dependem das adesões pagas e do patamar atingido; não existe rendimento garantido. O registo é gratuito e dá acesso ao código, link e QR de recomendação.",
  },
  {
    tema: "visitantes",
    pergunta: "Preciso de criar conta ou instalar uma aplicação para usar o guia?",
    resposta:
      "Não. O Portugal365 funciona diretamente no navegador do teu telemóvel ou computador. Podes usar o filtro GPS 'Perto de Mim', marcar os sítios onde já estiveste ('Estive Aqui') e guardar o teu roteiro sem criar conta.",
  },
  {
    tema: "privacidade",
    pergunta: "Como utilizam a minha localização GPS e como posso sugerir locais?",
    resposta:
      `Com a tua autorização, as coordenadas são usadas para encontrar e ordenar os resultados próximos, sem necessidade de conta. Para sugerires um local gratuito ou falares connosco, usa o botão 'Sugerir um Local' ou escreve para ${CONTACT_EMAIL}.`,
  },
];

function AjudaPage() {
  const search = Route.useSearch();
  const passwordless=Route.useLoaderData()?.passwordless===true;
  const [temaAtivo, setTemaAtivo] = useState<string>(search.tema || "todos");
  const [query, setQuery] = useState("");
  const [aberta, setAberta] = useState<number | null>(0);

  useEffect(() => {
    setTemaAtivo(search.tema || "todos");
    setAberta(0);
  }, [search.tema]);

  const faq=FAQ_ITEMS.map(item=>passwordless&&item.pergunta==="Como sugiro um local depois de aderir?"?{...item,resposta:"Na página Embaixadores, escolhe Já tenho acesso, indica o email ou o código e confirma a ligação enviada ao teu email. No painel seleciona Sugerir um local ou Fotografia original. As sugestões sem registo não contam para o selo pessoal."}:item);
  if(passwordless)faq.push({tema:"afiliados",pergunta:"Como entro no meu painel sem palavra-passe?",resposta:"Indica o email de registo ou o código de afiliado. Recebes uma ligação no email associado à conta, válida durante 15 minutos e utilizável uma vez. Não precisas de guardar uma chave privada. Se expirar, pede outra ligação. Se já tinhas uma chave de acesso antiga, podes continuar a utilizá-la como alternativa."});
  const filtradas = faq.filter((item) => {
    const bateTema = temaAtivo === "todos" || item.tema === temaAtivo;
    const termo = query.trim().toLowerCase();
    const bateTexto =
      !termo ||
      item.pergunta.toLowerCase().includes(termo) ||
      item.resposta.toLowerCase().includes(termo);
    return bateTema && bateTexto;
  });
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/ajuda" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="space-y-3">
          <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">
            Centro de Ajuda, Temas & Glossário
          </p>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">
            Perguntas Frequentes
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Conhece o projeto Portugal365, a nossa cultura, como gerar o teu QR Code GRÁTIS, planos locais, afiliados e todas as funcionalidades para visitantes.
          </p>
        </div>

        <div className="relative mt-6">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Pesquisar dúvida (ex: QR Grátis, Alojamento, Mobilidade, Afiliados, 0% comissões)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {TEMAS.map((t) => {
            const Icon = t.icon;
            const ativo = temaAtivo === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTemaAtivo(t.id);
                  setAberta(0);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  ativo
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground/80 hover:bg-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8 space-y-3">
          {filtradas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
              <p className="text-sm text-muted-foreground">
                Não encontrámos nenhuma pergunta com esse termo. Tenta outra palavra ou limpa o filtro.
              </p>
            </div>
          ) : (
            filtradas.map((item, idx) => {
              const isOpen = aberta === idx;
              return (
                <div key={item.pergunta} className="overflow-hidden rounded-2xl border border-border bg-card">
                  <button
                    type="button"
                    onClick={() => setAberta(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 p-5 text-left font-display text-base font-bold text-foreground hover:bg-muted/40 sm:text-lg"
                  >
                    <span>{item.pergunta}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-primary transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-border/60 bg-muted/20 px-5 py-4 text-sm leading-relaxed text-foreground/85">
                      {item.resposta}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {temaAtivo === "visitantes" ? (
          <section className="mt-10 space-y-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-primary uppercase">
              <BookOpen className="h-4 w-4" />
              Glossário • O que encontras no Portugal365
            </div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Funcionalidades disponíveis para o visitante
            </h2>
            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              {GLOSSARIO_VISITANTE.map((item) => (
                <div key={item.termo} className="rounded-xl border border-border/70 bg-background/60 p-4">
                  <h3 className="font-display text-sm font-bold text-primary sm:text-base">{item.termo}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {item.descricao}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-8 rounded-2xl border border-primary/25 bg-primary/5 p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-foreground">
            Pronto para começar?
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Gera gratuitamente o teu cartaz QR, participa na comunidade ou adere ao programa de afiliados.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild variant="free" className="gap-2 rounded-full font-bold">
              <Link to="/aderir">
                <QrCode className="h-4 w-4" />
                Gerar QR Code GRÁTIS
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2 rounded-full">
              <Link to="/afiliados">
                <TrendingUp className="h-4 w-4" />
                Programa de Afiliados
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2 rounded-full">
              <Link to="/embaixadores"><Compass className="h-4 w-4" /> Programa de Embaixadores</Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
