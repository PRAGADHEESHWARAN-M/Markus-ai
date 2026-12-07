import { useEffect, useState } from 'react'
import { Plus, Trash2, Copy } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useSpeechSynthesis } from '../hooks/useSpeech.js'
import { api } from '../services/api.js'
import { Field, PageHeader, Skeleton, Toggle } from '../components/ui.jsx'

const Card = ({ title, desc, children }) => (
  <section className="glass mb-4 rounded-2xl p-5">
    <h2 className="font-display text-base font-medium">{title}</h2>
    {desc && <p className="mb-4 mt-1 text-sm text-ink-dim">{desc}</p>}
    <div className="mt-3 space-y-4">{children}</div>
  </section>
)
const Row = ({ label, hint, children }) => (
  <div className="flex items-center justify-between gap-4"><div><p className="text-sm">{label}</p>{hint && <p className="text-xs text-ink-dim">{hint}</p>}</div>{children}</div>
)

export default function Settings() {
  const { settings, saveSettings, meta, companionOnline } = useApp()
  const toast = useToast()
  const tts = useSpeechSynthesis({ voiceURI: settings?.voice, rate: settings?.speechSpeed || 1 })
  const [sites, setSites] = useState('')
  const [flows, setFlows] = useState([])
  const [token, setToken] = useState('')

  useEffect(() => {
    if (!settings) return
    setSites((settings.approvedSites || []).join('\n'))
    setFlows((settings.workflows || []).map((w) => ({ name: w.name, urls: w.steps.filter((s) => s.action === 'open_url').map((s) => s.params?.url).filter(Boolean).join('\n') })))
  }, [settings?.approvedSites, settings?.workflows]) // eslint-disable-line

  if (!settings) return <div className="mx-auto w-full max-w-3xl pt-2"><Skeleton className="h-64" /></div>
  const save = async (patch, ok) => { try { await saveSettings(patch); if (ok) toast(ok, 'success', 2500) } catch (e) { toast(e.message, 'error') } }
  const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean)
  const configured = meta.providers.filter((p) => p.configured)

  return (
    <div className="mx-auto w-full max-w-3xl pt-2">
      <PageHeader title="Settings" subtitle="Voice, privacy, notifications and automation." />

      <Card title="Voice" desc="Speech uses your browser’s built-in voices.">
        <Field label="Voice">
          <select className="input" value={settings.voice} onChange={(e) => save({ voice: e.target.value })} disabled={!tts.supported}>
            <option value="">Browser default</option>
            {tts.voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
          </select>
        </Field>
        <Field label={`Speech speed: ${Number(settings.speechSpeed).toFixed(2)}×`}>
          <input type="range" min="0.5" max="2" step="0.05" value={settings.speechSpeed} onChange={(e) => save({ speechSpeed: Number(e.target.value) })} className="w-full accent-violet-electric" />
        </Field>
        <button className="btn-ghost" disabled={!tts.supported} onClick={() => tts.speak('Hello! I am Markus. This is how I will sound.')}>Test voice</button>
        <Row label="Read replies aloud automatically"><Toggle label="Read replies aloud" checked={settings.autoSpeak} onChange={(v) => save({ autoSpeak: v })} /></Row>
      </Card>

      <Card title="Privacy">
        <Row label="Allow microphone use" hint="Turn off to disable voice input everywhere in Markus."><Toggle label="Allow microphone" checked={settings.microphoneEnabled} onChange={(v) => save({ microphoneEnabled: v })} /></Row>
      </Card>

      <Card title="Notifications">
        <Row label="In-app reminder alerts"><Toggle label="In-app alerts" checked={settings.notificationPreferences?.inApp ?? true} onChange={(v) => save({ notificationPreferences: { inApp: v } })} /></Row>
        <Row label="Browser notifications" hint="Requires browser permission.">
          <Toggle label="Browser notifications" checked={!!settings.notificationPreferences?.browser} onChange={async (v) => {
            if (v) { if (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted') return toast('Notification permission was not granted.', 'error') }
            save({ notificationPreferences: { browser: v } })
          }} />
        </Row>
      </Card>

      <Card title="AI provider" desc="API keys live on the server and are never sent to your browser.">
        {configured.length === 0 ? <p className="text-sm text-amber-300">No provider is configured on the server yet.</p> : (
          <select className="input" value={settings.aiProvider} onChange={(e) => save({ aiProvider: e.target.value })} aria-label="AI provider">
            <option value="default">Server default</option>
            {configured.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
        )}
      </Card>

      <Card title="Automation permissions" desc="Markus can only open websites you list here, and only after you approve each action.">
        <Field label="Approved websites (one domain per line)" hint="Example: github.com — subdomains are included.">
          <textarea className="input" rows={4} value={sites} onChange={(e) => setSites(e.target.value)} placeholder="github.com" />
        </Field>
        <button className="btn-violet" onClick={() => save({ approvedSites: lines(sites.toLowerCase()) }, 'Approved sites saved.')}>Save sites</button>

        <div className="border-t border-white/10 pt-4">
          <p className="mb-1 text-sm">Workflows</p>
          <p className="mb-3 text-xs text-ink-dim">A workflow opens several approved websites in order. Ask Markus to “run the workflow Morning”. Only the websites listed above will open.</p>
          <div className="space-y-3">
            {flows.map((w, i) => (
              <div key={i} className="rounded-xl border border-white/10 p-3">
                <div className="mb-2 flex gap-2">
                  <input className="input" placeholder="Workflow name" value={w.name} maxLength={60} onChange={(e) => setFlows(flows.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} aria-label="Workflow name" />
                  <button className="btn-ghost !p-2" aria-label="Remove workflow" onClick={() => setFlows(flows.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
                </div>
                <textarea className="input" rows={3} placeholder="https://example.com (one URL per line)" value={w.urls} onChange={(e) => setFlows(flows.map((x, j) => j === i ? { ...x, urls: e.target.value } : x))} aria-label="Workflow URLs" />
              </div>))}
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn-ghost" onClick={() => setFlows([...flows, { name: '', urls: '' }])}><Plus size={15} />Add workflow</button>
            <button className="btn-violet" onClick={() => save({ workflows: flows.filter((w) => w.name.trim()).map((w) => ({ name: w.name.trim(), steps: lines(w.urls).map((url) => ({ action: 'open_url', params: { url } })) })) }, 'Workflows saved.')}>Save workflows</button>
          </div>
        </div>
      </Card>

      <Card title="Desktop companion" desc="Needed for opening desktop apps and organising files. It runs on your computer and has its own allow-list.">
        <p className="flex items-center gap-2 text-sm"><span className={`h-2 w-2 rounded-full ${companionOnline ? 'bg-emerald-400' : 'bg-ink-dim/50'}`} />{companionOnline ? 'Connected' : 'Not connected'}</p>
        <button className="btn-ghost" onClick={async () => { try { setToken((await api.post('/automation/companion-token')).token) } catch (e) { toast(e.message, 'error') } }}>Generate companion token</button>
        {token && (
          <div className="space-y-2">
            <p className="text-xs text-ink-dim">Valid for 30 days. Treat it like a password and put it in the companion’s environment as MARKUS_COMPANION_TOKEN.</p>
            <div className="flex gap-2"><input className="input font-mono text-xs" readOnly value={token} aria-label="Companion token" onFocus={(e) => e.target.select()} />
              <button className="btn-ghost !p-2" aria-label="Copy token" onClick={() => navigator.clipboard.writeText(token).then(() => toast('Copied.', 'success', 1500))}><Copy size={15} /></button></div>
          </div>
        )}
      </Card>

      <Card title="Keyboard shortcuts">
        <ul className="space-y-1.5 text-sm text-ink-dim">
          <li><kbd className="chip">Ctrl/⌘ + Shift + O</kbd> New conversation</li>
          <li><kbd className="chip">Ctrl/⌘ + K</kbd> Search conversations</li>
          <li><kbd className="chip">Ctrl/⌘ + /</kbd> Toggle system panel</li>
          <li><kbd className="chip">Enter</kbd> Send · <kbd className="chip">Shift + Enter</kbd> New line</li>
        </ul>
      </Card>
    </div>
  )
}
