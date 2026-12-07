import { useState } from 'react'
import { Brain, NotebookText, Trash2, Pencil, Check, X } from 'lucide-react'
import useResource from '../hooks/useResource.js'
import { useToast } from '../context/ToastContext.jsx'
import { Empty, ErrorNote, PageHeader, SkeletonList, fmtDate } from '../components/ui.jsx'

const CATS = ['name', 'preference', 'instruction', 'project', 'reminder', 'other']

function Memories() {
  const toast = useToast()
  const { items, loading, error, create, update, remove } = useResource('/memories')
  const [cat, setCat] = useState('preference')
  const [text, setText] = useState('')
  const [edit, setEdit] = useState(null)
  const run = async (fn) => { try { await fn() } catch (e) { toast(e.message, 'error') } }

  return (
    <>
      <form className="glass mb-5 flex flex-wrap gap-2 rounded-2xl p-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(async () => { await create({ category: cat, content: text.trim() }); setText('') }) }}>
        <select className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">{CATS.map((c) => <option key={c}>{c}</option>)}</select>
        <input className="input min-w-0 flex-1" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="Something you want Markus to remember…" aria-label="Memory text" />
        <button className="btn-violet" disabled={!text.trim()}>Add memory</button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {loading ? <SkeletonList /> : items.length === 0 ? <Empty icon={Brain} title="No memories yet" text="Markus only remembers what you add or approve here. You can edit or delete anything at any time." /> : (
        <ul className="space-y-2">{items.map((m) => (
          <li key={m.id} className="glass flex items-start gap-3 rounded-2xl p-4">
            <span className="chip mt-0.5 shrink-0">{m.category}</span>
            {edit?.id === m.id ? (
              <input className="input flex-1" autoFocus value={edit.content} maxLength={500} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
            ) : <div className="min-w-0 flex-1"><p className="break-words text-sm">{m.content}</p><p className="mt-1 text-xs text-ink-dim">{fmtDate(m.createdAt)}</p></div>}
            {edit?.id === m.id ? (<>
              <button className="btn-ghost !p-2" aria-label="Save" onClick={() => run(async () => { await update(m.id, { content: edit.content }); setEdit(null) })}><Check size={15} /></button>
              <button className="btn-ghost !p-2" aria-label="Cancel" onClick={() => setEdit(null)}><X size={15} /></button>
            </>) : (<>
              <button className="btn-ghost !p-2" aria-label="Edit memory" onClick={() => setEdit({ id: m.id, content: m.content })}><Pencil size={15} /></button>
              <button className="btn-ghost !p-2 hover:!text-red-300" aria-label="Delete memory" onClick={() => run(() => remove(m.id))}><Trash2 size={15} /></button>
            </>)}
          </li>))}</ul>
      )}
    </>
  )
}

function Notes() {
  const toast = useToast()
  const { items, loading, error, create, remove } = useResource('/notes')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const run = async (fn) => { try { await fn() } catch (e) { toast(e.message, 'error') } }
  return (
    <>
      <form className="glass mb-5 space-y-2 rounded-2xl p-3" onSubmit={(e) => { e.preventDefault(); if (content.trim()) run(async () => { await create({ title: title.trim() || 'Note', content: content.trim() }); setTitle(''); setContent('') }) }}>
        <input className="input" placeholder="Title (optional)" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} aria-label="Note title" />
        <textarea className="input" rows={3} placeholder="Write a note…" value={content} maxLength={10000} onChange={(e) => setContent(e.target.value)} aria-label="Note text" />
        <button className="btn-violet" disabled={!content.trim()}>Save note</button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {loading ? <SkeletonList /> : items.length === 0 ? <Empty icon={NotebookText} title="No notes yet" text="Notes you write here, or that Markus creates after your approval, appear here." /> : (
        <ul className="space-y-2">{items.map((n) => (
          <li key={n.id} className="glass rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3"><p className="font-display text-sm font-medium">{n.title}</p>
              <button className="btn-ghost !p-2 hover:!text-red-300" aria-label="Delete note" onClick={() => run(() => remove(n.id))}><Trash2 size={15} /></button></div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-dim">{n.content}</p>
            <p className="mt-2 text-xs text-ink-dim">{fmtDate(n.createdAt)}</p>
          </li>))}</ul>
      )}
    </>
  )
}

export default function Memory() {
  const [tab, setTab] = useState('memories')
  return (
    <div className="mx-auto w-full max-w-3xl pt-2">
      <PageHeader title="Memory" subtitle="Everything Markus remembers about you is listed here and under your control." />
      <div className="mb-4 flex gap-2" role="tablist">
        {[['memories', 'Memories'], ['notes', 'Notes']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full border px-4 py-1.5 text-sm transition ${tab === k ? 'border-violet-electric bg-violet-deep/40' : 'border-white/10 text-ink-dim hover:text-ink'}`}>{l}</button>))}
      </div>
      {tab === 'memories' ? <Memories /> : <Notes />}
    </div>
  )
}
