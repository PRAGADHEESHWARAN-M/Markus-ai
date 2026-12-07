import { Fragment, useState } from 'react'
import { Check, X, ListChecks, BellRing, Brain, Zap } from 'lucide-react'
import { api, notifyChanged } from '../services/api.js'
import { useToast } from '../context/ToastContext.jsx'
import { fmtDate } from './ui.jsx'

const META = {
  task: { icon: ListChecks, label: 'Task ready to save' },
  reminder: { icon: BellRing, label: 'Reminder ready to save' },
  memory: { icon: Brain, label: 'Memory ready to save' },
  automation: { icon: Zap, label: 'Action needs your approval' },
}

/** The assistant only PROPOSES. Nothing is saved or run until the user presses the confirm button. */
export default function ProposalCard({ proposal, status, onResolve }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const m = META[proposal.type]
  if (!m) return null
  const Icon = m.icon

  const confirm = async () => {
    setBusy(true)
    try {
      if (proposal.type === 'task') await api.post('/tasks', { title: proposal.title, description: proposal.description || '', priority: proposal.priority || 'medium', dueDate: proposal.dueDate || null })
      if (proposal.type === 'reminder') await api.post('/reminders', { title: proposal.title, scheduledAt: proposal.scheduledAt })
      if (proposal.type === 'memory') await api.post('/memories', { category: proposal.category || 'other', content: proposal.content })
      if (proposal.type === 'automation') {
        const { item } = await api.post('/automation/propose', { action: proposal.action, params: proposal.params || {}, summary: proposal.summary || '' })
        const out = await api.post(`/automation/${item.id}/confirm`)
        setResult(out.item)
        for (const c of out.clientActions) {
          if (c.type === 'open_url') window.open(c.url, '_blank', 'noopener,noreferrer')
          if (c.type === 'copy_text') await navigator.clipboard.writeText(c.text).catch(() => toast('Copy was blocked by the browser.', 'error'))
        }
        if (out.item.status === 'failed') toast(out.item.result, 'error')
      } else toast('Saved.', 'success')
      notifyChanged()
      await onResolve('saved')
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  const rows = {
    task: [['Title', proposal.title], ['Priority', proposal.priority], ['Due', proposal.dueDate && fmtDate(proposal.dueDate)]],
    reminder: [['Title', proposal.title], ['When', proposal.scheduledAt && fmtDate(proposal.scheduledAt)]],
    memory: [['Category', proposal.category], ['Remember', proposal.content]],
    automation: [['Action', proposal.action], ['Details', proposal.summary || JSON.stringify(proposal.params)]],
  }[proposal.type]

  return (
    <div className="mt-3 rounded-2xl border border-violet-electric/30 bg-violet-deep/15 p-4">
      <p className="mb-2 flex items-center gap-2 font-display text-sm"><Icon size={16} className="text-violet-neon" />{m.label}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {rows.filter(([, v]) => v).map(([k, v]) => (<Fragment key={k}><dt className="text-ink-dim">{k}</dt><dd className="break-words">{v}</dd></Fragment>))}
      </dl>
      {status === 'saved' ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-emerald-300"><Check size={15} />{result ? (result.status === 'failed' ? `Failed: ${result.result}` : `Done. ${result.result}`) : 'Confirmed'}</p>
      ) : status === 'dismissed' ? (
        <p className="mt-3 text-sm text-ink-dim">Dismissed.</p>
      ) : (
        <div className="mt-3 flex gap-2">
          <button className="btn-violet !py-2" onClick={confirm} disabled={busy}><Check size={15} />{proposal.type === 'automation' ? 'Approve and run' : 'Save'}</button>
          <button className="btn-ghost" onClick={() => onResolve('dismissed')} disabled={busy}><X size={15} />Dismiss</button>
        </div>
      )}
    </div>
  )
}
