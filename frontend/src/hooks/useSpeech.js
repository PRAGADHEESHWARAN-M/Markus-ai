import { useCallback, useEffect, useRef, useState } from 'react'

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

/** Browser speech-to-text. Note: Chrome/Edge send audio to their speech service. */
export function useSpeechRecognition({ lang, onFinal, onError }) {
  const ref = useRef(null)
  const cb = useRef({ onFinal, onError })
  cb.current = { onFinal, onError }
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')

  const start = useCallback(() => {
    if (!SR || ref.current) return
    const r = new SR()
    r.lang = lang || navigator.language || 'en-US'
    r.interimResults = true
    r.continuous = false
    r.onresult = (e) => {
      let f = '', i = ''
      for (let k = e.resultIndex; k < e.results.length; k++) (e.results[k].isFinal ? (f += e.results[k][0].transcript) : (i += e.results[k][0].transcript))
      setInterim(i)
      if (f.trim()) cb.current.onFinal?.(f.trim())
    }
    r.onerror = (e) => { if (!['no-speech', 'aborted'].includes(e.error)) cb.current.onError?.(e.error) }
    r.onend = () => { ref.current = null; setListening(false); setInterim('') }
    ref.current = r
    try { r.start(); setListening(true) } catch { ref.current = null }
  }, [lang])

  const stop = useCallback(() => ref.current?.stop(), [])
  const abort = useCallback(() => ref.current?.abort(), [])
  useEffect(() => () => ref.current?.abort(), [])
  return { supported: !!SR, listening, interim, start, stop, abort }
}

const plain = (t) => t
  .replace(/```[\s\S]*?```/g, ' (code block omitted) ')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/\[\d+\]/g, '')
  .replace(/[#*_>~|]/g, '')
  .replace(/\s+/g, ' ')
  .trim()

function chunk(text, max = 200) {
  const out = []
  let cur = ''
  for (const s of text.match(/[^.!?\n]+[.!?]*\s*/g) || [text]) {
    if ((cur + s).length > max && cur) { out.push(cur); cur = '' }
    cur += s
  }
  if (cur.trim()) out.push(cur)
  return out
}

/** Browser text-to-speech with stop support. Speaks in chunks to avoid long-utterance cutoffs. */
export function useSpeechSynthesis({ voiceURI, rate = 1 }) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [voices, setVoices] = useState([])
  const [speaking, setSpeaking] = useState(false)
  const session = useRef(0)

  useEffect(() => {
    if (!supported) return
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [supported])

  const stop = useCallback(() => {
    session.current++
    if (supported) window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [supported])

  const speak = useCallback((text, onEnd) => {
    if (!supported) return onEnd?.()
    const parts = chunk(plain(text))
    if (!parts.length) return onEnd?.()
    window.speechSynthesis.cancel()
    const my = ++session.current
    const voice = voices.find((v) => v.voiceURI === voiceURI)
    let i = 0
    setSpeaking(true)
    const next = () => {
      if (my !== session.current) return
      if (i >= parts.length) { setSpeaking(false); onEnd?.(); return }
      const u = new SpeechSynthesisUtterance(parts[i++])
      if (voice) u.voice = voice
      u.rate = rate
      u.onend = next
      u.onerror = () => { if (my === session.current) setSpeaking(false) }
      window.speechSynthesis.speak(u)
    }
    next()
  }, [supported, voices, voiceURI, rate])

  useEffect(() => () => { if (supported) window.speechSynthesis.cancel() }, [supported])
  return { supported, voices, speaking, speak, stop }
}
