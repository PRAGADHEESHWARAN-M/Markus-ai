// Prepares conversation history for an LLM: merges consecutive same-role turns,
// starts with a user turn, and keeps the most recent turns within a character budget.
export function trimMessages(messages, maxChars = 24000) {
  const merged = []
  for (const m of messages) {
    if (!m.content) continue
    const last = merged[merged.length - 1]
    if (last && last.role === m.role) last.content += `\n\n${m.content}`
    else merged.push({ role: m.role, content: m.content })
  }
  let total = 0
  const kept = []
  for (let i = merged.length - 1; i >= 0; i--) {
    total += merged[i].content.length
    if (total > maxChars && kept.length) break
    kept.unshift(merged[i])
  }
  while (kept.length && kept[0].role !== 'user') kept.shift()
  return kept
}
