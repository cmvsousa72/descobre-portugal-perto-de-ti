import {
  ImageOff,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PILOT_PENDING_SLUGS,
  searchWikimediaForPlace,
  uploadFileToOfficialBucket,
  type CrmPlaceRecord,
  type WikiPhotoCandidate,
} from "@/lib/crm-curadoria";
import { supabase } from "@/lib/supabase";

interface CrmPlacesTabProps {
  places: CrmPlaceRecord[];
  onRefresh: () => Promise<void>;
}

type PlaceFilter = "pilot" | "missing" | "with_photo" | "all";

function emptyNewPlace(): CrmPlaceRecord {
  return {
    id: "",
    slug: "",
    nome: "",
    categoria: "culture",
    subtipo: "",
    distrito: "faro",
    concelho: "Silves",
    freguesia: "",
    morada: "",
    latitude: "",
    longitude: "",
    descricao: "",
    descricao_en: "",
    imagem_url: "",
    horarios: "",
    website: "",
    contactos: "",
    fonte_oficial: "",
    verificado: true,
    tabela: "recursos_turisticos",
  };
}

export function CrmPlacesTab({ places, onRefresh }: CrmPlacesTabProps) {
  const [filter, setFilter] = useState<PlaceFilter>("pilot");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<CrmPlaceRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [wikiQuery, setWikiQuery] = useState("");
  const [wikiPhotos, setWikiPhotos] = useState<WikiPhotoCandidate[]>([]);
  const [loadingWiki, setLoadingWiki] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const filteredPlaces = places.filter((p) => {
    if (filter === "pilot") {
      return PILOT_PENDING_SLUGS.includes(p.slug as (typeof PILOT_PENDING_SLUGS)[number]);
    }
    if (filter === "missing" && p.imagem_url) return false;
    if (filter === "with_photo" && !p.imagem_url) return false;

    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.nome.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.concelho.toLowerCase().includes(q) ||
      p.distrito.toLowerCase().includes(q) ||
      p.freguesia.toLowerCase().includes(q)
    );
  });

  const openEditor = async (place: CrmPlaceRecord) => {
    setIsCreating(false);
    setEditing({ ...place });
    setWikiQuery("");
    setWikiPhotos([]);
    setMsg(null);
    setLoadingWiki(true);
    try {
      const found = await searchWikimediaForPlace(place.nome, place.concelho, place.latitude, place.longitude);
      setWikiPhotos(found);
    } finally {
      setLoadingWiki(false);
    }
  };

  const openNewPlace = () => {
    setIsCreating(true);
    setEditing(emptyNewPlace());
    setWikiPhotos([]);
    setMsg(null);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploading(true);
    setMsg(null);
    try {
      const targetSlug = editing.slug || editing.nome || "local";
      const publicUrl = await uploadFileToOfficialBucket(targetSlug, file, file.type);
      if (!publicUrl) throw new Error("Erro ao carregar imagem para o Supabase Storage.");
      setEditing((prev) => (prev ? { ...prev, imagem_url: publicUrl } : null));
      setMsg({ ok: true, text: "Foto carregada! Clica em 'Guardar Ficha' para gravar na base de dados." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Falha no upload." });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleUseWikiCandidate = async (candidate: WikiPhotoCandidate) => {
    if (!editing) return;
    setUploading(true);
    setMsg(null);
    try {
      let finalUrl = candidate.thumbUrl;
      const res = await fetch(candidate.thumbUrl);
      if (res.ok) {
        const blob = await res.blob();
        const stored = await uploadFileToOfficialBucket(editing.slug || editing.nome, blob, blob.type);
        if (stored) finalUrl = stored;
      }
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              imagem_url: finalUrl,
              fonte_oficial: prev.fonte_oficial || "Wikimedia Commons / Wikipédia PT",
            }
          : null,
      );
      setMsg({ ok: true, text: "Foto importada! Clica em 'Guardar Ficha' para aplicar." });
    } finally {
      setUploading(false);
    }
  };
  const handleSavePlace = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !supabase) return;
    setSaving(true);
    setMsg(null);

    try {
      const cleanSlug =
        editing.slug.trim() ||
        editing.nome
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");

      const latNum = editing.latitude.trim() ? Number(editing.latitude) : null;
      const lngNum = editing.longitude.trim() ? Number(editing.longitude) : null;

      const recursoPayload: Record<string, unknown> = {
        slug: cleanSlug,
        nome: editing.nome.trim(),
        categoria: editing.categoria.trim() || "culture",
        subtipo: editing.subtipo.trim() || null,
        distrito: editing.distrito.trim().toLowerCase(),
        concelho: editing.concelho.trim(),
        freguesia: editing.freguesia.trim() || null,
        morada: editing.morada.trim() || null,
        latitude: Number.isFinite(latNum) ? latNum : null,
        longitude: Number.isFinite(lngNum) ? lngNum : null,
        descricao: editing.descricao.trim() || null,
        descricao_en: editing.descricao_en.trim() || null,
        imagem_url: editing.imagem_url.trim() || null,
        horarios: editing.horarios.trim() || null,
        website: editing.website.trim() || null,
        contactos: editing.contactos.trim() || null,
        fonte_oficial: editing.fonte_oficial.trim() || null,
        verificado: editing.verificado,
      };

      if (isCreating) {
        const { error } = await supabase.from("recursos_turisticos").insert(recursoPayload);
        if (error) throw new Error(error.message);
        setMsg({ ok: true, text: "Novo local criado e publicado com sucesso!" });
        setIsCreating(false);
      } else {
        const cleanId = editing.id.includes(":") ? (editing.id.split(":")[1] ?? editing.id) : editing.id;
        let lastErr = "";

        const { data: byId, error: idErr } = await supabase
          .from("recursos_turisticos")
          .update(recursoPayload)
          .eq("id", cleanId)
          .select("id");
        if (idErr) lastErr = idErr.message;

        if (!byId || byId.length === 0) {
          const { data: bySlug, error: slugErr } = await supabase
            .from("recursos_turisticos")
            .update(recursoPayload)
            .eq("slug", editing.slug)
            .select("slug");
          if (slugErr) lastErr = slugErr.message;

          if (!bySlug || bySlug.length === 0) {
            const legacyPhotoCol = editing.tabela === "monumentos" || editing.tabela === "miradouros" ? "foto_url" : "imagem_url";
            const { data: byOther, error: otherErr } = await supabase
              .from(editing.tabela)
              .update({
                nome: editing.nome.trim(),
                distrito: editing.distrito.trim().toLowerCase(),
                concelho: editing.concelho.trim(),
                descricao: editing.descricao.trim() || null,
                [legacyPhotoCol]: editing.imagem_url.trim() || null,
              })
              .eq("slug", editing.slug)
              .select("slug");
            if (otherErr) lastErr = otherErr.message;
            if (!byOther || byOther.length === 0) {
              throw new Error(lastErr || "Registo não encontrado para atualizar.");
            }
          }
        }
        setMsg({ ok: true, text: "Alterações guardadas com sucesso na base de dados!" });
      }
      await onRefresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Erro ao guardar." });
    } finally {
      setSaving(false);
    }
  };
  const handleDeletePlace = async () => {
    if (!editing || isCreating || !supabase) return;
    if (!window.confirm(`Tens a certeza que queres eliminar "${editing.nome}"?`)) return;
    setSaving(true);
    try {
      const cleanId = editing.id.includes(":") ? (editing.id.split(":")[1] ?? editing.id) : editing.id;
      await supabase.from(editing.tabela).delete().eq("id", cleanId);
      setEditing(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "pilot", label: "Zona Piloto Algarve" },
              { id: "missing", label: "Sem Foto" },
              { id: "with_photo", label: "Com Foto" },
              { id: "all", label: `Todos (${places.length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === f.id ? "bg-primary text-primary-foreground" : "bg-muted text-foreground/80 hover:bg-muted/80"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Button type="button" size="sm" onClick={openNewPlace} className="gap-1.5 rounded-full">
          <Plus className="h-4 w-4" />
          Criar Novo Local
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pesquisar por nome, slug, distrito, concelho ou freguesia..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="max-h-[720px] space-y-2 overflow-y-auto pr-1 lg:col-span-5">
          {filteredPlaces.slice(0, 80).map((item) => {
            const active = editing?.slug === item.slug && !isCreating;
            return (
              <button
                key={`${item.tabela}-${item.slug}`}
                type="button"
                onClick={() => openEditor(item)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  active ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40"
                }`}
              >
                {item.imagem_url ? (
                  <img src={item.imagem_url} alt={item.nome} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700">
                    <ImageOff className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-foreground">{item.nome}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.concelho} ({item.distrito}) • {item.categoria}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        <div className="lg:col-span-7">
          {!editing ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
              Seleciona qualquer ficha à esquerda para editar todos os campos e fotografias, ou clica em "Criar Novo Local".
            </div>
          ) : (
            <form onSubmit={handleSavePlace} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="font-display text-lg font-bold">
                  {isCreating ? "Novo Local no Guia" : `Editar Ficha (${editing.tabela})`}
                </h3>
                {!isCreating ? (
                  <Button type="button" variant="destructive" size="sm" onClick={handleDeletePlace} className="gap-1 rounded-full">
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </Button>
                ) : null}
              </div>

              {msg ? (
                <div className={`rounded-xl border p-3 text-xs font-medium ${msg.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800" : "border-destructive/40 bg-destructive/10 text-destructive"}`}>
                  {msg.text}
                </div>
              ) : null}

              <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-bold uppercase">Fotografia Real (Storage / URL / Wikipédia)</Label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    Carregar Foto do PC/Telemóvel
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
                <Input
                  placeholder="https://..."
                  value={editing.imagem_url}
                  onChange={(e) => setEditing({ ...editing, imagem_url: e.target.value })}
                />
                {editing.imagem_url ? (
                  <img src={editing.imagem_url} alt="Pré-visualização" className="h-40 w-full rounded-xl object-cover" />
                ) : null}

                <div className="flex gap-2 pt-1">
                  <Input
                    placeholder="Pesquisar foto na Wikipédia/Commons..."
                    value={wikiQuery}
                    onChange={(e) => setWikiQuery(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={loadingWiki}
                    onClick={async () => {
                      setLoadingWiki(true);
                      setWikiPhotos(await searchWikimediaForPlace(editing.nome, editing.concelho, editing.latitude, editing.longitude, wikiQuery));
                      setLoadingWiki(false);
                    }}
                    className="h-8 gap-1 text-xs"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Sugerir
                  </Button>
                </div>
                {wikiPhotos.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {wikiPhotos.slice(0, 6).map((wp) => (
                      <button
                        key={wp.thumbUrl}
                        type="button"
                        onClick={() => handleUseWikiCandidate(wp)}
                        className="group relative overflow-hidden rounded-lg border border-border"
                      >
                        <img src={wp.thumbUrl} alt={wp.title} className="h-16 w-full object-cover group-hover:opacity-80" />
                        <span className="absolute inset-x-0 bottom-0 truncate bg-black/65 px-1 py-0.5 text-[10px] text-white">Usar</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Nome *</Label>
                  <Input required value={editing.nome} onChange={(e) => setEditing({ ...editing, nome: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Slug (URL)</Label>
                  <Input value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Categoria (culture / nature / markets)</Label>
                  <Input value={editing.categoria} onChange={(e) => setEditing({ ...editing, categoria: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Subtipo</Label>
                  <Input value={editing.subtipo} onChange={(e) => setEditing({ ...editing, subtipo: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Distrito</Label>
                  <Input value={editing.distrito} onChange={(e) => setEditing({ ...editing, distrito: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Concelho</Label>
                  <Input value={editing.concelho} onChange={(e) => setEditing({ ...editing, concelho: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Freguesia</Label>
                  <Input value={editing.freguesia} onChange={(e) => setEditing({ ...editing, freguesia: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Morada</Label>
                  <Input value={editing.morada} onChange={(e) => setEditing({ ...editing, morada: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Latitude</Label>
                  <Input value={editing.latitude} onChange={(e) => setEditing({ ...editing, latitude: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Longitude</Label>
                  <Input value={editing.longitude} onChange={(e) => setEditing({ ...editing, longitude: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Horários</Label>
                  <Input value={editing.horarios} onChange={(e) => setEditing({ ...editing, horarios: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Contactos (Telefone / WhatsApp)</Label>
                  <Input value={editing.contactos} onChange={(e) => setEditing({ ...editing, contactos: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Website</Label>
                  <Input value={editing.website} onChange={(e) => setEditing({ ...editing, website: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Fonte Oficial</Label>
                  <Input value={editing.fonte_oficial} onChange={(e) => setEditing({ ...editing, fonte_oficial: e.target.value })} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Descrição (PT)</Label>
                  <Textarea rows={3} value={editing.descricao} onChange={(e) => setEditing({ ...editing, descricao: e.target.value })} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Descrição (EN)</Label>
                  <Textarea rows={2} value={editing.descricao_en} onChange={(e) => setEditing({ ...editing, descricao_en: e.target.value })} />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3">
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <input type="checkbox" checked={editing.verificado} onChange={(e) => setEditing({ ...editing, verificado: e.target.checked })} />
                  Verificado / Visível no Guia
                </label>
                <Button type="submit" disabled={saving} className="gap-1.5 rounded-full">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Guardar Ficha
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
