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
  { id: 'contactSocial', label: 'Contact & Social' },
  { id: 'addressDob', label: 'Addresses & DOB' },
  { id: 'govVehicle', label: 'Gov & Vehicle IDs' },
  { id: 'financial', label: 'Financial' },
  { id: 'apiKeys', label: 'API Keys & Secrets' },
  { id: 'netEntropy', label: 'Network / High-Entropy' },
]

const RULES = [
  { cat: 'apiKeys', tag: 'PRIVATE_KEY', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g },
  { cat: 'apiKeys', tag: 'DB_URL', re: /\b(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|redis):\/\/[^\s:'"]+:[^\s@'"]+@[^\s'"]+/gi },
  { cat: 'apiKeys', tag: 'JWT', re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { cat: 'apiKeys', tag: 'AWS_KEY', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { cat: 'apiKeys', tag: 'OPENAI_KEY', re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g },
  { cat: 'apiKeys', tag: 'GITHUB_TOKEN', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { cat: 'contactSocial', tag: 'SOCIAL', re: /https?:\/\/(?:www\.)?(?:linkedin\.com\/in|instagram\.com|x\.com|twitter\.com)\/[A-Za-z0-9_.-]+\/?/gi },
  { cat: 'financial', tag: 'UPI', re: /\b[A-Za-z0-9._-]+@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl|axl|sbi|icici|hdfcbank|kotak|apl)\b/gi },
  { cat: 'contactSocial', tag: 'EMAIL', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { cat: 'addressDob', tag: 'ADDRESS', re: /\b(?:(?:Flat|Apt|Apartment|House|H\.?[ \t]*No\.?|Plot|Sector|Block|Suite|Tower)[ \t]*(?:No\.?[ \t]*)?#?[A-Za-z0-9/-]+(?:,[ \t]*[^\n,]+){0,3}?[ \t]+(?:Street|St|Avenue|Ave|Road|Rd|Terrace|Lane|Ln|Blvd|Drive|Dr|Nagar|Layout|Colony|Parkway|Pkwy|Circle|Cir|Court|Ct|Way|Place|Pl)(?:,[ \t]*[A-Za-z0-9 \t.-]+){0,2}(?:[ \t]*-?[ \t]*(?:\d{6}|\d{5}(?:-\d{4})?))?|\d+[A-Za-z]?[ \t]+[A-Za-z0-9 \t.-]+?[ \t]+(?:Street|St|Avenue|Ave|Road|Rd|Terrace|Lane|Ln|Blvd|Drive|Dr|Nagar|Layout|Colony|Parkway|Pkwy|Circle|Cir|Court|Ct|Way|Place|Pl)(?:,[ \t]*[A-Za-z0-9 \t.-]+){0,2}(?:[ \t]*-?[ \t]*(?:\d{6}|\d{5}(?:-\d{4})?))?|(?:Flat|Apt|Apartment|House|H\.?[ \t]*No\.?|Plot|Sector|Block|Suite|Tower)[ \t]*(?:No\.?[ \t]*)?#?[A-Za-z0-9/-]+(?:,[ \t]*[A-Za-z0-9 \t.-]+){1,5}[ \t]*-?[ \t]*(?:\d{6}|\d{5}(?:-\d{4})?))(?=[,\n.;|]|$)/gi },
  { cat: 'addressDob', tag: 'DOB', group: 1, re: /(?:dob|date\s+of\s+birth|born(?:\s+on)?|birthday)\s*(?::|=|is|on)?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})/gi },
  { cat: 'govVehicle', tag: 'SSN', re: /\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g },
  { cat: 'govVehicle', tag: 'PASSPORT', group: 1, re: /(?:passport(?:\s*(?:no\.?|number|id))?)\s*[:=#]?\s*([A-Z][0-9]{7})\b/gi },
  { cat: 'govVehicle', tag: 'PAN', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g },
  { cat: 'govVehicle', tag: 'AADHAAR', method: 'Verhoeff Checksum', re: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g, check: isValidVerhoeff },
  { cat: 'govVehicle', tag: 'VEHICLE', re: /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/g },
  { cat: 'financial', tag: 'IFSC', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { cat: 'financial', tag: 'BANK_ACCT', group: 1, re: /(?:account|a\/c|acct)(?:\s*(?:no\.?|number|#))?\s*[:=#]?\s*(\d{9,18})\b/gi },
  { cat: 'financial', tag: 'CARD', method: 'Luhn Checksum', re: /\b(?:\d{4}[ -]\d{6}[ -]\d{5}|(?:\d{4}[ -]){3}\d{1,4}|\d{13,19})\b/g, check: isValidLuhn },
  { cat: 'netEntropy', tag: 'IPV4', re: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g },
  { cat: 'contactSocial', tag: 'PHONE', re: /(?:\+91[\s-]?[6-9]\d{4}[\s-]?\d{5}\b|\b[6-9]\d{9}\b|\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,5}[\s.-]?\d{4}\b)/g },
]

const ENTROPY_RE = /(?:key|token|secret|password|bearer)(?:[ \t]*[:=][ \t]*|[ \t]+)(?:['"]([^'"\n]{16,})['"]|([A-Za-z0-9+/=._#$@%!~-]{16,}))/gi

export function sanitize(text, enabled, customTerms = []) {
  if (!text) return { sanitized: '', mapping: {}, meta: {}, counts: {}, total: 0 }
  const spans = []
  const occupied = (start, end) => spans.some((s) => start < s.end && end > s.start)

  for (const rule of RULES) {
    if (!enabled[rule.cat]) continue
    rule.re.lastIndex = 0
    let m
    while ((m = rule.re.exec(text)) !== null) {
      const val = rule.group ? m[rule.group] : m[0]
      if (!val) continue
      const start = rule.group ? m.index + m[0].lastIndexOf(val) : m.index
      const end = start + val.length
      if (!occupied(start, end) && (!rule.check || rule.check(val))) {
        spans.push({ start, end, val, tag: rule.tag, cat: rule.cat, method: rule.method || 'Regex' })
      }
    }
  }

  if (enabled.netEntropy) {
    ENTROPY_RE.lastIndex = 0
    let m
    while ((m = ENTROPY_RE.exec(text)) !== null) {
      const val = m[1] || m[2]
      if (!val) continue
      const start = m.index + m[0].lastIndexOf(val)
      const end = start + val.length
      const ent = shannonEntropy(val)
      if (!occupied(start, end) && ent >= 3.5) {
        spans.push({ start, end, val, tag: 'SECRET', cat: 'netEntropy', method: `Shannon Entropy (${ent.toFixed(2)})` })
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
