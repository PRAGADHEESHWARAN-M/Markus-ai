// Removes NoSQL-operator keys and control characters from user input.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

export function sanitizeDeep(value, depth = 0) {
  if (depth > 12) return undefined
  if (typeof value === 'string') return value.replace(CONTROL, '')
  if (Array.isArray(value)) return value.map((v) => sanitizeDeep(v, depth + 1))
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor') continue
      out[k] = sanitizeDeep(v, depth + 1)
    }
    return out
  }
  return value
}
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
