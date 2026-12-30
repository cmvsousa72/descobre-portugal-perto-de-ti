import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readCommunityPhoto } from "@/lib/community-photo";

export function CommunityPhotoField({id,photo,declared,onChange,required=false}:{id:string;photo:string;declared:boolean;onChange:(photo:string,declared:boolean)=>void;required?:boolean}) {
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  return <div className="space-y-2 rounded-xl border bg-card p-3">
    <Label htmlFor={id}>Fotografia original {required?"*":"(opcional)"}</Label>
    <Input key={photo?"loaded":"empty"} id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={async event=>{
      const file=event.target.files?.[0]; if(!file)return;
      setLoading(true);setError("");onChange("",false);
      try { onChange(await readCommunityPhoto(file),false); }
      catch(e){setError(e instanceof Error?e.message:"Erro ao ler fotografia.");}
      finally{setLoading(false);}
    }}/>
    <p className="text-xs text-muted-foreground">JPEG, PNG ou WebP até 2 MB. Envia uma fotografia tua, sem copiar imagens da Internet. O ficheiro fica reservado à curadoria até ser revisto.</p>
    {loading&&<p role="status" className="text-xs">A ler fotografia…</p>}
    {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
    {photo&&<><img src={photo} alt="Pré-visualização da fotografia enviada" className="max-h-40 w-full rounded-lg object-contain"/><label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={declared} onChange={event=>onChange(photo,event.target.checked)} className="mt-1 accent-primary"/>Declaro que tirei esta fotografia e autorizo a sua utilização pelo Portugal365, após validação.</label><button type="button" className="text-xs underline" onClick={()=>onChange("",false)}>Retirar fotografia</button></>}
  </div>;
}
