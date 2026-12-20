import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CheckCircle2, ImagePlus, Loader2, Lock, Save, Search, Upload } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  searchCuradoriaPlaces,
  updateCuradoriaPhoto,
  uploadCuradoriaPhoto,
  type CuradoriaItem,
} from "@/lib/curadoria.functions";

export const Route = createFileRoute("/admin/curadoria")({
  head: () => ({
    meta: [
      { title: "Curadoria de Fotos — Portugal365" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CuradoriaAdminPage,
});

function CuradoriaAdminPage() {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CuradoriaItem[]>([]);
  const [selected, setSelected] = useState<CuradoriaItem | null>(null);
  const [newUrl, setNewUrl] = useState("");
  const [searching, setSearching] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const runSearch = useServerFn(searchCuradoriaPlaces);
  const runUpload = useServerFn(uploadCuradoriaPhoto);
  const runUpdate = useServerFn(updateCuradoriaPhoto);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setError(null);
    setUnlocked(true);
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setError(null);
    setSuccess(null);
    setSearching(true);
    try {
      const items = await runSearch({ data: { pin, query } });
      setResults(items);
      if (items.length === 1 && items[0]) {
        selectItem(items[0]);
      } else {
        setSelected(null);
      }
      if (items.length === 0) {
        setError("Nenhuma ficha encontrada com esse nome, concelho ou link.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao pesquisar fichas.");
    } finally {
      setSearching(false);
    }
  };

  const selectItem = (item: CuradoriaItem) => {
    setSelected(item);
    setNewUrl(item.fotoAtual);
    setError(null);
    setSuccess(null);
  };
  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setError("Formato inválido. Usa JPG, PNG ou WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("A imagem não pode ultrapassar 5 MB.");
      return;
    }

    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result ?? "");
          const comma = res.indexOf(",");
          resolve(comma >= 0 ? res.slice(comma + 1) : res);
        };
        reader.onerror = () => reject(new Error("Não foi possível ler o ficheiro."));
        reader.readAsDataURL(file);
      });

      const uploaded = await runUpload({
        data: {
          pin,
          slug: selected.slug,
          fileName: file.name,
          mimeType: file.type,
          base64,
        },
      });
      setNewUrl(uploaded.url);
      setSuccess("Imagem enviada para o Supabase Storage! Clica em 'Guardar na Ficha' para aplicar.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no envio da imagem.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const cleanUrl = newUrl.trim();
    if (!cleanUrl.startsWith("https://")) {
      setError("O endereço da foto tem de começar por https://");
      return;
    }

    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      await runUpdate({
        data: {
          pin,
          id: selected.id,
          slug: selected.slug,
          tabela: selected.tabela,
          colunaFoto: selected.colunaFoto,
          novaUrl: cleanUrl,
        },
      });
      const updatedItem: CuradoriaItem = { ...selected, fotoAtual: cleanUrl };
      setSelected(updatedItem);
      setResults((prev) => prev.map((it) => (it.slug === updatedItem.slug ? updatedItem : it)));
      setSuccess("Foto atualizada com sucesso na base de dados!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar a foto.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/admin/curadoria" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Portugal365
        </Link>

        <div className="mt-4 space-y-2">
          <h1 className="font-display text-3xl font-bold text-foreground">Curadoria Rápida de Fotos</h1>
          <p className="text-sm text-muted-foreground">
            Pesquisa qualquer ficha gratuita pelo nome ou cola o link do site para substituir a foto 1 a 1 com segurança.
          </p>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="mt-8 max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2 text-primary">
              <Lock className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold">Acesso Restrito</h2>
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-pin">PIN de Administração</Label>
              <Input
                id="admin-pin"
                type="password"
                placeholder="Introduz o PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full rounded-full">
              Entrar no Painel
            </Button>
          </form>
        ) : (
          <div className="mt-8 space-y-6">
            <form onSubmit={handleSearch} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs sm:flex-row">
              <Input
                placeholder="Ex: Alameda da Carvalha, Mafra ou https://portugal365.pt..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" disabled={searching} className="gap-2 rounded-full px-6">
                {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Pesquisar Ficha
              </Button>
            </form>

            {error ? (
              <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                {error}
              </div>
            ) : null}

            {success ? (
              <div className="flex items-center gap-2 rounded-xl border border-free/40 bg-free-soft p-4 text-sm font-medium text-free">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>{success}</span>
              </div>
            ) : null}

            {results.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Resultados ({results.length}) — clica para editar
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {results.map((item) => (
                    <button
                      key={`${item.tabela}-${item.slug}`}
                      type="button"
                      onClick={() => selectItem(item)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                        selected?.slug === item.slug
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card hover:border-primary/50"
                      }`}
                    >
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                        {item.fotoAtual ? (
                          <img src={item.fotoAtual} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
                            Sem foto
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-foreground">{item.nome}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.concelho} • {item.tabela}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {selected ? (
              <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                  <div>
                    <p className="text-xs font-semibold text-primary uppercase">
                      {selected.concelho} · Tabela: {selected.tabela}
                    </p>
                    <h2 className="font-display text-2xl font-bold">{selected.nome}</h2>
                  </div>
                  <Link
                    to="/local/$slug"
                    params={{ slug: selected.slug }}
                    target="_blank"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Abrir ficha no site ↗
                  </Link>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Foto Atual</p>
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-muted">
                      {selected.fotoAtual ? (
                        <img src={selected.fotoAtual} alt={selected.nome} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                          Sem foto definida
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-primary uppercase">Pré-visualização Nova Foto</p>
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-primary/40 bg-muted">
                      {newUrl.startsWith("https://") ? (
                        <img src={newUrl} alt="Pré-visualização" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                          Carrega ou cola um link https://
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl bg-sand/50 p-4">
                  <Label className="flex items-center gap-2 font-semibold">
                    <ImagePlus className="h-4 w-4 text-primary" />
                    Opção A: Enviar ficheiro do computador / telemóvel (JPG, PNG, WebP até 5 MB)
                  </Label>
                  <div className="flex items-center gap-3">
                    <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} disabled={uploading} />
                    {uploading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <Upload className="h-5 w-5 text-muted-foreground" />}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nova-foto-url">Opção B: Ou cola diretamente o URL da foto (https://...)</Label>
                  <Input
                    id="nova-foto-url"
                    placeholder="https://..."
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" size="lg" disabled={saving || uploading} className="gap-2 rounded-full px-8">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Guardar na Ficha
                </Button>
              </form>
            ) : null}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
