import { z } from 'zod'
import Note from '../models/Note.js'
import { siteAllowed } from '../utils/sites.js'

export const PARAM_SCHEMAS = {
  open_url: z.object({ url: z.string().url().max(2000) }),
  copy_text: z.object({ text: z.string().min(1).max(5000) }),
  create_note: z.object({ title: z.string().max(120).default('Note'), content: z.string().min(1).max(10000) }),
  open_app: z.object({ name: z.string().min(1).max(60) }),
  organize_files: z.object({ folder: z.string().min(1).max(500) }),
  run_workflow: z.object({ name: z.string().min(1).max(60) }),
}
export const ACTION_NAMES = Object.keys(PARAM_SCHEMAS)

async function viaCompanion(io, userId, action, params) {
  try {
    const res = await io.in(`companion:${userId}`).timeout(20000).emitWithAck('automation:run', { action, params })
    if (!res.length) return { ok: false, message: 'Desktop companion is not connected.' }
    return { ok: !!res[0]?.ok, message: String(res[0]?.message || '').slice(0, 300) }
  } catch {
    return { ok: false, message: 'Desktop companion did not respond in time.' }
  }
}

/** Executes ONE already-confirmed step. No shell access; only these fixed actions exist. */
export async function runStep({ userId, settings, io, action, params, depth = 0 }) {
  const p = PARAM_SCHEMAS[action]?.safeParse(params)
  if (!p?.success) return { ok: false, message: 'Invalid automation parameters.', clientActions: [] }
  const data = p.data
  switch (action) {
    case 'open_url': {
      if (!siteAllowed(data.url, settings.approvedSites)) {
        let host = 'That site'
        try { host = new URL(data.url).hostname } catch { /* ignore */ }
        return { ok: false, message: `${host} is not in your approved sites. Add it in Settings first.`, clientActions: [] }
      }
      return { ok: true, message: 'Ready to open.', clientActions: [{ type: 'open_url', url: data.url }] }
    }
    case 'copy_text':
      return { ok: true, message: 'Ready to copy.', clientActions: [{ type: 'copy_text', text: data.text }] }
    case 'create_note':
      await Note.create({ userId, title: data.title, content: data.content })
      return { ok: true, message: 'Note created.', clientActions: [] }
    case 'open_app':
    case 'organize_files': {
      const r = await viaCompanion(io, userId, action, data)
      return { ...r, clientActions: [] }
    }
    case 'run_workflow': {
      if (depth > 0) return { ok: false, message: 'Workflows cannot contain workflows.', clientActions: [] }
      const wf = (settings.workflows || []).find((w) => w.name === data.name)
      if (!wf) return { ok: false, message: `Workflow "${data.name}" does not exist.`, clientActions: [] }
      const out = { ok: true, message: '', clientActions: [] }
      const notes = []
      for (const s of wf.steps) {
        if (s.action === 'run_workflow') continue
        const params = s.params instanceof Map ? Object.fromEntries(s.params) : s.params
        const r = await runStep({ userId, settings, io, action: s.action, params, depth: 1 })
        out.clientActions.push(...r.clientActions)
        if (!r.ok) out.ok = false
        notes.push(r.message)
      }
      out.message = notes.join(' ')
      return out
    }
    default:
      return { ok: false, message: 'Unknown action.', clientActions: [] }
  }
}
