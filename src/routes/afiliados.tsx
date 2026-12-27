import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  HeartHandshake,
  KeyRound,
  LogOut,
  Mail,
  QrCode,
  Sparkles,
  TrendingUp,
  Unlock,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lookupAfiliado, registerAfiliado } from "@/lib/afiliados.functions";
import { CONTACT_EMAIL } from "@/lib/contact";

const STORAGE_KEY = "pt365_afiliado_v1";

export const Route = createFileRoute("/afiliados")({
  head: () => ({
    meta: [
      { title: "Programa de Afiliados — Portugal365 (PT365)" },
      {
        name: "description",
        content:
          "Ajuda a valorizar o comércio local e gera um rendimento extra a divulgar o Portugal365. Comissões desde 10%.",
      },
      { property: "og:title", content: "Programa de Afiliados — Portugal365 (PT365)" },
      {
        property: "og:description",
        content: "Ajuda a valorizar o comércio local e gera um rendimento extra a divulgar o Portugal365. Comissões desde 10%.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AfiliadosPage,
});

function AfiliadosPage() {
  const registerFn = useServerFn(registerAfiliado);
  const lookupFn = useServerFn(lookupAfiliado);

  const [tab, setTab] = useState<"novo" | "existente">("novo");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [localidade, setLocalidade] = useState("");
  const [lookupQuery, setLookupQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [unlockedCode, setUnlockedCode] = useState<string | null>(null);
  const [unlockedName, setUnlockedName] = useState("");
  const [emailSentBanner, setEmailSentBanner] = useState(false);
  const [copied, setCopied] = useState(false);

  const [simComercio, setSimComercio] = useState(4);
  const [simOperadores, setSimOperadores] = useState(2);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw) as { code?: string; name?: string; local?: string };
        if (data.code) {
          setUnlockedCode(data.code);
          setUnlockedName(data.name || data.code);
          if (data.local) setLocalidade(data.local);
        }
      }
    } catch {
      // Ignora erros de localStorage
    }
  }, []);
  const saveToBrowser = (code: string, name: string, local: string) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ code, name, local }));
    } catch {
      // Ignora erro de storage
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nome.trim();
    const cleanEmail = email.trim();
    const cleanLocal = localidade.trim();
    if (!cleanName || !cleanEmail) return;

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await registerFn({
        data: { nome: cleanName, email: cleanEmail, localidade: cleanLocal },
      });
      if (res.ok) {
        setUnlockedCode(res.code);
        setUnlockedName(res.nome);
        setEmailSentBanner(res.emailSent);
        saveToBrowser(res.code, res.nome, res.localidade);
      } else {
        setErrorMsg(res.message || "Não foi possível concluir o registo. Tenta novamente.");
      }
    } catch {
      setErrorMsg("Ocorreu uma falha de ligação. Tenta novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const q = lookupQuery.trim();
    if (!q) return;

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await lookupFn({ data: { query: q } });
      if (res.ok) {
        setUnlockedCode(res.code);
        setUnlockedName(res.nome);
        if (res.localidade) setLocalidade(res.localidade);
        setEmailSentBanner(false);
        saveToBrowser(res.code, res.nome, res.localidade);
      } else {
        setErrorMsg(res.message);
      }
    } catch {
      setErrorMsg("Não foi possível consultar o registo neste momento.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    setUnlockedCode(null);
    setUnlockedName("");
    setEmailSentBanner(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignora
    }
  };

  const partnerLink = (() => {
    if (!unlockedCode) return "";
    const url = new URL("/empresas", window.location.origin);
    url.searchParams.set("ref", unlockedCode);
    return url.toString();
  })();

  const handleCopyLink = () => {
    if (!partnerLink) return;
    void navigator.clipboard?.writeText(partnerLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const totalAdesoes = simComercio + simOperadores;
  const taxaComissao = totalAdesoes >= 15 ? 0.2 : totalAdesoes >= 6 ? 0.15 : 0.1;
  const ganhoEstimado = (simComercio * 99 + simOperadores * 199) * taxaComissao;
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/afiliados" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-free/15 px-3 py-1 text-xs font-bold text-free uppercase">
            <TrendingUp className="h-3.5 w-3.5" />
            Programa de Afiliados Portugal365
          </div>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">
            Cresce connosco e gera um rendimento extra
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            O <strong>Portugal365</strong> nasceu para dar visibilidade gratuita ao património e ligar visitantes aos negócios locais sem comissões. Ao tornares-te afiliado, ajudas a fortalecer a economia da tua região e ganhas <strong>comissões desde 10%</strong>.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-primary uppercase">
              <HeartHandshake className="h-4 w-4" />
              Porquê ser nosso afiliado?
            </div>
            <ul className="space-y-2.5 text-sm text-foreground/90">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                <span>
                  <strong>Propósito & Cultura:</strong> Ajudas a promover os tesouros GRÁTIS de Portugal e a cultura local durante todo o ano.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                <span>
                  <strong>Fácil de recomendar:</strong> Os negócios aderem sem pagar comissões por cliente (0%) e recebem contacto direto.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                <span>
                  <strong>Rendimento extra:</strong> Ganhas comissões desde 10% sem horários, metas obrigatórias ou custos de adesão.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-free uppercase">
              <Sparkles className="h-4 w-4" />
              Como funciona (em 3 passos)
            </div>
            <ul className="space-y-2.5 text-sm text-foreground/90">
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  <strong>Ativa o teu registo abaixo:</strong> Recebes o teu código por email e desbloqueias imediatamente o teu painel de afiliado.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  <strong>Partilha o teu link ou Kit QR:</strong> Recomenda o Portugal365 a alojamentos, cafés, mobilidade (táxis e transfers) e operadores da tua zona.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  3
                </span>
                <span>
                  <strong>Acompanha as tuas indicações:</strong> Cada adesão feita pelo teu código fica registada automaticamente no teu perfil.
                </span>
              </li>
            </ul>
          </div>
        </div>
        {!unlockedCode ? (
          <section className="mt-8 rounded-2xl border-2 border-primary/30 bg-card p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap gap-2 border-b border-border pb-4">
              <button
                type="button"
                onClick={() => {
                  setTab("novo");
                  setErrorMsg(null);
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                  tab === "novo"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground/80 hover:bg-muted/80"
                }`}
              >
                Novo Registo de Afiliado
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("existente");
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                  tab === "existente"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground/80 hover:bg-muted/80"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Já sou afiliado (reabrir painel)
              </button>
            </div>

            {errorMsg ? (
              <p role="alert" className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {errorMsg}
              </p>
            ) : null}

            {tab === "novo" ? (
              <form onSubmit={handleJoin} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="af-nome">Nome ou Espaço *</Label>
                  <Input
                    id="af-nome"
                    required
                    placeholder="Ex: Maria Santos"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="af-email">Email *</Label>
                  <Input
                    id="af-email"
                    type="email"
                    required
                    placeholder="Ex: maria@exemplo.pt"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="af-local">Concelho / Zona</Label>
                  <Input
                    id="af-local"
                    placeholder="Ex: Coimbra"
                    value={localidade}
                    onChange={(e) => setLocalidade(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" size="lg" disabled={submitting} className="gap-2 rounded-full px-8 font-bold">
                    {submitting ? "A gerar código e enviar email..." : "Concluir Adesão e Desbloquear"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleLookup} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="af-lookup">O teu Email ou Código de Afiliado *</Label>
                  <Input
                    id="af-lookup"
                    required
                    placeholder="Ex: maria@exemplo.pt ou maria-santos-482"
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                  />
                </div>
                <Button type="submit" size="lg" disabled={submitting} className="gap-2 rounded-full px-7 font-bold">
                  {submitting ? "A procurar..." : "Desbloquear Painel"}
                  <Unlock className="h-4 w-4" />
                </Button>
              </form>
            )}
          </section>
        ) : (
          <section className="mt-8 space-y-6 rounded-2xl border-2 border-free/40 bg-free-soft/40 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-free px-3 py-0.5 text-xs font-bold text-free-foreground uppercase">
                  <Unlock className="h-3.5 w-3.5" />
                  Painel de Afiliado Desbloqueado
                </div>
                <h2 className="font-display text-2xl font-bold">
                  Bem-vindo, {unlockedName}! O teu código é <span className="text-primary">{unlockedCode}</span>
                </h2>
                {emailSentBanner ? (
                  <p className="text-xs font-semibold text-free">
                    ✓ Enviámos um email de confirmação com o teu código e link de acesso.
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" className="gap-2 rounded-full">
                  <Link
                    to="/kit-qr"
                    search={{
                      anfitriao: unlockedName,
                      ...(localidade ? { local: localidade } : {}),
                      ref: unlockedCode,
                    }}
                  >
                    <QrCode className="h-4 w-4" />
                    Abrir Meu Cartaz QR
                  </Link>
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={handleLogout} className="gap-1.5 rounded-full text-muted-foreground">
                  <LogOut className="h-4 w-4" />
                  Sair
                </Button>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-card p-4">
              <Label className="text-xs font-bold uppercase text-muted-foreground">
                O teu Link Exclusivo de Recomendação
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input readOnly value={partnerLink} className="font-mono text-xs sm:text-sm" />
                <Button type="button" onClick={handleCopyLink} className="gap-2 shrink-0">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copiado!" : "Copiar Link"}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-border bg-card p-5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary uppercase">
                  <Sparkles className="h-4 w-4" />
                  Patamares de Comissão & Regras
                </div>
                <ul className="space-y-2 text-sm text-foreground/90">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                    <span>
                      <strong>Patamar Inicial (1 a 5 adesões):</strong> 10% sobre o valor líquido de cada subscrição paga.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                    <span>
                      <strong>Patamar Intermédio (6 a 14 adesões):</strong> 15% sobre cada subscrição paga.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                    <span>
                      <strong>Patamar Embaixador (15+ adesões):</strong> 20% sobre cada subscrição paga.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                    <span>
                      <strong>Controlo e Levantamento:</strong> Sempre que um cliente adere pelo teu link ou QR Code, o sistema regista o código <code>{unlockedCode}</code> e recebes confirmação por email. Podes pedir o levantamento assim que atingires <strong>50 €</strong> acumulados.
                    </span>
                  </li>
                </ul>
                <div className="pt-2">
                  <Button asChild variant="outline" size="sm" className="gap-2 rounded-full">
                    <a
                      href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Extrato / Levantamento Afiliado (${unlockedCode}) — Portugal365`)}`}
                    >
                      <Mail className="h-4 w-4" />
                      Pedir Extrato ou Levantamento ({CONTACT_EMAIL})
                    </a>
                  </Button>
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-border bg-card p-5">
                <h3 className="font-display text-lg font-bold">Simulador de Rendimento</h3>
                <div className="space-y-3 text-sm">
                  <div>
                    <div className="flex justify-between font-medium">
                      <span>Comércio Local / AL / Mobilidade (99 €/ano):</span>
                      <span className="font-bold text-primary">{simComercio} adesões</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={simComercio}
                      onChange={(e) => setSimComercio(Number(e.target.value))}
                      className="mt-1 w-full accent-primary"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between font-medium">
                      <span>Operadores Turísticos (199 €/ano):</span>
                      <span className="font-bold text-primary">{simOperadores} adesões</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      value={simOperadores}
                      onChange={(e) => setSimOperadores(Number(e.target.value))}
                      className="mt-1 w-full accent-primary"
                    />
                  </div>
                </div>
                <div className="rounded-xl bg-primary/10 p-4 text-center">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Patamar atingido: {(taxaComissao * 100).toFixed(0)}% de comissão
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold text-primary">
                    {ganhoEstimado.toFixed(2).replace(".", ",")} €
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
