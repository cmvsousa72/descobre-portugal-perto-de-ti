import { createFileRoute } from "@tanstack/react-router";
import { Building2, Check, Copy, Download, Heart, ImagePlus, Printer, Share2, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import heroPortugal from "@/assets/hero-portugal.webp";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DISCOVERY_AREAS, areaByKey, areaKey, resolveDiscoveryArea, setDiscoveryParams } from "@/lib/discovery-context";
import { recordMetric } from "@/lib/pt365-metrics";
import { getStoredAffiliateRef } from "@/lib/affiliate-tracking";
import { registerQrPartner, recordQrPartnerAction, qrUpgradeUrl, qrPartnerInputError, type QrPartnerRegistration } from "@/lib/qr-partners";

const SITE_URL = "https://portugal365.pt";

const PRESET_PHOTOS = [
  {
    label: "Costa & Falésias",
    url: heroPortugal,
  },
];

const SOCIAL_MESSAGES = [
  "Lembrei-me de ti, vamos?",
  "Há tanto de Portugal para descobrirmos juntos!",
  "Escolhe um lugar e eu trato do roteiro.",
];

interface KitQrSearch {
  anfitriao?: string;
  negocio?: string;
  local?: string;
  distrito?: string;
  concelho?: string;
  ref?: string;
}

