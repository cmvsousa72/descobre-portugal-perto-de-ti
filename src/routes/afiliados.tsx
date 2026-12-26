import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Lock,
  Mail,
  QrCode,
  Share2,
  Sparkles,
  TrendingUp,
  Unlock,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONTACT_EMAIL } from "@/lib/contact";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/afiliados")({
  head: () => ({
    meta: [
      { title: "Parcerias & Rendimento Extra — Portugal365 (PT365)" },
      {
        name: "description",
        content:
          "Gera um rendimento extra a divulgar o Portugal365 junto de negócios locais e operadores turísticos. Comissões desde 10%.",
      },
    ],
  }),
  component: AfiliadosPage,
});

function buildRefCode(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
}

function AfiliadosPage() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [localidade, setLocalidade] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [unlockedCode, setUnlockedCode] = useState<string | null>(null);
  const [unlockedName, setUnlockedName] = useState("");
  const [copied, setCopied] = useState(false);

  const [simComercio, setSimComercio] = useState(5);
  const [simOperadores, setSimOperadores] = useState(2);
  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nome.trim();
    const cleanEmail = email.trim();
    const cleanLocal = localidade.trim();
    if (!cleanName || !cleanEmail) return;

    setSubmitting(true);
    const code = buildRefCode(cleanName) || "parceiro-pt365";

    try {
      if (supabase) {
        await supabase.from("comercio_local_sugestoes").insert({
          nome: cleanName,
          concelho: cleanLocal || "Portugal",
          tipo: "afiliado_parceiro",
          email_contacto: cleanEmail,
          descricao_pt: `Adesão Parceiro/Afiliado (ref: ${code})`,
          estado: "pendente",
        });
      }
    } catch {
      // Desbloqueia a área imediatamente mesmo se a gravação opcional falhar
    } finally {
      setSubmitting(false);
      setUnlockedName(cleanName);
      setUnlockedCode(code);
    }
  };

  const partnerLink = unlockedCode ? `https://portugal365.pt{unlockedCode}` : "";

  const handleCopyLink = () => {
    if (!partnerLink) return;
    void navigator.clipboard?.writeText(partnerLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const totalAdesoes = simComercio + simOperadores;
  const taxaComissao = totalAdesoes >= 15 ? 0.2 : totalAdesoes >= 6 ? 0.15 : 0.1;
  const ganhoEstimado = (simComercio * 36 + simOperadores * 120) * taxaComissao;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/afiliados" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-free/15 px-3 py-1 text-xs font-bold text-free uppercase">
            <TrendingUp className="h-3.5 w-3.5" />
            Programa de Divulgação Local
          </div>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">
            Gera um rendimento extra a divulgar o Portugal365
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Conheces alojamentos locais, restaurantes, cafés, táxis ou operadores turísticos na tua zona? Recomenda o{" "}
            <strong>Portugal365</strong> e ganha <strong>comissões desde 10%</strong> por cada negócio que adira através da tua recomendação.
          </p>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-5">
            <Share2 className="mb-3 h-6 w-6 text-primary" />
            <h2 className="font-display text-lg font-bold">1. Adere e recebe o teu código</h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Regista-te abaixo em 30 segundos para desbloqueares o teu link exclusivo e o teu Kit QR personalizado.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <QrCode className="mb-3 h-6 w-6 text-free" />
            <h2 className="font-display text-lg font-bold">2. Partilha na tua zona</h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Envia o teu link por WhatsApp ou entrega o cartaz QR nos espaços comerciais e turísticos perto de ti.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <Gift className="mb-3 h-6 w-6 text-paid-ink" />
            <h2 className="font-display text-lg font-bold">3. Comissões desde 10%</h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Sempre que um negócio subscrever um plano com a tua referência, acumulas comissões de forma transparente.
            </p>
          </div>
        </div>

        {!unlockedCode ? (
          <section className="mt-10 rounded-2xl border-2 border-primary/30 bg-card p-6 shadow-xs sm:p-8">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary uppercase">
                <Lock className="h-3.5 w-3.5" />
                Acesso Exclusivo a Parceiros
              </div>
              <h2 className="font-display text-2xl font-bold">
                Ativa o teu acesso para desbloquear o teu link e todas as condições
              </h2>
              <p className="text-sm text-muted-foreground">
                Após a adesão, abres imediatamente o teu painel com o código de referência, ferramentas de divulgação e os patamares detalhados.
              </p>
            </div>

            <form onSubmit={handleJoin} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="af-nome">O teu Nome ou Espaço *</Label>
                <Input
                  id="af-nome"
                  required
                  placeholder="Ex: João Silva"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="af-email">O teu Email *</Label>
                <Input
                  id="af-email"
                  type="email"
                  required
                  placeholder="Ex: joao@email.pt"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="af-local">Concelho / Zona de atuação</Label>
                <Input
                  id="af-local"
                  placeholder="Ex: Lagoa / Armação de Pêra"
                  value={localidade}
                  onChange={(e) => setLocalidade(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" size="lg" disabled={submitting} className="gap-2 rounded-full px-8 font-bold">
                  {submitting ? "A ativar..." : "Desbloquear Área de Parceiro"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </section>
        ) : (
          <section className="mt-10 space-y-6 rounded-2xl border-2 border-free/40 bg-free-soft/40 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-free px-3 py-0.5 text-xs font-bold text-free-foreground uppercase">
                  <Unlock className="h-3.5 w-3.5" />
                  Área de Parceiro Desbloqueada
                </div>
                <h2 className="font-display text-2xl font-bold">
                  Bem-vindo, {unlockedName}! O teu código é <span className="text-primary">{unlockedCode}</span>
                </h2>
              </div>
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
                      href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Extrato / Levantamento Parceiro (${unlockedCode}) — Portugal365`)}`}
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
                      <span>Comércio Local / AL / Táxis (36 €/ano):</span>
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
                      <span>Operadores Turísticos (120 €/ano):</span>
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

