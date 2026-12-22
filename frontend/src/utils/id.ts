const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

function randomChars(length: number): string {
  const values = new Uint32Array(length)
  crypto.getRandomValues(values)
  return Array.from(values, (v) => ALPHABET[v % ALPHABET.length]).join('')
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${randomChars(6).toLowerCase()}`
}

/** Human-readable case number, e.g. CTX-7QK2. */
export function caseNumber(): string {
  return `CTX-${randomChars(4)}`
}

/** Small deterministic hash used for stable fixture request ids. */
export function hashString(input: string): string {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}