export const Route = createFileRoute("/kit-qr")({
  validateSearch: (search: Record<string, unknown>): KitQrSearch => {
    const ref = search["ref"];
    return {
      ...(typeof ref === "string" && ref.trim() ? { ref: ref.trim().slice(0, 80) } : {}),
      ...(typeof search["anfitriao"] === "string" ? { anfitriao: search["anfitriao"].slice(0, 60) } : {}),
      ...(typeof search["negocio"] === "string" ? { negocio: search["negocio"].slice(0, 60) } : {}),
      ...(typeof search["distrito"] === "string" ? { distrito: search["distrito"].slice(0,40) } : {}),
      ...(typeof search["concelho"] === "string" ? { concelho: search["concelho"].slice(0,80) } : {}),
      ...(typeof search["local"] === "string" ? { local: search["local"].slice(0, 60) } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Kit QR GRÁTIS — Portugal365" },
      {
        name: "description",
        content:
          "Crie e imprima um cartaz com QR Code GRÁTIS para partilhar o guia Portugal365 no seu alojamento, estabelecimento ou com amigos e família.",
      },
      { property: "og:title", content: "Kit QR GRÁTIS — Portugal365" },
      {
        property: "og:description",
        content:
          "Crie e imprima um cartaz com QR Code GRÁTIS para partilhar o guia Portugal365 no seu alojamento, estabelecimento ou com amigos e família.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/kit-qr` },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/kit-qr` }],
  }),
  component: KitQrPage,
});
function KitQrPage() {
  const search = Route.useSearch();
  const isSocialFromUrl = Boolean(search.negocio && search.negocio.toLowerCase().includes("pessoal"));
  const [mode, setMode] = useState<"business" | "social">(isSocialFromUrl ? "social" : "business");
  const [hostName, setHostName] = useState(search.anfitriao ?? "");
  const [businessType, setBusinessType] = useState(isSocialFromUrl ? "" : (search.negocio ?? ""));
  const [locationLabel, setLocationLabel] = useState(search.local ?? "");
  const [areaSelection, setAreaSelection] = useState(() => { const area = resolveDiscoveryArea(search.concelho ?? search.local, search.distrito); return area ? areaKey(area) : ""; });
  const selectedArea = areaByKey(areaSelection) ?? resolveDiscoveryArea(locationLabel);
  const [shareOrigin,setShareOrigin] = useState(SITE_URL);
  useEffect(() => {
    if (!["portugal365.pt","www.portugal365.pt"].includes(window.location.hostname)) setShareOrigin(window.location.origin);
  },[]);
  const [socialMsg, setSocialMsg] = useState(SOCIAL_MESSAGES[0] ?? "Vamos descobrir Portugal?");
  const [photoUrl, setPhotoUrl] = useState<string>(heroPortugal);
  const [format, setFormat] = useState<"a5" | "a6" | "a7">("a5");
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState(false);
  const [storedRef,setStoredRef]=useState("");
  useEffect(()=>setStoredRef(getStoredAffiliateRef()),[]);
  const refCode = search.ref ?? storedRef;
  const [publishConsent,setPublishConsent]=useState(false);
  const [partner,setPartner]=useState<{signature:string;registration:QrPartnerRegistration}|null>(null);
  const [registering,setRegistering]=useState(false);
  const [registrationMessage,setRegistrationMessage]=useState("");
  const signature=JSON.stringify([hostName.trim(),businessType.trim(),selectedArea?areaKey(selectedArea):""]);
  const activePartner=mode==="business" && partner?.signature===signature && Date.parse(partner.registration.expira_em)>Date.now() ? partner.registration : null;

  const shareUrl = useMemo(() => {
    const url = new URL("/", shareOrigin);
    url.searchParams.set("qr","1");
    if (activePartner) {
      url.searchParams.set("parceiro_qr",activePartner.id);
      if(activePartner.afiliado_ref) url.searchParams.set("ref",activePartner.afiliado_ref);
    } else if (refCode) url.searchParams.set("ref", refCode);
    const cleanHost = hostName.trim();
    if (cleanHost) url.searchParams.set("anfitriao", cleanHost.slice(0, 60));
    if (mode === "business") {
      const cleanType = businessType.trim();
      if (cleanType) url.searchParams.set("negocio", cleanType.slice(0, 60));
      const cleanLoc = locationLabel.trim();
      if (cleanLoc) url.searchParams.set("local", cleanLoc.slice(0, 60));
      setDiscoveryParams(url.searchParams, selectedArea);
    } else {
      const cleanMsg = socialMsg.trim();
      if (cleanMsg) url.searchParams.set("msg", cleanMsg.slice(0, 90));
    }
    return url.toString();
  }, [refCode, hostName, businessType, locationLabel, socialMsg, mode, shareOrigin, selectedArea, activePartner]);

  useEffect(() => {
    let cancelled = false;
    setQrDataUrl("");
    setQrError(false);

    void import("qrcode")
      .then(({ toDataURL }) => toDataURL(shareUrl, { errorCorrectionLevel: "M", margin: 4, width: 512 }))
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  const handlePhotoUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhotoUrl(reader.result);
    };
    reader.onerror = () => setPhotoUrl(heroPortugal);
    reader.readAsDataURL(file);
  };
  const preparePartner = async () => {
    if(mode!=="business"||!publishConsent) return {url:shareUrl,registration:activePartner,created:false};
    if(activePartner && Date.parse(activePartner.expira_em)>Date.now())return {url:shareUrl,registration:activePartner,created:false};
    const invalid=qrPartnerInputError(hostName,businessType,selectedArea);
    if(invalid){setRegistrationMessage(invalid);return null;}
    setRegistering(true);setRegistrationMessage("");
    try {
      const registration=await registerQrPartner(hostName,businessType,selectedArea,true,refCode);
      setPartner({signature,registration});
      const url=new URL(shareUrl);url.searchParams.set("parceiro_qr",registration.id);
      url.searchParams.delete("ref");
      if(registration.afiliado_ref)url.searchParams.set("ref",registration.afiliado_ref);
      setRegistrationMessage(registration.existente?"A ficha já existe; os 30 dias originais mantêm-se.":"Ficha publicada por 30 dias. O QR já tem identificação própria.");
      return {url:url.toString(),registration,created:true};
    }catch(error){setRegistrationMessage((error as Error).message);return null;}
    finally{setRegistering(false);}
  };
  const recordQrActivity = (action: "qr_print"|"qr_download"|"qr_share",id?:string) => {
    recordMetric(action, mode === "business" ? selectedArea : null);
    recordQrPartnerAction(id,action);
  };
  const handlePrint = async () => {
    const prepared=await preparePartner();if(!prepared)return;
    if(prepared.created){setRegistrationMessage("Ficha criada. Espera que o QR atualizado apareça e volta a clicar em Imprimir.");return;}
    const poster=document.getElementById("qr-poster");
    const images=poster?Array.from(poster.querySelectorAll("img")):[];
    await Promise.all(images.map(image=>image.decode().catch(()=>undefined)));
    recordQrActivity("qr_print",prepared.registration?.id);
    window.print();
  };
  const handleDownloadPng = async () => {
    const prepared=await preparePartner();if(!prepared)return;
    try{
      const dataUrl=await import("qrcode").then(({toDataURL})=>toDataURL(prepared.url,{errorCorrectionLevel:"M",margin:4,width:512}));
      const link=document.createElement("a");link.href=dataUrl;link.download=`qr-portugal365-${format}.png`;
      document.body.appendChild(link);link.click();link.remove();
      recordQrActivity("qr_download",prepared.registration?.id);
    }catch{setRegistrationMessage("Não foi possível descarregar o QR. Tenta novamente.");}
  };
  const handleCopyLink = async () => {
    const prepared=await preparePartner();if(!prepared)return;
    try {
      await navigator.clipboard.writeText(prepared.url);
      recordQrActivity("qr_share",prepared.registration?.id);
      setCopied(true);window.setTimeout(()=>setCopied(false),2000);
    }catch{setCopied(false);setRegistrationMessage("O navegador não permitiu copiar. Tenta novamente.");}
  };
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="print:hidden"><SiteHeader currentPath="/kit-qr" /></div>
      <style>{`@media print { @page { size: ${format === "a5" ? "148mm 210mm" : format === "a6" ? "105mm 148mm" : "74mm 105mm"}; margin: 0; } }`}</style>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 print:m-0 print:p-0">
        <div className="mx-auto mb-8 max-w-3xl text-center print:hidden">
          <p className="mb-2 text-xs font-bold tracking-widest text-primary uppercase">Ferramenta GRÁTIS</p>
          <h1 className="font-display text-3xl leading-tight font-bold sm:text-4xl">O seu Kit QR Portugal365</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Personalize o cartaz, aponte a câmara ao QR Code e partilhe descobertas GRÁTIS em qualquer canto de Portugal.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs lg:col-span-6 print:hidden">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode("business")}
                className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl border-2 p-3.5 text-left transition-colors ${
                  mode === "business"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40"
                }`}
              >
                <Building2 className="h-5 w-5 text-primary" />
                <span className="font-display text-sm font-bold">Estabelecimento</span>
                <span className="text-[11px] leading-tight">AL, Café, Restaurante, Táxi</span>
              </button>

              <button
                type="button"
                onClick={() => setMode("social")}
                className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl border-2 p-3.5 text-left transition-colors ${
                  mode === "social"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40"
                }`}
              >
                <Heart className="h-5 w-5 text-primary" />
                <span className="font-display text-sm font-bold">Partilha Pessoal</span>
                <span className="text-[11px] leading-tight">Amigos e família (não afiliado)</span>
              </button>
            </div>

            {mode === "business" ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="host-name">Nome do Espaço / Alojamento / Serviço</Label>
                  <Input
                    id="host-name"
                    maxLength={60}
                    placeholder="Ex: Casa da Serra"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="biz-type">Tipo de Negócio / Categoria</Label>
                  <Input
                    id="biz-type"
                    maxLength={60}
                    placeholder="Ex: Alojamento Local"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="loc-label">Localidade no Cartaz</Label>
                  <Input
                    id="loc-label"
                    placeholder="Ex: Sintra"
                    value={locationLabel}
                    onChange={(e) => {setLocationLabel(e.target.value);setAreaSelection("");}}
                  />
                </div>
                <label className="block space-y-1.5 text-sm font-medium">Concelho que o visitante irá explorar
                  <select className="block h-10 w-full rounded-md border bg-background px-2" value={selectedArea ? areaKey(selectedArea) : ""} onChange={(e) => {setAreaSelection(e.target.value);const area=areaByKey(e.target.value);if(area) setLocationLabel(area.municipality);else setLocationLabel("");}}>
                    <option value="">Portugal inteiro</option>
                    {DISCOVERY_AREAS.map((area) => <option key={areaKey(area)} value={areaKey(area)}>{area.municipality} · {area.district.replaceAll("_"," ")}</option>)}
                  </select>
                  <span className="block text-xs text-muted-foreground">Ao ler o QR, o guia abre diretamente nas descobertas gratuitas desse concelho.</span>
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sender-name">O teu nome (opcional)</Label>
                  <Input
                    id="sender-name"
                    placeholder="Ex: Maria Santos"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Mensagem de Convite</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {SOCIAL_MESSAGES.map((msg) => (
                      <button
                        key={msg}
                        type="button"
                        onClick={() => setSocialMsg(msg)}
                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          socialMsg === msg
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-primary/50"
                        }`}
                      >
                        {msg}
                      </button>
                    ))}
                  </div>
                  <Input
                    placeholder="Ou escreve a tua frase..."
                    value={socialMsg}
                    onChange={(e) => setSocialMsg(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <Label>Fotografia de Fundo do Cartaz</Label>
              <div className="grid grid-cols-3 gap-2">
                {PRESET_PHOTOS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setPhotoUrl(preset.url)}
                    className={`overflow-hidden rounded-xl border-2 text-left transition ${
                      photoUrl === preset.url ? "border-primary" : "border-border opacity-80 hover:opacity-100"
                    }`}
                  >
                    <img src={preset.url} alt={preset.label} width={300} height={112} loading="lazy" className="h-14 w-full object-cover" />
                    <p className="truncate p-1.5 text-[10px] font-semibold">{preset.label}</p>
                  </button>
                ))}
              </div>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold hover:bg-accent">
                <ImagePlus className="h-4 w-4 text-primary" />
                Carregar Foto Própria do Espaço
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
            </div>

            <div className="space-y-2">
              <Label>Formato de Impressão</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "a5", title: "Cartaz A5", sub: "Receção / Mesa" },
                    { id: "a6", title: "Autocolante A6", sub: "Porta / Montra" },
                    { id: "a7", title: "Mini A7", sub: "Chaveiro / Quarto" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormat(item.id)}
                    className={`cursor-pointer rounded-xl border p-2.5 text-center transition ${
                      format === item.id
                        ? "border-primary bg-primary/10 font-semibold text-primary"
                        : "border-border bg-background text-foreground hover:border-primary/40"
                    }`}
                  >
                    <span className="block text-xs font-bold">{item.title}</span>
                    <span className="block text-[10px] text-muted-foreground">{item.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {mode==="business" && <div className="space-y-3 rounded-xl border border-free/40 bg-free-soft/60 p-4 print:hidden">
              <h2 className="font-display text-lg font-bold">Ficha gratuita durante 30 dias</h2>
              <p className="text-sm text-muted-foreground">Ao criares ou descarregares o QR com esta opção selecionada, publicamos apenas o nome comercial, categoria, concelho e QR. Não incluas números de telefone, NIF, emails ou outros contactos nos campos públicos. A ficha é publicada automaticamente, sem aprovação prévia. É uma pré-adesão não verificada, sem pagamento nem renovação automática. A fotografia do cartaz fica no teu dispositivo; no site será usado o QR, ou uma fotografia validada pela curadoria.</p>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={publishConsent} onChange={e=>setPublishConsent(e.target.checked)}/><span>Represento este estabelecimento e autorizo a publicação destes dados comerciais por 30 dias.</span></label>
              <Button type="button" variant="free" className="w-full" disabled={!publishConsent||registering||!!activePartner} onClick={()=>void preparePartner()}>{activePartner?"Ficha criada":registering?"A criar ficha…":"Criar ficha grátis + QR"}</Button>
              {activePartner&&selectedArea&&<div className="space-y-1 text-sm"><p>Disponível até {new Date(activePartner.expira_em).toLocaleDateString("pt-PT")}.</p><a className="font-semibold text-primary underline" href={qrUpgradeUrl({id:activePartner.id,nome:hostName.trim(),area:areaKey(selectedArea),afiliado_ref:activePartner.afiliado_ref})}>Quero uma ficha comercial completa</a></div>}
              {registrationMessage&&<p role="status" className="text-sm">{registrationMessage}</p>}
            </div>}
            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="button" onClick={() => void handlePrint()} disabled={!qrDataUrl || qrError || registering} className="flex-1 gap-2 rounded-full">
                <Printer className="h-4 w-4" />
                Imprimir / PDF
              </Button>
              <Button type="button" variant="outline" onClick={()=>void handleDownloadPng()} disabled={!qrDataUrl || qrError || registering} className="gap-2 rounded-full">
                <Download className="h-4 w-4" />
                Baixar QR
              </Button>
              <Button type="button" variant="outline" onClick={()=>void handleCopyLink()} disabled={registering} className="gap-2 rounded-full">
                {copied ? <Check className="h-4 w-4 text-free" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copiado!" : "Copiar Link"}
              </Button>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center lg:col-span-6">
            <div
              id="qr-poster"
              data-testid="qr-poster"
              data-format={format}
              className={`relative overflow-hidden rounded-3xl border-4 border-card bg-[#FAF6EE] text-foreground shadow-2xl transition-all print:border-2 print:border-black print:shadow-none ${
                format === "a5"
                  ? "w-full max-w-[420px]"
                  : format === "a6"
                    ? "w-full max-w-[340px]"
                    : "w-full max-w-[280px]"
              }`}
            >
              <div data-testid="qr-poster-photo-area" className={`relative w-full overflow-hidden bg-primary ${format === "a7" ? "h-36" : "h-48"}`}>
                <img
                  src={photoUrl}
                  alt="Portugal365"
                  data-testid="qr-poster-photo"
                  width={1200}
                  height={630}
                  fetchPriority="high"
                  decoding="async"
                  onError={() => {
                    if (photoUrl !== heroPortugal) setPhotoUrl(heroPortugal);
                  }}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold tracking-wide text-primary uppercase shadow-xs">
                  <Sparkles className="h-3 w-3" />
                  PORTUGAL 365 • GRÁTIS
                </div>
                <div className="absolute inset-x-4 bottom-3 text-white">
                  <p className="font-display text-xl leading-tight font-extrabold tracking-tight drop-shadow-sm sm:text-2xl">
                    {mode === "business"
                      ? hostName.trim() || "O Seu Guia Local de Portugal"
                      : socialMsg.trim() || "Lembrei-me de ti, vamos?"}
                  </p>
                  <p className="mt-1 text-xs font-medium text-white/95">
                    {mode === "business"
                      ? [businessType.trim(), locationLabel.trim()].filter(Boolean).join(" • ") || "Portugal"
                      : hostName.trim()
                        ? `Partilha de ${hostName.trim()}`
                        : "Guia GRÁTIS para partilhar com amigos e família"}
                  </p>
                </div>
              </div>

              <div data-testid="qr-poster-content" className="flex flex-col items-center px-6 py-5 text-center">
                <p className="text-xs font-semibold text-foreground/90 sm:text-sm">
                  {mode === "business"
                    ? "Aponta a câmara e descobre praias, trilhos, cultura GRÁTIS e experiências locais ao teu redor:"
                    : "Lê o QR Code no telemóvel para explorarmos juntos os tesouros GRÁTIS de Portugal:"}
                </p>

                <div className="my-4 rounded-2xl border-2 border-border bg-white p-3 shadow-sm">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR Code Portugal365"
                      data-testid="qr-code-image"
                      width={512}
                      height={512}
                      decoding="async"
                      className={format === "a7" ? "h-36 w-36" : "h-44 w-44"}
                    />
                  ) : (
                    <div
                      role="status"
                      className={`${format === "a7" ? "h-36 w-36" : "h-44 w-44"} flex items-center justify-center p-4 text-center text-xs text-muted-foreground`}
                    >
                      {qrError ? "Não foi possível gerar o QR. Atualiza a página." : "A gerar QR…"}
                    </div>
                  )}
                </div>

                <div className="rounded-full bg-primary px-4 py-1 text-xs font-bold tracking-wide text-primary-foreground">
                  portugal365.pt
                </div>
                <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                  Guia de Portugal: Joias GRÁTIS & Operadores Locais • 0% Comissões
                </p>
                {refCode ? (
                  <p className="mt-1 text-[10px] text-muted-foreground/70">Ref: {refCode}</p>
                ) : null}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground print:hidden">
              <Share2 className="h-3.5 w-3.5 text-primary" />
              <span>
                Dica: Podes baixar a imagem do QR Code ou imprimir diretamente em {format.toUpperCase()}.
              </span>
            </div>
          </div>
        </div>
      </main>

      <div className="print:hidden">
        <SiteFooter />
      </div>
    </div>
  );
}
