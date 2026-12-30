/** Independent from the public referral. 32 random bytes; only its SHA-256 hash is stored. */
export const ACCESS_KEY_PATTERN = /^[0-9a-f]{64}$/;
export const createAccessKey = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
export async function hashAccessKey(key: string): Promise<string> {
  const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
