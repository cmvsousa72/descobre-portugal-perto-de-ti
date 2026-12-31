import { Check, Loader2, Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  buildRecordPatch,
  getFieldKind,
  READ_ONLY_RECORD_FIELDS,
  toDraftValue,
  type RecordDraft,
} from "@/lib/crm-record";
import { supabase } from "@/lib/supabase";
import { isPhotoProductionHost, isPhotoTable } from "@/lib/crm-photos";

export interface CrmRecordTarget {
  table: string;
  id: string;
  slug: string;
  title: string;
}

export interface CrmRecordAction {
  label: string;
  patch: Record<string, unknown>;
  tone: "approve" | "reject";
}

interface CrmRecordEditorProps {
  target: CrmRecordTarget | null;
  actions?: CrmRecordAction[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onReviewPhoto?: (target: CrmRecordTarget) => void;
}

const LONG_TEXT = /^(descricao|bio|conteudo|horarios|acessibilidade|texto)/;
const PHOTO_FIELD = /^(imagem_url|foto_capa|foto_url)$/;

/** Opens one database record with every column editable, and saves only what changed. */
export function CrmRecordEditor({ target, actions = [], onClose, onSaved, onReviewPhoto }: CrmRecordEditorProps) {
  const [row, setRow] = useState<Record<string, unknown> | null>(null);
  const [draft, setDraft] = useState<RecordDraft>({});
  const [advanced,setAdvanced]=useState(false);
  const [match, setMatch] = useState<{ column: "id" | "slug"; value: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const test = typeof window === "undefined" || !isPhotoProductionHost(window.location.hostname);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!target || !supabase) return;
    let cancelled = false;
    const client = supabase;
    setRow(null);
    setAdvanced(false);
    setMatch(null);
    setMsg(null);
    setLoading(true);
    void (async () => {
      const cleanId = target.id.includes(":") ? (target.id.split(":")[1] ?? "") : target.id;
      const attempts: Array<{ column: "id" | "slug"; value: string }> = [];
      if (cleanId) attempts.push({ column: "id", value: cleanId });
      if (!cleanId && target.slug) attempts.push({ column: "slug", value: target.slug });
      let lastError = "";
      for (const attempt of attempts) {
        const { data, error } = await client.from(target.table).select("*").eq(attempt.column, attempt.value).limit(2);
        if (cancelled) return;
        if (error) {
          lastError = error.message;
          continue;
        }
        const found = (data?.length === 1 ? data[0] : null) as Record<string, unknown> | null;
        if (found) {
          setRow(found);
          setDraft(Object.fromEntries(Object.entries(found).map(([key, value]) => [key, toDraftValue(value)])));
          setMatch(typeof found["id"] === "string" ? {column:"id",value:found["id"]} : attempt);
          setLoading(false);
          return;
        }
      }
      setMsg({ ok: false, text: lastError || "Não foi possível abrir esta ficha na base de dados." });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [target]);

  const save = async (extra: Record<string, unknown> = {}) => {
    if (!supabase || !row || !match || !target) return;
    setMsg(null);
    const result = buildRecordPatch(row, draft);
    if (!result.ok) {
      setMsg({ ok: false, text: result.message });
      return;
    }
    const patch = { ...result.patch, ...extra };
    if (isPhotoTable(target.table)) delete patch["imagem_url"];
    if (test) {
      setMsg({ok:true,text:"Simulação: nenhuma ficha foi alterada."});
      return;
    }
    if (Object.keys(patch).length === 0) {
      setMsg({ ok: true, text: "Não há alterações por guardar." });
      return;
    }
    setSaving(true);
    try {
      let update = supabase.from(target.table).update(patch).eq(match.column, match.value);
      if (typeof row["updated_at"] === "string") update=update.eq("updated_at",row["updated_at"]);
      const { data, error } = await update.select("*");
      if (error) throw new Error(error.message);
      const updated = (data?.length === 1 ? data[0] : null) as Record<string, unknown> | null;
      if (!updated) {
        throw new Error("A base de dados não aceitou a alteração. Sincroniza a ficha e confirma a sessão de administrador e as permissões desta tabela.");
      }
      setRow(updated);
      setDraft(Object.fromEntries(Object.entries(updated).map(([key, value]) => [key, toDraftValue(value)])));
      if (typeof updated["slug"] === "string" && match.column === "slug") setMatch({ column: "slug", value: updated["slug"] });
      setMsg({ ok: true, text: "Ficha guardada na base de dados." });
      await onSaved();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Erro ao guardar a ficha." });
    } finally {
      setSaving(false);
    }
  };

  const essentials=new Set(["nome","categoria","subtipo","tipo","distrito","concelho","freguesia","morada","latitude","longitude","descricao","descricao_pt","descricao_en","imagem_url","horarios","horario","website","contactos","fonte_oficial","verificado","estado_funcionamento","gratuito","preco","preco_min","preco_max","acesso","acessibilidade"]);
  const dirty=Boolean(row&&Object.keys(row).some(key=>draft[key]!==undefined&&draft[key]!==toDraftValue(row[key])));
  function leave(action:()=>void){if(saving)return;if(dirty&&!window.confirm("Descartar as alterações não guardadas desta ficha?"))return;action();}
  return (
    <Dialog open={target !== null} onOpenChange={(open) => {if(!open)leave(onClose);}}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Ficha completa — {target?.title}</DialogTitle>
          <DialogDescription>
            Edita os dados essenciais. Só os campos alterados são gravados; os restantes estão nas opções avançadas.
          </DialogDescription>
        </DialogHeader>

        {msg ? (
          <div
            role="status"
            className={`rounded-xl border p-3 text-xs font-medium ${
              msg.ok ? "border-free/40 bg-free-soft text-free" : "border-destructive/40 bg-destructive/10 text-destructive"
            }`}
          >
            {msg.text}
          </div>
        ) : null}

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />A abrir a ficha...
          </div>
        ) : null}

        {row ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{advanced?"Todos os campos":"Dados essenciais"}</p><Button type="button" size="sm" variant="outline" onClick={()=>setAdvanced(v=>!v)}>{advanced?"Mostrar apenas essenciais":"Opções avançadas"}</Button></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.keys(row).filter(key=>advanced||essentials.has(key)).map((key) => {
                const kind = getFieldKind(row[key], key);
                const value = draft[key];
                const fieldId = `crm-field-${key}`;
                if (key === "imagem_url" && target && isPhotoTable(target.table)) {
                  return <div key={key} className="space-y-2 sm:col-span-2 rounded-lg border p-3"><Label>Fotografia da ficha</Label><p className="text-xs text-muted-foreground">A decisão e a substituição são feitas na curadoria de fotografias, com histórico.</p>{typeof row[key]==="string" && row[key].startsWith("https://") && <img src={row[key]} alt={target.title} className="h-40 w-full rounded-lg object-contain"/>}{onReviewPhoto && <Button type="button" variant="outline" onClick={()=>leave(()=>onReviewPhoto(target))}>Rever fotografia</Button>}</div>;
                }
                if (READ_ONLY_RECORD_FIELDS.includes(key)) {
                  return (
                    <div key={key} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{key} (automático)</Label>
                      <p className="truncate rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">{String(row[key] ?? "—")}</p>
                    </div>
                  );
                }
                if (kind === "boolean") {
                  return (
                    <label key={key} htmlFor={fieldId} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-semibold">
                      <input
                        id={fieldId}
                        type="checkbox"
                        checked={value === true}
                        onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.checked }))}
                      />
                      {key}
                    </label>
                  );
                }
                const text = typeof value === "string" ? value : "";
                const long = kind === "json" || LONG_TEXT.test(key) || text.length > 90;
                return (
                  <div key={key} className={`space-y-1 ${long || PHOTO_FIELD.test(key) ? "sm:col-span-2" : ""}`}>
                    <Label htmlFor={fieldId} className="text-xs">
                      {key}
                    </Label>
                    {long ? (
                      <Textarea
                        id={fieldId}
                        rows={kind === "json" ? 4 : 3}
                        value={text}
                        onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                      />
                    ) : (
                      <Input
                        id={fieldId}
                        inputMode={kind === "number" ? "decimal" : "text"}
                        value={text}
                        onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                      />
                    )}
                    {PHOTO_FIELD.test(key) && /^https?:\/\//.test(text) ? (
                      <img src={text} alt={`Fotografia de ${target?.title ?? "ficha"}`} className="mt-1 h-40 w-full rounded-xl object-cover" />
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={()=>leave(onClose)}>Descartar e fechar</Button>
              {actions.map((action) => (
                <Button
                  key={action.label}
                  type="button"
                  size="sm"
                  variant={action.tone === "approve" ? "free" : "outline"}
                  disabled={saving}
                  onClick={() => void save(action.patch)}
                  className={`gap-1.5 rounded-full ${action.tone === "reject" ? "text-destructive" : ""}`}
                >
                  {action.tone === "approve" ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  {action.label}
                </Button>
              ))}
              <Button type="submit" size="sm" disabled={saving} className="gap-1.5 rounded-full">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {test?"Simular gravação":"Guardar alterações"}
              </Button>
            </div>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
