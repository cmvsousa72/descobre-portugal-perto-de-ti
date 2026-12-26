import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ChevronDown,
  Compass,
  HelpCircle,
  Mail,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CONTACT_EMAIL } from "@/lib/contact";

export interface AjudaSearch {
  tema?: string;
}

export const Route = createFileRoute("/ajuda")({
  validateSearch: (search: Record<string, unknown>): AjudaSearch => ({
    tema: typeof search.tema === "string" ? search.tema.slice(0, 40) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Ajuda & Perguntas Frequentes — Portugal365 (PT365)" },
      {
        name: "description",
        content:
          "Tudo sobre o projeto Portugal365, a nossa cultura, QR Code Grátis para particulares e espaços locais, adesões, destaques por zona e programa de afiliados.",
      },
    ],
  }),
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
  { id: "qr", label: "QR Grátis", icon: QrCode },
  { id: "adesoes", label: "Adesões & Destaques", icon: Store },
  { id: "afiliados", label: "Afiliados", icon: TrendingUp },
  { id: "visitantes", label: "Visitantes", icon: Sparkles },
  { id: "privacidade", label: "Curadoria & Privacidade", icon: ShieldCheck },
] as const;
const FAQ_ITEMS: FaqItem[] = [
  {
    tema: "cultura",
    pergunta: "O que é o Portugal365 (PT365) e qual é a nossa cultura?",
    resposta:
      "O Portugal365 é um guia digital hiperlocal e independente criado para valorizar o património público, natural e cultural de Portugal durante os 365 dias do ano. A nossa 1.ª página será sempre 100% dedicada a tesouros GRÁTIS — praias, miradouros, trilhos, aldeias históricas e monumentos — ligando os visitantes ao comércio local genuíno sem intermediários.",
  },
  {
    tema: "cultura",
    pergunta: "Porque é que o Portugal365 cobra 0% de comissões?",
    resposta:
      "Acreditamos numa economia local justa e sustentável. Ao eliminar comissões sobre reservas ou contactos (0%), garantimos que o valor gerado pelo turismo fica diretamente nos comerciantes, alojamentos, motoristas e operadores locais da região.",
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
      "Alojamentos Locais, hotéis, snack-bars, cafés, restaurantes e táxis podem gerar gratuitamente (0 €) um cartaz pronto a imprimir (A5, A6 ou A7) com o nome do espaço e o tipo de negócio. Quando o visitante aponta a câmara do telemóvel, abre logo o guia dos tesouros GRÁTIS à volta sem precisar de instalar nenhuma aplicação.",
  },
  {
    tema: "adesoes",
    pergunta: "Quais são os planos de adesão para empresas e serviços locais?",
    resposta:
      "Comércio Local (36 €/ano): inclui comércio tradicional, gastronomia/restauração, alojamento (hotéis, pensões, AL, turismo rural) e mobilidade (táxis, transfers, TVDE e rent-a-car) com contacto direto e 0% comissões. Temos também o plano Operador Turístico (120 €/ano) e o Plano Destaque Anual (240 €/ano).",
  },
  {
    tema: "adesoes",
    pergunta: "Como funcionam os 16 Destaques Exclusivos por Zona?",
    resposta:
      "Para manter a qualidade e evitar excesso de publicidade, cada patamar geográfico (Freguesia: 35 €/mês, Concelho: 65 €/mês, Distrito: 135 €/mês) tem no máximo 16 vagas de destaque divididas por 4 categorias (4 vagas cada): Operadores Turísticos, Alojamento, Mobilidade e Gastronomia & Comércio Local.",
  },
  {
    tema: "afiliados",
    pergunta: "Como posso gerar um rendimento extra com o Portugal365?",
    resposta:
      "Podes tornar-te parceiro de divulgação de forma simples e flexível. Ao partilhares o teu link ou cartaz QR junto de comerciantes, alojamentos e operadores turísticos da tua zona, ganhas comissões desde 10% por cada negócio que adira através da tua recomendação.",
  },
  {
    tema: "afiliados",
    pergunta: "Como tenho acesso ao meu link, controlo e condições detalhadas?",
    resposta:
      "Acede à página de Parcerias (/afiliados) e ativa o teu registo. Assim que concluis a adesão, desbloqueias imediatamente a tua Área de Parceiro exclusiva com o teu código de referência, Kit QR personalizado, simulador e todas as regras detalhadas.",
  },
  {
    tema: "visitantes",
    pergunta: "Preciso de criar conta ou instalar uma aplicação para usar o guia?",
    resposta:
      "Não. O Portugal365 funciona diretamente no navegador do teu telemóvel ou computador. Podes usar o filtro GPS 'Perto de Mim', marcar os sítios onde já estiveste ('Estive Aqui') e guardar o teu roteiro sem criar conta.",
  },
  {
    tema: "privacidade",
    pergunta: "A minha localização GPS fica guardada e como posso sugerir locais?",
    resposta:
      "As coordenadas GPS são usadas apenas em tempo real no teu dispositivo para ordenar os locais mais próximos e nunca ficam gravadas nos nossos servidores. Para sugerires um local gratuito ou falares connosco, usa o botão 'Sugerir um Local' ou escreve para geral@portugal365.pt.",
  },
];
function AjudaPage() {
  const search = Route.useSearch();
  const [temaAtivo, setTemaAtivo] = useState<string>(search.tema || "todos");
  const [query, setQuery] = useState("");
  const [aberta, setAberta] = useState<number | null>(0);

  const filtradas = FAQ_ITEMS.filter((item) => {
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
            Centro de Ajuda & Temas
          </p>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">
            Perguntas Frequentes
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Conhece o projeto Portugal365, a nossa cultura, como gerar o teu QR Code GRÁTIS, planos locais e parcerias.
          </p>
        </div>

        <div className="relative mt-6">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Pesquisar dúvida (ex: QR Grátis, Alojamento, Afiliados, 0% comissões)..."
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

        <section className="mt-12 rounded-2xl border border-primary/25 bg-primary/5 p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-foreground">
            Ainda tens dúvidas ou queres ativar o teu espaço?
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Escolhe um atalho rápido abaixo ou envia-nos mensagem direta.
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
                Parcerias & Rendimento Extra
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2 rounded-full">
              <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Dúvida — Portugal365")}`}>
                <Mail className="h-4 w-4" />
                {CONTACT_EMAIL}
              </a>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

