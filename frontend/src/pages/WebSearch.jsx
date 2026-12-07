import { useState } from 'react'
import { Globe, Search, ExternalLink, Sparkles } from 'lucide-react'
import { api } from '../services/api.js'
import { useApp } from '../context/AppContext.jsx'
import { Empty, ErrorNote, PageHeader, SkeletonList } from '../components/ui.jsx'

// Turns [1] markers in the AI summary into links to the matching source.
function Cited({ text, results }) {
  return text.split(/(\[\d+\])/g).map((p, i) => {
    const m = /^\[(\d+)\]$/.exec(p)
    const r = m && results[Number(m[1]) - 1]
    return r ? <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" className="align-super text-[10px] text-violet-neon underline">{p}</a> : <span key={i}>{p}</span>
  })
}

export default function WebSearch() {
  const { meta } = useApp()
  const [query, setQuery] = useState('')
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const go = async (e) => {
    e.preventDefault()
    if (query.trim().length < 2) return
    setBusy(true); setError(''); setData(null)
    try { setData(await api.post('/search', { query: query.trim() })) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-2">
      <PageHeader title="Web Intelligence" subtitle="Search results come from a search provider. The summary is AI-generated from those results only." />
      {!meta.searchConfigured && <div className="mb-4"><ErrorNote>Web search is not configured on the server. Set SEARCH_API_KEY (and SEARCH_PROVIDER) in backend/.env.</ErrorNote></div>}
      <form onSubmit={go} className="glass mb-6 flex gap-2 rounded-2xl p-2">
        <Search size={18} className="ml-2 mt-2.5 shrink-0 text-ink-dim" />
        <input className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm placeholder:text-ink-dim focus:outline-none" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={300} placeholder="Ask about something current…" aria-label="Search query" />
        <button className="btn-violet" disabled={busy || !meta.searchConfigured || query.trim().length < 2}>{busy ? 'Searching…' : 'Search'}</button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {busy && <SkeletonList />}
      {!busy && !data && !error && <Empty icon={Globe} title="Search the web" text="Results are shown with their source links so you can verify them." />}
      {data && (
        <div className="space-y-5">
          {data.summary && (
            <section className="rounded-2xl border border-violet-electric/30 bg-violet-deep/15 p-5">
              <h2 className="mb-2 flex items-center gap-2 font-display text-sm"><Sparkles size={15} className="text-violet-neon" />AI-generated summary <span className="chip">based only on the sources below</span></h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed"><Cited text={data.summary} results={data.results} /></p>
            </section>
          )}
          {data.note && <p className="text-sm text-amber-300">{data.note}</p>}
          <section>
            <h2 className="mb-2 font-display text-sm text-ink-dim">Sources ({data.results.length})</h2>
            {data.results.length === 0 ? <p className="text-sm text-ink-dim">No results found.</p> : (
              <ol className="space-y-2">{data.results.map((r, i) => (
                <li key={r.url} className="glass rounded-2xl p-4">
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-2 text-sm font-medium text-violet-neon hover:underline"><span>[{i + 1}] {r.title}</span><ExternalLink size={14} className="mt-0.5 shrink-0" /></a>
                  <p className="mt-0.5 break-all text-[11px] text-ink-dim">{r.url}</p>
                  <p className="mt-2 text-sm text-ink-dim">{r.snippet}</p>
                </li>))}</ol>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
