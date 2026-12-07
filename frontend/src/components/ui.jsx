export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-semibold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-dim">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}
export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      {Icon && <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-deep/30 text-violet-neon"><Icon size={20} /></span>}
      <p className="font-display text-base">{title}</p>
      {text && <p className="max-w-sm text-sm text-ink-dim">{text}</p>}
      {children}
    </div>
  )
}
export const Skeleton = ({ className = 'h-14' }) => <div className={`animate-pulse rounded-xl bg-white/[0.06] ${className}`} />
export const SkeletonList = ({ n = 3 }) => <div className="flex flex-col gap-3">{Array.from({ length: n }, (_, i) => <Skeleton key={i} />)}</div>
export const ErrorNote = ({ children }) => children ? <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{children}</p> : null
export const Field = ({ label, children, hint }) => (
  <label className="block text-sm">
    <span className="mb-1.5 block text-ink-dim">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-ink-dim">{hint}</span>}
  </label>
)
export const Toggle = ({ checked, onChange, label, disabled }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
    className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-40 ${checked ? 'bg-violet-electric' : 'bg-white/15'}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
  </button>
)
export const fmtDate = (d, withTime = true) => d ? new Date(d).toLocaleString(undefined, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }) : ''
// <input type="datetime-local"> helpers (local time <-> ISO)
export const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16) }
export const fromLocalInput = (v) => v ? new Date(v).toISOString() : null
