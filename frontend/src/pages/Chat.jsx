import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Mic, MicOff, SendHorizonal, Square, Search, Trash2, Copy, RefreshCw, Volume2, VolumeX, Globe, Plus, History, MessagesSquare } from 'lucide-react'
import Orb from '../components/Orb.jsx'
import Markdown from '../components/Markdown.jsx'
import ProposalCard from '../components/ProposalCard.jsx'
import { ErrorNote, SkeletonList, fmtDate } from '../components/ui.jsx'
import { useApp } from '../context/AppContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useSpeechRecognition, useSpeechSynthesis } from '../hooks/useSpeech.js'
import { api, streamChat } from '../services/api.js'

const norm = (m) => ({ id: m.id, role: m.role, content: m.content, sources: m.sources || [], proposal: m.proposal, proposalStatus: m.proposalStatus })
const WELCOME = 'Hello! I am Markus, your personal AI assistant. How can I assist you today?'

function Message({ m, isLast, busy, onRegenerate, onSpeak, onResolve }) {
  const toast = useToast()
  const user = m.role === 'user'
  const copy = async () => { try { await navigator.clipboard.writeText(m.content); toast('Copied.', 'success', 1500) } catch { toast('Copy was blocked by the browser.', 'error') } }
  return (
    <div className={`flex ${user ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[85%] ${user ? 'border border-violet-electric/30 bg-violet-deep/40' : 'glass'}`}>
        {user ? <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
          : m.content ? <Markdown>{m.content}</Markdown>
          : m.streaming ? <span className="inline-flex gap-1 py-1" aria-label="Markus is thinking">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-neon" style={{ animationDelay: `${i * 0.15}s` }} />)}</span> : null}
        {m.sources?.length > 0 && (
          <div className="mt-3 border-t border-white/10 pt-2 text-xs">
            <p className="mb-1 text-ink-dim">Sources from web search</p>
            <ol className="list-decimal space-y-0.5 pl-4">{m.sources.map((s, i) => <li key={i}><a className="text-violet-neon underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ol>
          </div>
        )}
        {m.proposal && <ProposalCard proposal={m.proposal} status={m.proposalStatus} onResolve={onResolve} />}
        {!user && m.content && !m.streaming && (
          <div className="mt-2 flex gap-1 text-ink-dim">
            <button className="rounded-lg p-1.5 hover:bg-white/10 hover:text-ink" onClick={copy} aria-label="Copy response" title="Copy"><Copy size={14} /></button>
            <button className="rounded-lg p-1.5 hover:bg-white/10 hover:text-ink" onClick={() => onSpeak(m.content)} aria-label="Read aloud" title="Read aloud"><Volume2 size={14} /></button>
            {isLast && !busy && <button className="rounded-lg p-1.5 hover:bg-white/10 hover:text-ink" onClick={onRegenerate} aria-label="Regenerate response" title="Regenerate"><RefreshCw size={14} /></button>}
          </div>
        )}
      </div>
    </div>
  )
}

export default function Chat() {
  const { id: activeId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const toast = useToast()
  const { settings, aiReady, meta, setActiveConv } = useApp()

  const [convs, setConvs] = useState(null)
  const [q, setQ] = useState('')
  const [showList, setShowList] = useState(false)
  const [messages, setMessages] = useState([])
  const [loadingConv, setLoadingConv] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [web, setWeb] = useState(false)
  const [voiceMode, setVoiceMode] = useState(false)

  const abortRef = useRef(null)
  const runRef = useRef(0)
  const skipLoad = useRef(null)
  const voiceRef = useRef(false)
  const handledNav = useRef(null)
  const endRef = useRef(null)
  const searchRef = useRef(null)

  const tts = useSpeechSynthesis({ voiceURI: settings?.voice, rate: settings?.speechSpeed || 1 })
  const micAllowed = settings?.microphoneEnabled !== false

  const stopVoice = useCallback(() => { voiceRef.current = false; setVoiceMode(false); speech.abort(); tts.stop() }, []) // eslint-disable-line
  const send = useCallback(async (text, { regenerate = false } = {}) => {
    if (busy || (!regenerate && !text?.trim())) return
    setBusy(true); setError(''); setInput('')
    const run = ++runRef.current
    const ctrl = new AbortController()
    abortRef.current = ctrl
    tts.stop()
    setMessages((m) => {
      const base = regenerate && m.at(-1)?.role === 'assistant' ? m.slice(0, -1) : m
      return [...base, ...(regenerate ? [] : [{ role: 'user', content: text }]), { role: 'assistant', content: '', streaming: true, sources: [] }]
    })
    const patchLast = (fn) => { if (run === runRef.current) setMessages((m) => { const c = [...m]; c[c.length - 1] = fn(c[c.length - 1]); return c }) }
    let spoken = ''
    try {
      await streamChat({ conversationId: activeId, message: regenerate ? undefined : text, regenerate, webSearch: web, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, {
        meta: (d) => { if (!activeId) { skipLoad.current = d.conversationId; navigate(`/app/chat/${d.conversationId}`, { replace: true }) } loadList() },
        sources: (d) => patchLast((l) => ({ ...l, sources: d.sources })),
        token: (d) => { spoken += d.text; patchLast((l) => ({ ...l, content: l.content + d.text })) },
        proposal: (d) => patchLast((l) => ({ ...l, proposal: d.action })),
        notice: (d) => toast(d.message, 'info'),
        error: (d) => { if (run === runRef.current) setError(d.message) },
        done: (d) => patchLast((l) => ({ ...l, id: d.messageId, streaming: false })),
      }, ctrl.signal)
    } catch (e) { if (run === runRef.current) setError(e.message) }
    if (run !== runRef.current) return
    setBusy(false)
    setMessages((m) => { const l = m.at(-1); return l?.role === 'assistant' && !l.content && !l.proposal ? m.slice(0, -1) : m.map((x, i) => i === m.length - 1 ? { ...x, streaming: false } : x) })
    if (spoken && (voiceRef.current || settings?.autoSpeak)) tts.speak(spoken, () => { if (voiceRef.current && micAllowed) speech.start() })
    else if (voiceRef.current) stopVoice()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, activeId, web, settings?.autoSpeak, micAllowed, tts])

  const speech = useSpeechRecognition({
    onFinal: (t) => send(t),
    onError: (e) => { toast(e === 'not-allowed' ? 'Microphone permission was denied.' : `Speech recognition error: ${e}`, 'error'); stopVoice() },
  })
  const startVoice = () => { if (!speech.supported) return toast('Speech recognition is not supported in this browser.', 'error'); voiceRef.current = true; setVoiceMode(true); tts.stop(); speech.start() }

  const loadList = useCallback(async () => {
    try { setConvs((await api.get(`/conversations${q ? `?q=${encodeURIComponent(q)}` : ''}`)).items) } catch (e) { setConvs([]); toast(e.message, 'error') }
  }, [q]) // eslint-disable-line
  useEffect(() => { const t = setTimeout(loadList, q ? 300 : 0); return () => clearTimeout(t) }, [loadList, q])

  useEffect(() => {
    if (skipLoad.current && skipLoad.current === activeId) { skipLoad.current = null; return }
    abortRef.current?.abort(); runRef.current++; setBusy(false); setError('')
    if (!activeId) { setMessages([]); return }
    setLoadingConv(true)
    api.get(`/conversations/${activeId}`).then((r) => setMessages(r.item.messages.map(norm)))
      .catch((e) => { toast(e.message, 'error'); navigate('/app/chat', { replace: true }) }).finally(() => setLoadingConv(false))
  }, [activeId]) // eslint-disable-line

  useEffect(() => {
    setActiveConv(activeId ? { title: convs?.find((c) => c.id === activeId)?.title || 'Conversation', count: messages.length } : null)
  }, [activeId, messages.length, convs, setActiveConv])
  useEffect(() => () => { setActiveConv(null); abortRef.current?.abort(); runRef.current++ }, [setActiveConv])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [messages])
  useEffect(() => { if (params.get('search')) { setShowList(true); searchRef.current?.focus() } }, [params])

  useEffect(() => {
    const s = location.state
    if (!s || handledNav.current === s || !settings) return
    handledNav.current = s
    navigate(location.pathname, { replace: true, state: null })
    if (s.prompt) send(s.prompt)
    else if (s.voice) startVoice()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, settings])

  const resolveProposal = (idx) => async (status) => {
    const m = messages[idx]
    if (m.id && activeId) await api.patch(`/conversations/${activeId}/messages/${m.id}`, { proposalStatus: status }).catch(() => {})
    setMessages((l) => l.map((x, i) => i === idx ? { ...x, proposalStatus: status } : x))
  }
  const removeConv = async (c) => {
    if (!window.confirm(`Delete "${c.title}"?`)) return
    try { await api.del(`/conversations/${c.id}`); if (c.id === activeId) navigate('/app/chat'); loadList() } catch (e) { toast(e.message, 'error') }
  }
  const clearAll = async () => {
    if (!window.confirm('Delete ALL conversations? This cannot be undone.')) return
    try { await api.del('/conversations'); navigate('/app/chat'); loadList(); toast('All conversations cleared.', 'success') } catch (e) { toast(e.message, 'error') }
  }
  const stop = () => { abortRef.current?.abort() }

  const orbState = error ? 'error' : speech.listening ? 'listening' : tts.speaking ? 'speaking' : busy ? 'thinking' : 'idle'
  const lastIdx = messages.length - 1

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 gap-4">
      {/* Sessions */}
      <aside className={`${showList ? 'flex' : 'hidden'} glass w-full shrink-0 flex-col rounded-2xl p-3 md:flex md:w-64`}>
        <button className="btn-violet mb-3 w-full" onClick={() => { navigate('/app/chat'); setShowList(false) }}><Plus size={16} />New chat</button>
        <div className="relative mb-3">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim" />
          <input ref={searchRef} className="input !pl-8" placeholder="Search chats" aria-label="Search chats" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {convs == null ? <SkeletonList n={4} /> : convs.length === 0 ? <p className="px-2 py-6 text-center text-sm text-ink-dim">{q ? 'No chats match your search.' : 'No chats yet.'}</p> : (
            <ul className="space-y-1">{convs.map((c) => (
              <li key={c.id} className={`group flex items-center gap-1 rounded-xl ${c.id === activeId ? 'bg-violet-deep/30' : 'hover:bg-white/5'}`}>
                <button className="min-w-0 flex-1 px-3 py-2 text-left" onClick={() => { navigate(`/app/chat/${c.id}`); setShowList(false) }}>
                  <span className="block truncate text-sm">{c.title}</span><span className="text-[11px] text-ink-dim">{fmtDate(c.updatedAt, false)}</span>
                </button>
                <button className="mr-1 rounded-lg p-1.5 text-ink-dim opacity-0 hover:text-red-300 focus:opacity-100 group-hover:opacity-100" onClick={() => removeConv(c)} aria-label={`Delete ${c.title}`}><Trash2 size={14} /></button>
              </li>))}</ul>
          )}
        </div>
        {convs?.length > 0 && <button className="btn-ghost mt-3 w-full !text-xs" onClick={clearAll}><Trash2 size={14} />Clear all conversations</button>}
      </aside>

      {/* Conversation */}
      <section className={`${showList ? 'hidden md:flex' : 'flex'} min-h-0 min-w-0 flex-1 flex-col`}>
        <div className="mb-2 flex items-center gap-3">
          <button className="btn-ghost md:hidden" onClick={() => setShowList(true)} aria-label="Show chat history"><History size={16} /></button>
          <Orb state={orbState} size={44} showWave={false} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-medium">{convs?.find((c) => c.id === activeId)?.title || 'New conversation'}</p>
            <p className="text-xs text-ink-dim">{{ idle: 'Ready', listening: 'Listening…', thinking: 'Thinking…', speaking: 'Speaking…', error: 'Error' }[orbState]}</p>
          </div>
          {(tts.speaking || voiceMode) && <button className="btn-ghost" onClick={stopVoice}><VolumeX size={16} />Stop</button>}
        </div>

        {!aiReady && <div className="mb-2"><ErrorNote>AI is not configured on the server, so Markus cannot reply yet. Add ANTHROPIC_* or OPENAI_* variables to backend/.env and restart.</ErrorNote></div>}

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto py-2 pr-1" aria-live="polite">
          {loadingConv ? <SkeletonList n={3} /> : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <Orb state={orbState} size={110} />
              <p className="max-w-md text-sm text-ink-dim">{aiReady ? WELCOME : 'Hello! I am Markus. I cannot reply until an AI provider is configured on the server.'}</p>
            </div>
          ) : messages.map((m, i) => (
            <Message key={m.id || i} m={m} isLast={i === lastIdx} busy={busy} onRegenerate={() => send(null, { regenerate: true })} onSpeak={(t) => tts.speak(t)} onResolve={resolveProposal(i)} />
          ))}
          <div ref={endRef} />
        </div>

        {error && <div className="mb-2"><ErrorNote>{error}</ErrorNote></div>}
        {speech.listening && <p className="mb-1 px-1 text-sm text-violet-neon" aria-live="polite">{speech.interim || 'Listening…'}</p>}
        <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="glass flex items-end gap-2 rounded-2xl p-2 focus-within:shadow-glow-sm">
          <button type="button" className={`btn-ghost !p-3 ${voiceMode ? '!border-violet-electric !text-violet-neon' : ''}`} onClick={voiceMode ? stopVoice : startVoice} disabled={!micAllowed || !speech.supported}
            aria-label={voiceMode ? 'Stop voice conversation' : 'Start voice conversation'} title={!micAllowed ? 'Microphone is disabled in Settings' : !speech.supported ? 'Speech recognition is not supported in this browser' : 'Voice conversation'}>
            {micAllowed ? <Mic size={18} /> : <MicOff size={18} />}
          </button>
          <button type="button" className={`btn-ghost !p-3 ${web ? '!border-violet-electric !text-violet-neon' : ''}`} onClick={() => setWeb((v) => !v)} disabled={!meta.searchConfigured} aria-pressed={web}
            aria-label="Use web search" title={meta.searchConfigured ? 'Answer with web search' : 'Web search is not configured on the server'}><Globe size={18} /></button>
          <textarea value={input} rows={Math.min(5, input.split('\n').length)} onChange={(e) => setInput(e.target.value)} placeholder="Message Markus…" aria-label="Message Markus" maxLength={8000}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }}
            className="min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm placeholder:text-ink-dim focus:outline-none" />
          {busy ? <button type="button" className="btn-violet !px-3.5" onClick={stop} aria-label="Stop generating"><Square size={16} /></button>
            : <button type="submit" className="btn-violet !px-3.5" disabled={!input.trim()} aria-label="Send message"><SendHorizonal size={16} /></button>}
        </form>
        <p className="mt-1.5 flex items-center gap-1.5 px-1 text-[11px] text-ink-dim"><MessagesSquare size={11} />Enter to send · Shift+Enter for a new line · Voice uses your browser’s speech service</p>
      </section>
    </div>
  )
}
