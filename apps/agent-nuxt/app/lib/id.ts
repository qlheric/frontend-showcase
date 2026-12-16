/** Generate a reasonably unique id with a readable prefix. */
export function createId(prefix: string): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return `${prefix}_${cryptoApi.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Derive a short conversation title from the first user message. */
export function deriveTitle(content: string, maxLength = 18): string {
  const flat = content.replace(/\s+/g, ' ').trim();
  if (!flat) return '新对话';
  return flat.length > maxLength ? `${flat.slice(0, maxLength)}…` : flat;
}
