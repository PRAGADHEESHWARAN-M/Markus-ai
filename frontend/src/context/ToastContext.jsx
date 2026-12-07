import { createContext, useCallback, useContext, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'

const Ctx = createContext(() => {})
export const useToast = () => useContext(Ctx)
const ICON = { success: CheckCircle2, error: AlertTriangle, info: Info }
const COLOR = { success: 'text-emerald-400', error: 'text-red-400', info: 'text-violet-neon' }

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const dismiss = (id) => setItems((l) => l.filter((t) => t.id !== id))
  const toast = useCallback((message, type = 'info', ms = 5000) => {
    const id = Math.random().toString(36).slice(2)
    setItems((l) => [...l.slice(-3), { id, message, type }])
    setTimeout(() => dismiss(id), ms)
  }, [])
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
        <AnimatePresence>
          {items.map((t) => {
            const Icon = ICON[t.type]
            return (
              <motion.div key={t.id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
                className="glass pointer-events-auto flex items-start gap-3 rounded-xl p-3 text-sm shadow-glow-sm">
                <Icon size={18} className={`mt-0.5 shrink-0 ${COLOR[t.type]}`} />
                <p className="flex-1">{t.message}</p>
                <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-ink-dim hover:text-ink"><X size={14} /></button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}
