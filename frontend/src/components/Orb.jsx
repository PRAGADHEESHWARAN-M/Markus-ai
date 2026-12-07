import { motion } from 'framer-motion'
import { useMemo } from 'react'

/**
 * Central AI orb. States: idle | listening | thinking | speaking | error
 * The waveform is a visual cue for the listening/speaking states; it is not a live audio-level meter
 * (the browser speech APIs do not expose audio levels).
 */
const CFG = {
  idle: { dur: 5, amp: 1.05 },
  listening: { dur: 1.4, amp: 1.1 },
  thinking: { dur: 2.2, amp: 1.03 },
  speaking: { dur: 0.9, amp: 1.08 },
  error: { dur: 3.5, amp: 1.02 },
}

function Waveform({ active }) {
  const bars = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    peak: 0.35 + Math.abs(Math.sin(i * 1.7)) * 0.65,
    delay: (i % 7) * 0.07,
  })), [])
  return (
    <div className="flex h-12 items-center justify-center gap-[3px]" aria-hidden="true">
      {bars.map((b, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-gradient-to-t from-violet-deep to-violet-neon"
          style={{ height: '100%', originY: 0.5 }}
          animate={active ? { scaleY: [0.15, b.peak, 0.2, b.peak * 0.7, 0.15] } : { scaleY: 0.12 }}
          transition={active ? { duration: 1.2, repeat: Infinity, delay: b.delay, ease: 'easeInOut' } : { duration: 0.4 }}
        />
      ))}
    </div>
  )
}

export default function Orb({ state = 'idle', size = 220, showWave = true }) {
  const { dur, amp } = CFG[state] ?? CFG.idle
  const isError = state === 'error'
  const particles = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ a: (360 / 14) * i, r: 0.56 + (i % 3) * 0.05, s: 3 + (i % 3) })), [])
  const label = { idle: 'Idle', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking', error: 'Error' }[state]

  return (
    <div className="flex flex-col items-center gap-5" role="img" aria-label={`Markus AI orb, ${label}`}>
      <div className="relative grid place-items-center" style={{ width: size * 1.5, height: size * 1.5 }}>
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(135,75,255,0.35), transparent 65%)' }}
          animate={{ opacity: [0.6, 1, 0.6], scale: [1, amp + 0.05, 1] }}
          transition={{ duration: dur, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="absolute rounded-full border border-violet-neon/50" style={{ width: size * 1.3, height: size * 1.3, boxShadow: '0 0 34px rgba(135,75,255,0.45), inset 0 0 34px rgba(135,75,255,0.25)' }} />
        <motion.div className="absolute" style={{ width: size * 1.3, height: size * 1.3 }} animate={{ rotate: 360 }} transition={{ duration: state === 'thinking' ? 4 : 18, repeat: Infinity, ease: 'linear' }}>
          <span className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-soft shadow-glow" />
        </motion.div>
        {[0.78, 0.66].map((k, i) => (
          <motion.div
            key={k}
            className="absolute rounded-full border border-violet-neon/20"
            style={{ width: size * (1 + k * 0.4), height: size * (1 + k * 0.4) }}
            animate={{ rotate: i ? -360 : 360 }}
            transition={{ duration: state === 'thinking' ? 8 : 40, repeat: Infinity, ease: 'linear' }}
          />
        ))}
        {state === 'thinking' && (
          <motion.div className="absolute inset-0" animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}>
            {particles.map((p, i) => (
              <span
                key={i}
                className="absolute left-1/2 top-1/2 rounded-full bg-violet-neon shadow-glow-sm"
                style={{ width: p.s, height: p.s, transform: `rotate(${p.a}deg) translate(${size * p.r}px) translate(-50%,-50%)` }}
              />
            ))}
          </motion.div>
        )}
        <motion.div
          className="relative rounded-full"
          style={{
            width: size, height: size,
            background: 'radial-gradient(circle at 34% 28%, #D9CCFF 0%, #874BFF 32%, #5425A8 68%, #1d0d3f 100%)',
            boxShadow: '0 0 70px -6px rgba(135,75,255,0.6), inset 0 -18px 40px rgba(9,8,15,0.55)',
          }}
          animate={{ scale: [1, amp, 1] }}
          transition={{ duration: dur, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle at 70% 78%, rgba(185,154,255,0.28), transparent 45%)' }} />
          {isError && (
            <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-amber-400 text-xs font-bold text-obsidian shadow-[0_0_14px_rgba(251,191,36,0.7)]">!</span>
          )}
        </motion.div>
      </div>
      {showWave && <Waveform active={state === 'listening' || state === 'speaking'} />}
    </div>
  )
}
