import { useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, Copy } from 'lucide-react'

function CodeBlock({ children }) {
  const ref = useRef(null)
  const [done, setDone] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(ref.current?.innerText || ''); setDone(true); setTimeout(() => setDone(false), 1500) } catch { /* denied */ }
  }
  return (
    <div className="group relative">
      <button onClick={copy} aria-label="Copy code" className="absolute right-2 top-2 z-10 rounded-lg border border-white/10 bg-obsidian-2 p-1.5 text-ink-dim opacity-0 transition hover:text-ink focus:opacity-100 group-hover:opacity-100">
        {done ? <Check size={14} /> : <Copy size={14} />}
      </button>
      <pre ref={ref}>{children}</pre>
    </div>
  )
}

// react-markdown does not render raw HTML and strips unsafe URLs by default.
export default function Markdown({ children }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
        pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
        a: (props) => <a {...props} target="_blank" rel="noopener noreferrer" />,
      }}>{children}</ReactMarkdown>
    </div>
  )
}
