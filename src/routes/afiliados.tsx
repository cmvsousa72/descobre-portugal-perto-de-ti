import { NATIONAL_DISTRICTS } from "@/data/distritos";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HeartHandshake,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPinPlus,
  QrCode,
  Sparkles,
  TrendingUp,
  Unlock,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getAffiliateProgress,
  getAffiliateLoginMode, requestAffiliateLogin, confirmAffiliateLogin, logoutAffiliateSession,
  lookupAfiliado,
  registerAfiliado,
  submitAffiliateContribution,
  updateAmbassadorProfile,
} from "@/lib/afiliados.functions";
import { CommunityPhotoField } from "@/components/CommunityPhotoField";
import { ACCESS_KEY_PATTERN } from "@/lib/affiliate-access";
import { CONTACT_EMAIL } from "@/lib/contact";

const STORAGE_KEY = "pt365_afiliado_v1";

export const Route = createFileRoute("/afiliados")({
  validateSearch:(search:Record<string,unknown>):{modo?:"embaixador"}=>search["modo"]==="embaixador"?{modo:"embaixador"}:{},
  head: () => ({
    meta: [
      { title: "Afiliados & Embaixadores — Portugal365 (PT365)" },
      {
        name: "description",
        content:
          "Aberto a particulares, parceiros e promotores: ajuda a construir o guia de Portugal, conquista o selo de Embaixador Oficial e ganha comissões desde 10%.",
      },
      { property: "og:title", content: "Afiliados & Embaixadores — Portugal365 (PT365)" },
      {
        property: "og:description",
        content:
          "Participa na comunidade Portugal365, submete locais e fotos reais e ganha comissões desde 10%.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader:()=>getAffiliateLoginMode().catch(()=>({passwordless:false})),
  component: AfiliadosPage,
});

type ContributionItem = {
  slug: string;
  titulo: string;
  localidade: string;
  estado: string;
  tipo: string;
};
function AfiliadosPage() {
  const isAmbassador=Route.useSearch().modo==="embaixador";
  const passwordless=Route.useLoaderData()?.passwordless===true;
  const requestLoginFn=useServerFn(requestAffiliateLogin);
  const confirmLoginFn=useServerFn(confirmAffiliateLogin);
  const logoutSessionFn=useServerFn(logoutAffiliateSession);
  const [loginToken,setLoginToken]=useState("");
  const [loginMessage,setLoginMessage]=useState("");
  const [emailSession,setEmailSession]=useState(false);
  const [backupLogin,setBackupLogin]=useState(false);
  const registerFn = useServerFn(registerAfiliado);
  const lookupFn = useServerFn(lookupAfiliado);
  const progressFn = useServerFn(getAffiliateProgress);
  const contribFn = useServerFn(submitAffiliateContribution);
  const profileFn = useServerFn(updateAmbassadorProfile);

  const [tab, setTab] = useState<"novo" | "existente">("novo");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [localidade, setLocalidade] = useState("");
  const [lookupQuery, setLookupQuery] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [newAccessKey, setNewAccessKey] = useState("");
  const [keyCopied, setKeyCopied] = useState(false);
  const [progressError, setProgressError] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [unlockedCode, setUnlockedCode] = useState<string | null>(null);
  const [unlockedName, setUnlockedName] = useState("");
  const [emailSentBanner, setEmailSentBanner] = useState(false);
  const [copied, setCopied] = useState(false);

  const [simComercio, setSimComercio] = useState(4);
  const [simOperadores, setSimOperadores] = useState(2);

  // Estados de gamificação & embaixador
  const [goal, setGoal] = useState(5);
  const [approvedCount, setApprovedCount] = useState(0);
  const [ambassadorUnlocked, setAmbassadorUnlocked] = useState(false);
  const [contributions, setContributions] = useState<ContributionItem[]>([]);

  const [contribTipo, setContribTipo] = useState<"ficha_gratis" | "foto_real">("ficha_gratis");
  const [contribTitulo, setContribTitulo] = useState("");
  const [contribLocal, setContribLocal] = useState("");
  const [contribDesc, setContribDesc] = useState("");
  const [contribFoto, setContribFoto] = useState("");
  const [originalPhoto,setOriginalPhoto]=useState("");
  const [photoDeclared,setPhotoDeclared]=useState(false);
  const [contribSending, setContribSending] = useState(false);
  const [contribFeedback, setContribFeedback] = useState<string | null>(null);

  const [embNome, setEmbNome] = useState("");
  const [embPais, setEmbPais] = useState("Portugal");
  const [embBio, setEmbBio] = useState("");
  const [embFoto, setEmbFoto] = useState("");
  const [embSaving, setEmbSaving] = useState(false);
  const [embFeedback, setEmbFeedback] = useState<string | null>(null);

  const loadProgress = useCallback(
    async (code: string, key: string) => {
      try {
        const res = await progressFn({ data: { code, accessKey: key } });
        if (res.ok) {
          setProgressError("");
          setGoal(res.goal);
          setApprovedCount(res.approvedCount);
          setAmbassadorUnlocked(res.unlocked);
          setContributions(res.contributions);
          if (res.profile.nome) setEmbNome(res.profile.nome);
          if (res.profile.pais) setEmbPais(res.profile.pais);
          setEmbBio(res.profile.bio || "");
          setEmbFoto(res.profile.imagemUrl || "");
        } else { setProgressError("Sessão inválida ou expirada. Volta a entrar."); }
      } catch {
        setProgressError("Não foi possível consultar o progresso. Tenta novamente.");
      }
    },
    [progressFn],
  );

  useEffect(() => {
    try {
      const token=new URLSearchParams(window.location.hash.slice(1)).get("acesso");
      if(token&&ACCESS_KEY_PATTERN.test(token)){
        setLoginToken(token);setTab("existente");
        window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search+"#aderir");
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw) as { code?: string };
        if (data.code) { setLookupQuery(data.code); setTab("existente"); }
      }
    } catch { /* browser storage unavailable */ }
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
        data: { nome: cleanName, email: cleanEmail, localidade: cleanLocal, modo:isAmbassador?"embaixador":"afiliado" },
      });
      if (res.ok) {
        // A successful registration opens the panel immediately, even if email fails.
        setAccessKey(res.accessKey);
        setNewAccessKey(!res.passwordless || !res.emailSent ? res.accessKey : "");
        setUnlockedCode(res.code);
        setUnlockedName(res.nome);
        setEmbNome(res.nome);
        if (res.localidade) setContribLocal(res.localidade);
        setEmailSentBanner(res.emailSent);
        saveToBrowser(res.code, res.nome, res.localidade);
        void loadProgress(res.code, res.accessKey);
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
    if(passwordless&&!backupLogin){
      if(!q)return;
      setErrorMsg(null);setLoginMessage("");setSubmitting(true);
      try {
        const res=await requestLoginFn({data:{query:q,modo:isAmbassador?"embaixador":"afiliado"}});
        if(res.ok)setLoginMessage("Se o email ou código estiver registado, receberás uma ligação segura para entrar. Verifica também o spam. A ligação é válida durante 15 minutos.");
        else setErrorMsg(res.message);
      }catch{setErrorMsg("Não foi possível pedir a ligação. Tenta novamente.");}
      finally{setSubmitting(false);}
      return;
    }
    const key = accessKey.trim().toLowerCase();
    if (!q || !ACCESS_KEY_PATTERN.test(key)) { setErrorMsg("Indica o código e a chave privada de 64 caracteres."); return; }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await lookupFn({ data: { query: q, accessKey: key } });
      if (res.ok) {
        setAccessKey(key);
        setNewAccessKey("");
        setUnlockedCode(res.code);
        setUnlockedName(res.nome);
        setEmbNome(res.nome);
        if (res.localidade) {
          setLocalidade(res.localidade);
          setContribLocal(res.localidade);
        }
        setEmailSentBanner(false);
        saveToBrowser(res.code, res.nome, res.localidade);
        void loadProgress(res.code, key);
      } else {
        setErrorMsg(res.message);
      }
    } catch {
      setErrorMsg("Não foi possível consultar o registo neste momento.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmLogin=async()=>{
    if(!loginToken)return;
    setSubmitting(true);setErrorMsg(null);setLoginMessage("");
    try{
      const res=await confirmLoginFn({data:{token:loginToken}});
      setLoginToken("");
      if(!res.ok){setErrorMsg(res.message);return;}
      setAccessKey(res.accessKey);setEmailSession(true);setNewAccessKey("");setUnlockedCode(res.code);
      setUnlockedName(res.nome);setEmbNome(res.nome);setLookupQuery(res.code);
      if(res.localidade){setLocalidade(res.localidade);setContribLocal(res.localidade);}
      saveToBrowser(res.code,res.nome,res.localidade);void loadProgress(res.code,res.accessKey);
    }catch{setErrorMsg("Não foi possível confirmar o acesso. Tenta novamente.");}
    finally{setSubmitting(false);}
  };
  const handleContributionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!unlockedCode || !contribTitulo.trim() || !contribLocal.trim()) return;
    if ((originalPhoto && !photoDeclared) || (contribTipo==="foto_real" && !originalPhoto)) {setContribFeedback("Seleciona a fotografia e confirma que és o autor.");return;}
    setContribFeedback(null);
    setContribSending(true);
    try {
      const res = await contribFn({
        data: {
          code: unlockedCode,
          accessKey,
          categoria: contribTipo,
          titulo: contribTitulo.trim(),
          localidade: contribLocal.trim(),
          descricao: contribDesc.trim(),
          fotoUrl: contribFoto.trim(),
          originalPhoto, photoDeclared,
        },
      });
      if (res.ok) {
        setContribTitulo("");
        setContribDesc("");
        setContribFoto("");setOriginalPhoto("");setPhotoDeclared(false);
        setContribFeedback("✓ Submetido para curadoria! Assim que for aprovado conta para o teu selo de Embaixador.");
        void loadProgress(unlockedCode, accessKey);
      } else {
        setContribFeedback(res.message || "Não foi possível enviar a contribuição.");
      }
    } catch {
      setContribFeedback("Erro de ligação ao enviar contribuição.");
    } finally {
      setContribSending(false);
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!unlockedCode || !embNome.trim()) return;
    setEmbFeedback(null);
    setEmbSaving(true);
    try {
      const res = await profileFn({
        data: {
          code: unlockedCode,
          accessKey,
          nome: embNome.trim(),
          pais: embPais.trim() || "Portugal",
          bio: embBio.trim(),
          imagemUrl: embFoto.trim(),
        },
      });
      if (res.ok) {
        setUnlockedName(embNome.trim());
        saveToBrowser(unlockedCode, embNome.trim(), localidade);
        setEmbFeedback("✓ Perfil público de Embaixador atualizado com sucesso!");
      } else {
        setEmbFeedback(res.message || "Não foi possível guardar o perfil.");
      }
    } catch {
      setEmbFeedback("Erro ao guardar perfil.");
    } finally {
      setEmbSaving(false);
    }
  };

  const handleLogout = () => {
    if(emailSession&&accessKey)void logoutSessionFn({data:{accessKey}}).catch(()=>false);
    setEmailSession(false);setLoginMessage("");setLoginToken("");setBackupLogin(false);
    setUnlockedCode(null);
    setAccessKey("");
    setNewAccessKey("");
    setKeyCopied(false);
    setProgressError("");
    setContributions([]);
    setApprovedCount(0);
    setAmbassadorUnlocked(false);
    setTab("existente");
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
    const url = new URL("/empresas", `https://${["portugal365", "pt"].join(".")}`);
    url.searchParams.set("ref", unlockedCode);
    return url.toString();
  })();

  const ambassadorPublicLink = (() => {
    if (!unlockedCode) return "";
    return new URL(`/embaixador/${encodeURIComponent(unlockedCode)}`, "https://portugal365.pt").toString();
  })();

  const handleCopyLink = (text: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const totalAdesoes = simComercio + simOperadores;
  const taxaComissao = totalAdesoes >= 15 ? 0.2 : totalAdesoes >= 6 ? 0.15 : 0.1;
  const ganhoEstimado = (simComercio * 99 + simOperadores * 199) * taxaComissao;
  const progressPercent = Math.min(100, Math.round((approvedCount / goal) * 100));
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/afiliados" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-free/15 px-3 py-1 text-xs font-bold text-free uppercase">
            <TrendingUp className="h-3.5 w-3.5" />
            {isAmbassador?"Comunidade Portugal365 · Aberta a todos":"Programa de afiliados · Part-time ou full-time"}
          </div>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">
            {isAmbassador?"Partilha o Portugal que conheces":"Promove Portugal e gera rendimentos"}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            {isAmbassador?"O Portugal365 é de todos. Partilha locais, tradições, património e fotografias originais da tua terra. Qualquer pessoa pode sugerir gratuitamente; com cinco contribuições aprovadas, desbloqueias o perfil público de Embaixador.":"Recomenda o Portugal365 a negócios locais, ao teu ritmo, em part-time ou full-time. Ganha comissões sobre subscrições pagas e acompanha as adesões no painel. O rendimento depende das adesões efetivas."}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-3"><a href={isAmbassador?"/afiliados":"/afiliados?modo=embaixador"} className="text-sm font-bold text-primary underline">{isAmbassador?"Conhecer o programa de afiliados":"Conhecer os embaixadores"}</a>{isAmbassador&&<a href="/sugerir" className="text-sm font-bold text-primary underline">Sugerir um local sem registo</a>}</div>
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-primary uppercase">
              <HeartHandshake className="h-4 w-4" />
              {isAmbassador?"Participa na comunidade (100% grátis)":"Programa de afiliados (100% grátis)"}
            </div>
            <ul className="space-y-2.5 text-sm text-foreground/90">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                <span>
                  {isAmbassador?<><strong>Partilha o teu Portugal:</strong> Sugere locais, cultura e fotografias originais. Com cinco contribuições aprovadas, desbloqueias o perfil público de Embaixador.</>:<><strong>Afiliados:</strong> Recomenda o Portugal365 a negócios locais e acompanha as adesões no teu painel.</>}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                <span>
                  {isAmbassador?<><strong>Valoriza as tuas raízes:</strong> Ajuda a dar visibilidade a praias, aldeias, tradições e património da tua região.</>:<><strong>Comissões (10% a 20%):</strong> Partilha o teu link ou QR com negócios locais. O rendimento depende das adesões pagas.</>}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                <span>
                  <strong>Sem metas nem custos:</strong> Participas ao teu ritmo, na tua zona ou em qualquer ponto do país.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-free uppercase">
              <Sparkles className="h-4 w-4" />
              Como ativar em 30 segundos
            </div>
            <ul className="space-y-2.5 text-sm text-foreground/90">
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">1</span>
                <span><strong>Cria o teu acesso gratuito abaixo:</strong> Gera o teu código pessoal e abre imediatamente o painel interativo.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">2</span>
                <span>{isAmbassador?<><strong>Sugere um local:</strong> No painel, envia os dados do lugar e uma fotografia original, se tiveres.</>:<><strong>Partilha o teu link:</strong> Recomenda o guia a negócios locais.</>}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">3</span>
                <span>{isAmbassador?<><strong>Acompanha a curadoria:</strong> Consulta as contribuições aprovadas e o teu progresso.</>:<><strong>Acompanha o painel:</strong> Consulta as adesões registadas e as comissões.</>}</span>
              </li>
            </ul>
          </div>
        </div>

        {!unlockedCode ? (
          <section id="aderir" className="scroll-mt-24 mt-8 rounded-2xl border-2 border-primary/30 bg-card p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap gap-2 border-b border-border pb-4">
              <button
                type="button"
                onClick={() => { setTab("novo"); setErrorMsg(null); setLoginMessage(""); setLoginToken(""); }}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${tab === "novo" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground/80 hover:bg-muted/80"}`}
              >
                {isAmbassador?"Aderir como Embaixador":"Aderir como Afiliado"}
              </button>
              <button
                type="button"
                onClick={() => { setTab("existente"); setErrorMsg(null); setLoginMessage(""); }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${tab === "existente" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground/80 hover:bg-muted/80"}`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Já tenho acesso
              </button>
            </div>

            {loginMessage&&<p role="status" className="mt-4 rounded-xl border border-primary/30 bg-free-soft p-3 text-sm text-foreground">{loginMessage}</p>}
            {errorMsg ? (
              <p role="alert" className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{errorMsg}</p>
            ) : null}

            {passwordless&&loginToken ? (
              <div className="mt-5 space-y-3">
                <p className="text-sm text-muted-foreground">Confirma a ligação de acesso para abrir o teu painel. Não precisas de uma palavra-passe.</p>
                <Button type="button" size="lg" disabled={submitting} onClick={()=>void handleConfirmLogin()} className="gap-2 rounded-full">{submitting?"A confirmar…":"Confirmar e entrar"}<Unlock className="h-4 w-4"/></Button>
                <button type="button" className="block text-xs underline" onClick={()=>{setLoginToken("");setTab("existente");}}>Pedir nova ligação</button>
              </div>
            ) : tab === "novo" ? (
              <form onSubmit={handleJoin} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="af-nome">O teu Nome ou Espaço *</Label>
                  <Input id="af-nome" required placeholder="Ex: Maria Santos" value={nome} onChange={(e) => setNome(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="af-email">Email *</Label>
                  <Input id="af-email" type="email" required placeholder="Ex: maria@exemplo.pt" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="af-local">Concelho / Zona</Label>
                  <Input id="af-local" placeholder="Ex: Armação de Pêra, Silves" value={localidade} onChange={(e) => setLocalidade(e.target.value)} />
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" size="lg" disabled={submitting} className="gap-2 rounded-full px-8 font-bold">
                    {submitting ? "A ativar painel..." : "Ativar Painel Gratuito e Desbloquear"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleLookup} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="af-lookup">O teu Email ou Código *</Label>
                  <Input id="af-lookup" required placeholder="Ex: maria@exemplo.pt ou maria-santos-482" value={lookupQuery} onChange={(e) => setLookupQuery(e.target.value)} />
                </div>
                {(!passwordless||backupLogin)&&<div className="flex-1 space-y-1.5">
                  <Label htmlFor="af-access-key">Chave de acesso *</Label>
                  <Input id="af-access-key" type="password" autoComplete="off" required value={accessKey} onChange={(e) => setAccessKey(e.target.value)} placeholder="Chave de 64 caracteres" />
                  <a className="text-xs underline text-primary" href={`mailto:${CONTACT_EMAIL}?subject=Recupera%C3%A7%C3%A3o%20do%20acesso%20Portugal365`}>Não consegues entrar? Pedir recuperação.</a>
                </div>}
                <Button type="submit" size="lg" disabled={submitting} className="gap-2 rounded-full px-7 font-bold">
                  {submitting ? "A verificar..." : passwordless && !backupLogin ? "Enviar ligação de acesso" : "Entrar no painel"}
                  <Unlock className="h-4 w-4" />
                </Button>
              </form>
            )}
            {passwordless && tab==="existente" && !loginToken && <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground">
              <button type="button" className="underline" onClick={()=>{setBackupLogin(!backupLogin);setErrorMsg(null);setLoginMessage("");setAccessKey("");}}>{backupLogin?"Voltar ao acesso por email":"Já tenho uma chave antiga"}</button>
              <a className="underline" href={`mailto:${CONTACT_EMAIL}?subject=Recupera%C3%A7%C3%A3o%20do%20acesso%20Portugal365`}>Preciso de ajuda</a>
            </div>}
          </section>
        ) : (
          <section className="mt-8 space-y-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-free px-3 py-0.5 text-xs font-bold text-free-foreground uppercase">
                  <Unlock className="h-3.5 w-3.5" />
                  {isAmbassador?"Painel de Embaixador":"Painel de Afiliado"}
                </div>
                <h2 className="font-display text-2xl font-bold">
                  Bem-vindo, {unlockedName}! O teu código é <span className="text-primary">{unlockedCode}</span>
                </h2>
                {emailSentBanner ? (
                  <p className="text-xs font-semibold text-free">✓ Enviámos um email de confirmação com o teu código.</p>
                ) : newAccessKey ? <p className="text-xs text-muted-foreground">Se não recebeste o email de confirmação, guarda o código e a chave de acesso apresentados aqui.</p> : null}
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

            {isAmbassador&&<a href="#sugerir-local" className="inline-flex rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">Sugerir um local ou fotografia</a>}
            {newAccessKey ? <div className="space-y-2 rounded-xl border border-primary/40 bg-card p-4">
              <p className="font-bold text-sm">Guarda a tua chave privada agora</p>
              <p className="text-xs text-muted-foreground">Só é mostrada neste registo. Não partilhes esta chave; o teu código de recomendação continua público. {passwordless?"É uma alternativa caso não recebas o email.":"Vais precisar dela para voltar a entrar."}</p>
              <div className="flex flex-col gap-2 sm:flex-row"><Input readOnly value={newAccessKey} className="font-mono text-xs" aria-label="Chave privada" />
              <Button type="button" variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(newAccessKey);setKeyCopied(true);}catch{setKeyCopied(false);}}}>{keyCopied ? "Chave copiada" : "Copiar chave privada"}</Button></div>
            </div> : null}
            {progressError ? <div role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{progressError} <Button size="sm" variant="outline" onClick={()=>void loadProgress(unlockedCode,accessKey)}>Voltar a tentar</Button></div> : null}
            <div className="space-y-3 rounded-2xl border-2 border-free/50 bg-free-soft p-5 sm:p-6">
              <Label className="inline-flex items-center gap-2 text-xs font-bold text-free uppercase">
                <Copy className="h-4 w-4" aria-hidden="true" />
                O teu Link Exclusivo de Recomendação
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input readOnly value={partnerLink} className="bg-card font-mono text-xs sm:text-sm" />
                <Button type="button" onClick={() => handleCopyLink(partnerLink)} className="gap-2 shrink-0">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copiado!" : "Copiar Link"}
                </Button>
              </div>
            </div>

            <div className="space-y-5 rounded-2xl border-2 border-free/50 bg-free-soft p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-free uppercase">
                  <Award className="h-4 w-4" />
                  Comunidade • Selo Embaixador Portugal365
                </div>
                <span className="rounded-full bg-free px-3 py-1 text-xs font-bold text-free-foreground">
                  {approvedCount} / {goal} Aprovadas ({progressPercent}%)
                </span>
              </div>

              <div className="h-3 w-full overflow-hidden rounded-full bg-card">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-free to-primary transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <p className="text-xs text-muted-foreground sm:text-sm">
                {ambassadorUnlocked
                  ? "Parabéns! Atingiste 5 contribuições aprovadas e desbloqueaste a tua página pública personalizada de Embaixador."
                  : `Submete ${Math.max(0, goal - approvedCount)} ficha(s) grátis ou foto(s) real(is) aprovada(s) para desbloqueares o teu Perfil Público de Embaixador (foto, nome, país e link próprio).`}
              </p>

              <h3 id="sugerir-local" className="font-display text-xl font-bold">Sugerir um local ou fotografia</h3>
              <form onSubmit={handleContributionSubmit} className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-sand/40 p-4 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <Label htmlFor="contrib-tipo" className="text-xs font-semibold">Tipo de Contribuição</Label>
                  <select
                    id="contrib-tipo"
                    value={contribTipo}
                    onChange={(e) => setContribTipo(e.target.value as "ficha_gratis" | "foto_real")}
                    className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="ficha_gratis">Nova Ficha Grátis (Património/Natureza)</option>
                    <option value="foto_real">Foto Real de Local Existente</option>
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <Label htmlFor="contrib-titulo" className="text-xs font-semibold">Nome do Local *</Label>
                  <Input
                    id="contrib-titulo"
                    required
                    placeholder="Ex: Capela de N. Sra. da Rocha"
                    value={contribTitulo}
                    onChange={(e) => setContribTitulo(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="sm:col-span-4">
                  <Label htmlFor="contrib-local" className="text-xs font-semibold">Concelho *</Label>
                  <select id="contrib-local" required value={contribLocal} onChange={e=>setContribLocal(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                    <option value="">Escolhe o concelho</option>
                    {NATIONAL_DISTRICTS.map(d=><optgroup key={d.id} label={d.label.pt}>{d.municipalities.map(m=><option key={m} value={m}>{m}</option>)}</optgroup>)}
                  </select>
                </div>
                <div className="sm:col-span-6">
                  <CommunityPhotoField id="contrib-foto" photo={originalPhoto} declared={photoDeclared} required={contribTipo==="foto_real"} onChange={(value,consent)=>{setOriginalPhoto(value);setPhotoDeclared(consent);}}/>

                </div>
                <div className="sm:col-span-6">
                  <Label htmlFor="contrib-desc" className="text-xs font-semibold">Notas / Coordenadas / Dica</Label>
                  <Input
                    id="contrib-desc"
                    placeholder="Ex: Acesso gratuito, vista sobre a falésia..."
                    value={contribDesc}
                    onChange={(e) => setContribDesc(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-12">
                  <Button type="submit" size="sm" disabled={contribSending || Boolean(originalPhoto&&!photoDeclared) || (contribTipo==="foto_real"&&!originalPhoto)} className="gap-1.5 rounded-full px-5 font-bold">
                    {contribTipo === "foto_real" ? <Camera className="h-3.5 w-3.5" /> : <MapPinPlus className="h-3.5 w-3.5" />}
                    {contribSending ? "A enviar..." : "Submeter para Curadoria"}
                  </Button>
                  {contribFeedback ? <span className="text-xs font-semibold text-free">{contribFeedback}</span> : null}
                </div>
              </form>

              {contributions.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase text-muted-foreground">As tuas contribuições submetidas</p>
                  <ul className="divide-y divide-border rounded-xl border border-border bg-background/60 text-xs">
                    {contributions.map((item) => {
                      const approved = item.estado === "aprovado" || item.estado === "ativo";
                      return (
                        <li key={item.slug} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                          <span className="font-medium text-foreground">
                            {item.titulo} <span className="text-muted-foreground">• {item.localidade}</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                              approved ? "bg-free/15 text-free" : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {approved ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                            {approved ? "Aprovada" : item.estado === "rejeitado" ? "Rejeitada" : "Em Revisão"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              {!ambassadorUnlocked ? (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/40 p-4 text-xs text-muted-foreground">
                  <Lock className="h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-bold text-foreground">
                      Perfil Público de Embaixador • Bloqueado ({approvedCount}/{goal})
                    </p>
                    <p className="mt-0.5">
                      Quando tiveres 5 contribuições aprovadas, desbloqueias aqui o editor com a tua <strong>foto de perfil, nome, país e link público exclusivo</strong>.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleProfileSave} className="space-y-3 rounded-xl border-2 border-free/40 bg-free-soft/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-free uppercase">
                      <Award className="h-4 w-4" />
                      Perfil Público de Embaixador Desbloqueado!
                    </span>
                    <a
                      href={ambassadorPublicLink}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-primary underline"
                    >
                      Ver Minha Página Pública →
                    </a>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="emb-nome" className="text-xs font-semibold">Nome Público *</Label>
                      <Input
                        id="emb-nome"
                        required
                        value={embNome}
                        onChange={(e) => setEmbNome(e.target.value)}
                        className="mt-1 bg-background"
                      />
                    </div>
                    <div>
                      <Label htmlFor="emb-pais" className="text-xs font-semibold">País / Região *</Label>
                      <Input
                        id="emb-pais"
                        required
                        placeholder="Ex: Portugal • Algarve"
                        value={embPais}
                        onChange={(e) => setEmbPais(e.target.value)}
                        className="mt-1 bg-background"
                      />
                    </div>
                    <div>
                      <Label htmlFor="emb-foto" className="text-xs font-semibold">URL da Foto de Perfil</Label>
                      <Input
                        id="emb-foto"
                        placeholder="https://... (.jpg ou .png)"
                        value={embFoto}
                        onChange={(e) => setEmbFoto(e.target.value)}
                        className="mt-1 bg-background"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label htmlFor="emb-bio" className="text-xs font-semibold">Apresentação Curta (Bio)</Label>
                      <Input
                        id="emb-bio"
                        placeholder="Ex: Guia local e apaixonado pelo Algarve autêntico..."
                        value={embBio}
                        onChange={(e) => setEmbBio(e.target.value)}
                        className="mt-1 bg-background"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button type="submit" size="sm" disabled={embSaving} className="rounded-full px-6 font-bold">
                      {embSaving ? "A guardar..." : "Guardar Perfil de Embaixador"}
                    </Button>
                    {embFeedback ? <span className="text-xs font-semibold text-free">{embFeedback}</span> : null}
                  </div>
                </form>
              )}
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
                      <strong>Patamar Avançado (15+ adesões):</strong> 20% sobre cada subscrição paga.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-free" />
                    <span>
                      <strong>Controlo e Levantamento:</strong> Cada adesão com o código <code>{unlockedCode}</code> fica registada. Podes pedir levantamento a partir de <strong>50 €</strong> acumulados.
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

