// The model proposes actions with a trailing line: [[ACTION {json}]]
// The app only executes them after the user confirms.
const TYPES = ['task', 'reminder', 'memory', 'automation']
const RE = /\[\[ACTION\s*(\{[\s\S]*?\})\s*\]\]\s*$/

export function extractAction(text) {
  const m = RE.exec(text || '')
  if (!m) return { text, action: null }
  const clean = text.slice(0, m.index).trimEnd()
  try {
    const action = JSON.parse(m[1])
    if (!action || typeof action !== 'object' || !TYPES.includes(action.type)) return { text: clean, action: null }
    return { text: clean, action }
  } catch {
    return { text: clean, action: null }
  }
}
// Hides a partially streamed action marker from the visible stream.
export const stripPartialAction = (text) => text.replace(/\[\[ACTION[\s\S]*$/, '').trimEnd()
