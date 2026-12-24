const D = [
  [0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],
  [3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],
  [6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],
  [9,8,7,6,5,4,3,2,1,0],
]
const P = [
  [0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],
  [8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],
  [2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8],
]

export function isValidLuhn(val) {
  const digits = val.replace(/\D/g, '')
  if (digits.length < 13 || digits.length > 19) return false
  let sum = 0, alt = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48
    if (alt && (n *= 2) > 9) n -= 9
    sum += n
    alt = !alt
  }
  return sum % 10 === 0
}

export function isValidVerhoeff(val) {
  const digits = val.replace(/\D/g, '')
  if (!/^[2-9]\d{11}$/.test(digits)) return false
  let c = 0
  for (let i = 0; i < digits.length; i++) {
    c = D[c][P[i % 8][digits.charCodeAt(digits.length - 1 - i) - 48]]
  }
  return c === 0
}

export function shannonEntropy(str) {
  const freq = {}
  for (const ch of str) freq[ch] = (freq[ch] || 0) + 1
  let ent = 0
  for (const ch in freq) {
    const p = freq[ch] / str.length
    ent -= p * Math.log2(p)
  }
  return ent
}

export const CATEGORIES = [
  { id: 'emails', label: 'Emails' },
  { id: 'apiKeys', label: 'API Keys' },
  { id: 'indianIds', label: 'Indian IDs' },
  { id: 'networkCards', label: 'Network/Cards' },
  { id: 'highEntropy', label: 'High-Entropy' },
]

const RULES = [
  { cat: 'apiKeys', tag: 'JWT', re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { cat: 'apiKeys', tag: 'AWS_KEY', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { cat: 'apiKeys', tag: 'OPENAI_KEY', re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g },
  { cat: 'apiKeys', tag: 'GITHUB_TOKEN', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { cat: 'emails', tag: 'EMAIL', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { cat: 'indianIds', tag: 'PAN', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g },
  { cat: 'indianIds', tag: 'AADHAAR', method: 'Verhoeff Checksum', re: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g, check: isValidVerhoeff },
  { cat: 'networkCards', tag: 'CARD', method: 'Luhn Checksum', re: /\b(?:\d{4}[ -]\d{6}[ -]\d{5}|(?:\d{4}[ -]){3}\d{1,4}|\d{13,19})\b/g, check: isValidLuhn },
  { cat: 'networkCards', tag: 'IPV4', re: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g },
  { cat: 'networkCards', tag: 'PHONE', re: /(?:\+91[\s-]?[6-9]\d{9}|\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,5}[\s.-]?\d{4})\b/g },
]

const ENTROPY_RE = /(?:key|token|secret|password|bearer)(?:\s*[:=]\s*|\s+)['"]?([A-Za-z0-9+/=._-]{16,})['"]?/gi

export function sanitize(text, enabled, customTerms = []) {
  if (!text) return { sanitized: '', mapping: {}, meta: {}, counts: {}, total: 0 }
  const spans = []
  const occupied = (start, end) => spans.some((s) => start < s.end && end > s.start)

  for (const rule of RULES) {
    if (!enabled[rule.cat]) continue
    rule.re.lastIndex = 0
    let m
    while ((m = rule.re.exec(text)) !== null) {
      const val = m[0]
      const start = m.index
      const end = start + val.length
      if (!occupied(start, end) && (!rule.check || rule.check(val))) {
        spans.push({ start, end, val, tag: rule.tag, cat: rule.cat, method: rule.method || 'Regex' })
      }
    }
  }

  if (enabled.highEntropy) {
    ENTROPY_RE.lastIndex = 0
    let m
    while ((m = ENTROPY_RE.exec(text)) !== null) {
      const val = m[1]
      const start = m.index + m[0].lastIndexOf(val)
      const end = start + val.length
      const ent = shannonEntropy(val)
      if (!occupied(start, end) && ent >= 3.5) {
        spans.push({ start, end, val, tag: 'SECRET', cat: 'highEntropy', method: `Shannon Entropy (${ent.toFixed(2)})` })
      }
    }
  }

  const sortedCustom = [...new Set(customTerms.map((t) => t.trim()).filter(Boolean))].sort((a, b) => b.length - a.length)
  if (sortedCustom.length) {
    const customRe = new RegExp(sortedCustom.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi')
    let m
    while ((m = customRe.exec(text)) !== null) {
      const val = m[0]
      const start = m.index
      const end = start + val.length
      if (!occupied(start, end)) {
        spans.push({ start, end, val, tag: 'CUSTOM', cat: 'custom', method: 'Custom Blocklist' })
      }
    }
  }

  spans.sort((a, b) => a.start - b.start)
  const valToToken = {}
  const mapping = {}
  const meta = {}
  const tagSeq = {}
  const counts = {}
  let out = ''
  let cursor = 0

  for (const s of spans) {
    let token = valToToken[s.val]
    if (!token) {
      tagSeq[s.tag] = (tagSeq[s.tag] || 0) + 1
      token = `[${s.tag}_${tagSeq[s.tag]}]`
      valToToken[s.val] = token
      mapping[token] = s.val
      meta[token] = { category: s.cat, tag: s.tag, method: s.method }
    }
    counts[s.cat] = (counts[s.cat] || 0) + 1
    out += text.slice(cursor, s.start) + token
    cursor = s.end
  }
  out += text.slice(cursor)
  return { sanitized: out, mapping, meta, counts, total: spans.length }
}

export function rehydrate(text, mapping) {
  if (!text) return ''
  return text.replace(/\[[A-Z0-9_]+_\d+\]/g, (tok) => mapping[tok] ?? tok)
}
