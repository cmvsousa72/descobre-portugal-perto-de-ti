export const MAX_COMMUNITY_PHOTO_BYTES = 2 * 1024 * 1024;
export const MAX_COMMUNITY_PHOTO_DATA = 4 * Math.ceil(MAX_COMMUNITY_PHOTO_BYTES/3) + 32;

export function communityPhotoMime(bytes: Uint8Array): string | null {
  if(bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return "image/jpeg";
  if(bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71 && bytes[4]===13 && bytes[5]===10 && bytes[6]===26 && bytes[7]===10) return "image/png";
  if(String.fromCharCode(...bytes.slice(0,4))==="RIFF" && String.fromCharCode(...bytes.slice(8,12))==="WEBP") return "image/webp";
  return null;
}
export function isCommunityPhoto(value: string): boolean {
  if(value.length>MAX_COMMUNITY_PHOTO_DATA) return false;
  const match=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if(!match || match[2]!.length%4!==0) return false;
  try {
    const data=atob(match[2]!);
    return data.length>12 && data.length<=MAX_COMMUNITY_PHOTO_BYTES && communityPhotoMime(Uint8Array.from(data.slice(0,16),c=>c.charCodeAt(0)))===match[1];
  } catch { return false; }
}
export async function readCommunityPhoto(file: File): Promise<string> {
  if(!file.size || file.size>MAX_COMMUNITY_PHOTO_BYTES) throw new Error("Escolhe uma fotografia JPEG, PNG ou WebP até 2 MB.");
  const mime=communityPhotoMime(new Uint8Array(await file.slice(0,16).arrayBuffer()));
  if(!mime) throw new Error("Formato de imagem inválido. Escolhe JPEG, PNG ou WebP.");
  const buffer=new Uint8Array(await file.arrayBuffer());
  let binary="";
  for(let i=0;i<buffer.length;i+=8192) binary+=String.fromCharCode(...buffer.subarray(i,i+8192));
  const result="data:"+mime+";base64,"+btoa(binary);
  if(!isCommunityPhoto(result)) throw new Error("Não foi possível ler a fotografia.");
  return result;
}
