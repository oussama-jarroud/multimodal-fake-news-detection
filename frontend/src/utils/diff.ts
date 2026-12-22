/**
 * Word-level diff between a reference caption and an edited caption,
 * using a longest-common-subsequence alignment on case-folded tokens.
 */

export type DiffTokenKind = 'equal' | 'insert' | 'delete' | 'from' | 'to'

export interface DiffToken {
  text: string
  kind: DiffTokenKind
}

export interface DiffStats {
  inserted: number
  removed: number
  changed: number
}

const TOKEN_RE = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|[^\s]/gu
const NO_SPACE_BEFORE = /^[,.;:!?)\]}’”%]$/
const NO_SPACE_AFTER = /^[([{‘“]$/

export function tokenize(text: string): string[] {
  return text.match(TOKEN_RE) ?? []
}

const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase()

export function diffWords(reference: string, edited: string): { tokens: DiffToken[]; stats: DiffStats } {
  const a = tokenize(reference)
  const b = tokenize(edited)
  const n = a.length
  const m = b.length
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = same(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }

  type Op = { kind: 'equal' | 'insert' | 'delete'; text: string }
  const ops: Op[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (same(a[i], b[j])) {
      ops.push({ kind: 'equal', text: b[j] })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ kind: 'delete', text: a[i++] })
    } else {
      ops.push({ kind: 'insert', text: b[j++] })
    }
  }
  while (i < n) ops.push({ kind: 'delete', text: a[i++] })
  while (j < m) ops.push({ kind: 'insert', text: b[j++] })

  // Group runs of edits: a run containing both deletions and insertions is a change.
  const tokens: DiffToken[] = []
  const stats: DiffStats = { inserted: 0, removed: 0, changed: 0 }
  let k = 0
  while (k < ops.length) {
    if (ops[k].kind === 'equal') {
      tokens.push({ kind: 'equal', text: ops[k].text })
      k++
      continue
    }
    const run: Op[] = []
    while (k < ops.length && ops[k].kind !== 'equal') run.push(ops[k++])
    const dels = run.filter((o) => o.kind === 'delete')
    const ins = run.filter((o) => o.kind === 'insert')
    if (dels.length && ins.length) {
      stats.changed += Math.max(dels.length, ins.length)
      dels.forEach((o) => tokens.push({ kind: 'from', text: o.text }))
      ins.forEach((o) => tokens.push({ kind: 'to', text: o.text }))
    } else if (dels.length) {
      stats.removed += dels.length
      dels.forEach((o) => tokens.push({ kind: 'delete', text: o.text }))
    } else {
      stats.inserted += ins.length
      ins.forEach((o) => tokens.push({ kind: 'insert', text: o.text }))
    }
  }
  return { tokens, stats }
}

/** Whether a space should be rendered before this token. */
export function spaceBefore(token: string, previous: string | undefined): boolean {
  if (previous === undefined) return false
  if (NO_SPACE_BEFORE.test(token)) return false
  if (NO_SPACE_AFTER.test(previous)) return false
  return true
}
