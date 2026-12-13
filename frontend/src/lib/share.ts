/** Shareable proposal links. The whole proposal travels inside the URL hash, so no server or database is needed. */
export interface SharePayload {
  v: 1; business: string; contact: string; total: number; ref: string; at: string; validUntil: string; doc: string;
}

const toB64Url = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function encodeShare(data: SharePayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(data));
  if (typeof CompressionStream === 'undefined') return `p.${toB64Url(raw)}`;
  const packed = new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw')));
  return `z.${toB64Url(new Uint8Array(await packed.arrayBuffer()))}`;
}

export async function decodeShare(code: string): Promise<SharePayload | null> {
  try {
    const bytes = fromB64Url(code.slice(2));
    const raw = code.startsWith('z.')
      ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
      : bytes;
    const data = JSON.parse(new TextDecoder().decode(raw)) as SharePayload;
    return data.v === 1 && typeof data.doc === 'string' ? data : null;
  } catch { return null; }
}

export const shareUrl = (code: string) => `${location.origin}${location.pathname}#proposal=${code}`;

export function acceptanceMessage(p: SharePayload, name: string, now = new Date()) {
  return ['ACCEPTANCE', `Proposal: ${p.business}`, `Ref: ${p.ref}`, `Amount: ₹${p.total.toLocaleString('en-IN')}`, `Accepted by: ${name.trim()}`, `Time: ${now.toLocaleString('en-IN')}`].join('\n');
}

/** Reads the message a client sends back. It is a record, not a signature: anyone could type it. */
export function parseAcceptance(text: string): { ref: string; by: string; at: string } | null {
  const ref = /Ref:\s*([a-z0-9]+)/i.exec(text)?.[1];
  const by = /Accepted by:\s*(.+)/i.exec(text)?.[1]?.trim();
  const at = /Time:\s*(.+)/i.exec(text)?.[1]?.trim() ?? '';
  return ref && by ? { ref, by, at } : null;
}

/** wa.me needs digits only; a bare 10-digit Indian mobile number gets the 91 prefix. */
export function whatsappUrl(contact: string, text: string) {
  const digits = contact.replace(/\D/g, '');
  const to = digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : '';
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}
