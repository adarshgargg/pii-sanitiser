import { useMemo, useState } from 'react'
import { ShieldCheck, Lock, Copy, Check, Trash2, Sparkles, ArrowLeftRight } from 'lucide-react'
import { CATEGORIES, sanitize, rehydrate } from './engine'

const SAMPLE_LOG = `[2026-12-24 16:42:11] INFO auth-svc: User rohan.sharma@acme-corp.in logged in from 192.168.14.88 (+91 9876543210)
[2026-12-24 16:42:12] DEBUG kyc-check: Verified PAN ABCDE1234F
[2026-12-24 16:42:13] WARN s3-client: Retrying upload with aws_access_key=AKIAIOSFODNN7EXAMPLE
[2026-12-24 16:42:14] TRACE gateway: Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfOTg3Iiwicm9sZSI6ImFkbWluIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
[2026-12-24 16:42:15] ERROR webhook: Signing failed secret=x9KmP2vL8qR4zW7nB5cT1yF6jH3dA0sQ`

const DEFAULT_ENABLED = Object.fromEntries(CATEGORIES.map((c) => [c.id, true]))

export default function App() {
  const [mode, setMode] = useState('sanitize')
  const [rawInput, setRawInput] = useState('')
  const [llmInput, setLlmInput] = useState('')
  const [enabled, setEnabled] = useState(DEFAULT_ENABLED)
  const [copied, setCopied] = useState(false)

  const { sanitized, mapping, counts, total } = useMemo(
    () => sanitize(rawInput, enabled),
    [rawInput, enabled],
  )
  const restored = useMemo(() => rehydrate(llmInput, mapping), [llmInput, mapping])

  const outputText = mode === 'sanitize' ? sanitized : restored
  const toggleCat = (id) => setEnabled((prev) => ({ ...prev, [id]: !prev[id] }))

  const handleCopy = async () => {
    if (!outputText) return
    await navigator.clipboard.writeText(outputText)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const handleClear = () => {
    if (mode === 'sanitize') setRawInput('')
    else setLlmInput('')
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight">PII &amp; Secret Sanitizer</h1>
            <p className="text-xs text-zinc-400">Client-side redaction &amp; reversible LLM re-hydration</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-950/70 text-emerald-300 border border-emerald-700/40">
            <Lock className="w-3.5 h-3.5" />
            Local Only • 0 Network Calls
          </span>
          <div className="flex rounded-lg bg-zinc-900 p-0.5 border border-zinc-800 text-xs">
            {['sanitize', 'rehydrate'].map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-md font-medium capitalize transition ${
                  mode === m ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {m === 'sanitize' ? 'Sanitize' : 'Re-hydrate'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="border-b border-zinc-800/60 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-zinc-900/40">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => toggleCat(c.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition ${
                enabled[c.id]
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-zinc-900 text-zinc-500 border-zinc-800 hover:text-zinc-300'
              }`}
            >
              {c.label}
              {counts[c.id] ? ` (${counts[c.id]})` : ''}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-400 font-mono">
            {total} {total === 1 ? 'redaction' : 'redactions'}
          </span>
          <button
            onClick={() => { setMode('sanitize'); setRawInput(SAMPLE_LOG) }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Load Sample
          </button>
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            onClick={handleCopy}
            disabled={!outputText}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-medium transition"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-5">
        <section className="flex flex-col gap-1.5">
          <label className="text-xs font-medium uppercase tracking-wider text-zinc-400 flex items-center justify-between">
            <span>{mode === 'sanitize' ? 'Raw Input' : 'Paste LLM Output (with [ENTITY_N] tokens)'}</span>
            {mode === 'rehydrate' && (
              <span className="text-zinc-500 normal-case font-mono">
                {Object.keys(mapping).length} mapped tokens in memory
              </span>
            )}
          </label>
          <textarea
            value={mode === 'sanitize' ? rawInput : llmInput}
            onChange={(e) => (mode === 'sanitize' ? setRawInput(e.target.value) : setLlmInput(e.target.value))}
            placeholder={
              mode === 'sanitize'
                ? 'Paste logs, JSON, stack traces, or env configs here...'
                : 'Paste LLM response containing [EMAIL_1], [AWS_KEY_1], etc...'
            }
            spellCheck={false}
            className="flex-1 min-h-[380px] w-full rounded-xl bg-zinc-900/80 border border-zinc-800 p-4 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/50 resize-none"
          />
        </section>

        <section className="flex flex-col gap-1.5">
          <label className="text-xs font-medium uppercase tracking-wider text-zinc-400 flex items-center justify-between">
            <span>{mode === 'sanitize' ? 'Sanitized Output' : 'Restored Output'}</span>
            {mode === 'sanitize' && total > 0 && (
              <button
                onClick={() => { setLlmInput(sanitized); setMode('rehydrate') }}
                className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 normal-case"
              >
                <ArrowLeftRight className="w-3 h-3" />
                Test in Re-hydrate
              </button>
            )}
          </label>
          <textarea
            readOnly
            value={outputText}
            placeholder={
              mode === 'sanitize'
                ? 'Sanitized output will appear here...'
                : 'Restored text will appear here...'
            }
            spellCheck={false}
            className="flex-1 min-h-[380px] w-full rounded-xl bg-zinc-900/50 border border-zinc-800 p-4 font-mono text-xs leading-relaxed text-emerald-200/90 placeholder:text-zinc-600 focus:outline-none resize-none"
          />
        </section>
      </main>
    </div>
  )
}
