import { useState } from 'react'
import { ListChecks, Trash2, Pencil, Check, X, Sparkles } from 'lucide-react'
import useResource from '../hooks/useResource.js'
import { useToast } from '../context/ToastContext.jsx'
import { useApp } from '../context/AppContext.jsx'
import { api } from '../services/api.js'
import { Empty, ErrorNote, PageHeader, SkeletonList, fmtDate, fromLocalInput, toLocalInput } from '../components/ui.jsx'

const PRI = { high: 'text-red-300 border-red-400/40', medium: 'text-amber-300 border-amber-400/40', low: 'text-emerald-300 border-emerald-400/40' }

function TaskForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [f, setF] = useState({ title: initial.title || '', description: initial.description || '', priority: initial.priority || 'medium', due: toLocalInput(initial.dueDate) })
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (f.title.trim()) onSubmit({ title: f.title.trim(), description: f.description.trim(), priority: f.priority, dueDate: fromLocalInput(f.due) }) }}>
      <input className="input" placeholder="Task title" value={f.title} maxLength={200} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Task title" autoFocus />
      <input className="input" placeholder="Description (optional)" value={f.description} maxLength={2000} onChange={(e) => setF({ ...f, description: e.target.value })} aria-label="Description" />
      <div className="flex flex-wrap gap-2">
        <select className="input !w-auto" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Priority">{['low', 'medium', 'high'].map((p) => <option key={p}>{p}</option>)}</select>
        <input className="input !w-auto" type="datetime-local" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} aria-label="Due date" />
        <button className="btn-violet" disabled={!f.title.trim()}>{submitLabel}</button>
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}

export default function Tasks() {
  const toast = useToast()
  const { aiReady } = useApp()
  const { items, loading, error, create, update, remove } = useResource('/tasks')
  const [tab, setTab] = useState('pending')
  const [edit, setEdit] = useState(null)
  const [nl, setNl] = useState('')
  const [draft, setDraft] = useState(null)
  const [parsing, setParsing] = useState(false)
  const run = async (fn) => { try { await fn() } catch (e) { toast(e.message, 'error') } }

  const parse = (e) => {
    e.preventDefault()
    if (!nl.trim()) return
    setParsing(true)
    run(async () => { setDraft((await api.post('/parse', { kind: 'task', text: nl.trim(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })).draft) }).finally(() => setParsing(false))
  }
  const list = items.filter((t) => t.status === tab)
  const overdue = (t) => t.status === 'pending' && t.dueDate && new Date(t.dueDate) < new Date()

  return (
    <div className="mx-auto w-full max-w-3xl pt-2">
      <PageHeader title="Tasks" subtitle="Create, prioritise and complete your work." />
      <form onSubmit={parse} className="glass mb-3 flex gap-2 rounded-2xl p-3">
        <Sparkles size={18} className="mt-2.5 shrink-0 text-violet-neon" />
        <input className="input min-w-0 flex-1" value={nl} onChange={(e) => setNl(e.target.value)} maxLength={500} placeholder={aiReady ? 'Describe a task: “finish my project report by Friday, high priority”' : 'Natural-language tasks need an AI provider configured on the server'} disabled={!aiReady} aria-label="Describe a task in plain language" />
        <button className="btn-violet" disabled={!aiReady || parsing || !nl.trim()}>{parsing ? 'Reading…' : 'Prepare'}</button>
      </form>
      {draft && (
        <div className="mb-3 rounded-2xl border border-violet-electric/30 bg-violet-deep/15 p-4">
          <p className="mb-2 text-sm text-ink-dim">Review the prepared task, then save.</p>
          <TaskForm initial={draft} submitLabel="Save task" onCancel={() => setDraft(null)} onSubmit={(b) => run(async () => { await create(b); setDraft(null); setNl(''); toast('Task saved.', 'success') })} />
        </div>
      )}
      <details className="glass mb-5 rounded-2xl p-3">
        <summary className="cursor-pointer text-sm text-ink-dim">Add a task manually</summary>
        <div className="mt-3"><TaskForm initial={{}} submitLabel="Add task" onSubmit={(b) => run(() => create(b))} /></div>
      </details>

      <div className="mb-4 flex gap-2" role="tablist">
        {[['pending', 'Pending'], ['completed', 'Completed']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full border px-4 py-1.5 text-sm transition ${tab === k ? 'border-violet-electric bg-violet-deep/40' : 'border-white/10 text-ink-dim hover:text-ink'}`}>{l} ({items.filter((t) => t.status === k).length})</button>))}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {loading ? <SkeletonList /> : list.length === 0 ? <Empty icon={ListChecks} title={tab === 'pending' ? 'Nothing pending' : 'No completed tasks yet'} text={tab === 'pending' ? 'Add a task above, or ask Markus in chat.' : 'Completed tasks appear here.'} /> : (
        <ul className="space-y-2">{list.map((t) => (
          <li key={t.id} className="glass rounded-2xl p-4">
            {edit === t.id ? <TaskForm initial={t} submitLabel="Save" onCancel={() => setEdit(null)} onSubmit={(b) => run(async () => { await update(t.id, b); setEdit(null) })} /> : (
              <div className="flex items-start gap-3">
                <button onClick={() => run(() => update(t.id, { status: t.status === 'pending' ? 'completed' : 'pending' }))} aria-label={t.status === 'pending' ? 'Mark completed' : 'Mark pending'}
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${t.status === 'completed' ? 'border-violet-electric bg-violet-electric' : 'border-white/30'}`}>{t.status === 'completed' && <Check size={13} />}</button>
                <div className="min-w-0 flex-1">
                  <p className={`break-words text-sm ${t.status === 'completed' ? 'text-ink-dim line-through' : ''}`}>{t.title}</p>
                  {t.description && <p className="mt-0.5 break-words text-xs text-ink-dim">{t.description}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className={`chip ${PRI[t.priority]}`}>{t.priority}</span>
                    {t.dueDate && <span className={overdue(t) ? 'text-red-300' : 'text-ink-dim'}>{overdue(t) ? 'Overdue · ' : 'Due '}{fmtDate(t.dueDate)}</span>}
                  </div>
                </div>
                <button className="btn-ghost !p-2" aria-label="Edit task" onClick={() => setEdit(t.id)}><Pencil size={15} /></button>
                <button className="btn-ghost !p-2 hover:!text-red-300" aria-label="Delete task" onClick={() => run(() => remove(t.id))}><Trash2 size={15} /></button>
              </div>)}
          </li>))}</ul>
      )}
    </div>
  )
}
