import { useEffect, useMemo, useRef, useState } from 'react'
import { ShieldCheck, Lock, Copy, Check, Trash2, Sparkles, ArrowLeftRight, Upload, Download, X, Eye, EyeOff, ChevronDown, ChevronUp } from 'lucide-react'
import { CATEGORIES, sanitize, rehydrate } from './engine'

const SAMPLE_LOG = `[2026-12-24 16:42:11] INFO profile: User rohan.sharma@acme-corp.in (DOB: 14/08/1994)
[2026-12-24 16:42:12] DEBUG shipping: Address Flat 402, Lotus Nagar Road, Pune 411014
[2026-12-24 16:42:13] INFO kyc-pay: Verified PAN ABCDE1234F, UPI rohan.sharma@okaxis
[2026-12-24 16:42:14] WARN s3-client: Retrying upload with aws_access_key=AKIAIOSFODNN7EXAMPLE
[2026-12-24 16:42:15] ERROR webhook: Signing failed secret=x9KmP2vL8qR4zW7nB5cT1yF6jH3dA0sQ`

const DEFAULT_ENABLED = Object.fromEntries(CATEGORIES.map((c) => [c.id, true]))
const BRAILLE = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
const SCRAMBLE_CHARS = '!@#$%^&*01ABCDEF?_~'
const ALLOWED_EXT = /\.(txt|log|json|env|csv)$/i

const onMagnetMove = (e) => {
  const r = e.currentTarget.getBoundingClientRect()
  const dx = Math.max(-4, Math.min(4, ((e.clientX - r.left) / r.width - 0.5) * 8))
  const dy = Math.max(-4, Math.min(4, ((e.clientY - r.top) / r.height - 0.5) * 8))
  e.currentTarget.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`
}
const onMagnetLeave = (e) => {
  e.currentTarget.style.transform = 'translate3d(0, 0, 0)'
}

const pillStyle = (info) => {
  if (info.category === 'custom') return 'bg-violet-500/15 text-violet-300 border-violet-500/30'
  if (info.category === 'apiKeys' || info.tag === 'SECRET') {
    return 'bg-red-500/15 text-red-300 border-red-500/30'
  }
  if (info.tag === 'IPV4') return 'bg-sky-500/15 text-sky-300 border-sky-500/30'
  return 'bg-amber-500/15 text-amber-300 border-amber-500/30'
}

export default function App() {
  const [mode, setMode] = useState('sanitize')
  const [rawInput, setRawInput] = useState('')
  const [llmInput, setLlmInput] = useState('')
  const [enabled, setEnabled] = useState(DEFAULT_ENABLED)
  const [copied, setCopied] = useState(false)
  const [squashingId, setSquashingId] = useState(null)
  const [holdingClear, setHoldingClear] = useState(false)
  const [spinnerIdx, setSpinnerIdx] = useState(0)
  const [scrambleText, setScrambleText] = useState(null)
  const [fileName, setFileName] = useState('')
  const [dragging, setDragging] = useState(false)
  const [customInput, setCustomInput] = useState('')
  const [peeked, setPeeked] = useState({})
  const [vaultOpen, setVaultOpen] = useState(false)
  const [vaultRevealed, setVaultRevealed] = useState({})
  const holdTimerRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    const id = setInterval(() => setSpinnerIdx((i) => (i + 1) % BRAILLE.length), 120)
    return () => clearInterval(id)
  }, [])

  const customTerms = useMemo(
    () => customInput.split(',').map((s) => s.trim()).filter(Boolean),
    [customInput],
  )
  const { sanitized, mapping, meta, counts, total } = useMemo(
    () => sanitize(rawInput, enabled, customTerms),
    [rawInput, enabled, customTerms],
  )
  const restored = useMemo(() => rehydrate(llmInput, mapping), [llmInput, mapping])
  const outputText = mode === 'sanitize' ? sanitized : restored
  const highlightedParts = useMemo(() => sanitized.split(/(\[[A-Z0-9_]+_\d+\])/g), [sanitized])

  const toggleCat = (id) => {
    setEnabled((prev) => ({ ...prev, [id]: !prev[id] }))
    setSquashingId(null)
    requestAnimationFrame(() => setSquashingId(id))
  }

  const triggerScramble = () => {
    const start = performance.now()
    const tick = setInterval(() => {
      if (performance.now() - start >= 250) {
        clearInterval(tick)
        setScrambleText(null)
        return
      }
      const rand = Array.from({ length: 12 }, () =>
        SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)],
      ).join('')
      setScrambleText(rand)
    }, 35)
  }

  const handleLoadSample = () => {
    setMode('sanitize')
    setFileName('')
    setRawInput(SAMPLE_LOG)
    triggerScramble()
  }

  const loadFile = (file) => {
    if (!file || !ALLOWED_EXT.test(file.name)) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      setMode('sanitize')
      setFileName(file.name)
      setRawInput(String(ev.target?.result ?? ''))
      triggerScramble()
    }
    reader.readAsText(file)
  }

  const handleDownload = () => {
    if (!outputText) return
    const blob = new Blob([outputText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName ? `sanitized-${fileName}` : 'sanitized.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCopy = async () => {
    if (!outputText) return
    await navigator.clipboard.writeText(outputText)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const startHoldClear = () => {
    if (!rawInput && !llmInput) return
    setHoldingClear(true)
    holdTimerRef.current = setTimeout(() => {
      setRawInput('')
      setLlmInput('')
      setFileName('')
      setPeeked({})
      setVaultRevealed({})
      if (fileInputRef.current) fileInputRef.current.value = ''
      setHoldingClear(false)
    }, 600)
  }

  const cancelHoldClear = () => {
    clearTimeout(holdTimerRef.current)
    setHoldingClear(false)
  }

  const vaultEntries = useMemo(() => Object.entries(mapping), [mapping])
  const allVaultRevealed = vaultEntries.length > 0 && vaultEntries.every(([tok]) => vaultRevealed[tok])
  const toggleAllVault = () => {
    setVaultRevealed(allVaultRevealed ? {} : Object.fromEntries(vaultEntries.map(([tok]) => [tok, true])))
  }
  const statusLabel = scrambleText ?? `${total} ${total === 1 ? 'redaction' : 'redactions'}`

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
            <span className="font-mono text-emerald-400 w-3 text-center" aria-hidden="true">
              {BRAILLE[spinnerIdx]}
            </span>
          </span>
          <div className="relative grid grid-cols-2 rounded-lg bg-zinc-900 p-0.5 border border-zinc-800 text-xs">
            <span
              aria-hidden="true"
              className="tab-glide absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-zinc-800 shadow-sm"
              style={{ transform: mode === 'rehydrate' ? 'translateX(100%)' : 'translateX(0%)' }}
            />
            {['sanitize', 'rehydrate'].map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`relative z-10 px-3 py-1.5 rounded-md font-medium transition-colors ${
                  mode === m ? 'text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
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
              onAnimationEnd={() => setSquashingId(null)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                squashingId === c.id ? 'animate-squash' : ''
              } ${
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
          <span className="text-zinc-400 font-mono min-w-[104px] text-right">{statusLabel}</span>
          <button
            onClick={handleLoadSample}
            onMouseMove={onMagnetMove}
            onMouseLeave={onMagnetLeave}
            className="magnetic-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Load Sample
          </button>
          <button
            onPointerDown={startHoldClear}
            onPointerUp={cancelHoldClear}
            onPointerLeave={cancelHoldClear}
            onPointerCancel={cancelHoldClear}
            title="Hold 600ms to clear"
            className="relative overflow-hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 select-none"
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-0 left-0 bg-red-500/30 ${
                holdingClear ? 'w-full transition-[width] duration-[600ms] ease-linear' : 'w-0 transition-[width] duration-150 ease-out'
              }`}
            />
            <Trash2 className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">{holdingClear ? 'Hold…' : 'Clear'}</span>
          </button>
          <button
            onClick={handleCopy}
            onMouseMove={onMagnetMove}
            onMouseLeave={onMagnetLeave}
            disabled={!outputText}
            className={`magnetic-btn inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-md disabled:opacity-40 text-white font-medium overflow-hidden whitespace-nowrap ${
              copied ? 'w-[98px] bg-emerald-500 shadow-sm shadow-emerald-500/30' : 'w-[74px] bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
            <span>{copied ? 'Copied ✓' : 'Copy'}</span>
          </button>
          <button
            onClick={handleDownload}
            disabled={!outputText}
            title={fileName ? `Download sanitized-${fileName}` : 'Download sanitized.txt'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 border border-zinc-700 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        </div>
        <div className="w-full pt-0.5">
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Custom terms to scrub (comma-separated, e.g. AcmeCorp, ProjectApollo)"
            className="w-full rounded-md bg-zinc-950/80 border border-zinc-800 px-3 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-violet-500/50"
          />
        </div>
      </div>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-5">
        <section className="flex flex-col gap-1.5">
          <div className="text-xs font-medium uppercase tracking-wider text-zinc-400 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span>{mode === 'sanitize' ? 'Raw Input' : 'Paste LLM Output (with [ENTITY_N] tokens)'}</span>
              {mode === 'sanitize' && fileName && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-200 normal-case font-mono text-[11px]">
                  {fileName}
                  <button
                    type="button"
                    aria-label="Remove loaded file"
                    onClick={() => {
                      setFileName('')
                      if (fileInputRef.current) fileInputRef.current.value = ''
                    }}
                    className="text-zinc-400 hover:text-zinc-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
            {mode === 'sanitize' ? (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.log,.json,.env,.csv"
                  className="hidden"
                  onChange={(e) => loadFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 normal-case transition"
                >
                  <Upload className="w-3 h-3" />
                  Upload File
                </button>
              </>
            ) : (
              <span className="text-zinc-500 normal-case font-mono">
                {Object.keys(mapping).length} mapped tokens in memory
              </span>
            )}
          </div>
          <textarea
            value={mode === 'sanitize' ? rawInput : llmInput}
            onChange={(e) => (mode === 'sanitize' ? setRawInput(e.target.value) : setLlmInput(e.target.value))}
            onDragOver={(e) => {
              if (mode === 'sanitize') { e.preventDefault(); setDragging(true) }
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              if (mode !== 'sanitize') return
              e.preventDefault()
              setDragging(false)
              loadFile(e.dataTransfer.files?.[0])
            }}
            placeholder={
              mode === 'sanitize'
                ? 'Paste logs, JSON, stack traces, or drop a .txt/.log/.json/.env/.csv file here...'
                : 'Paste LLM response containing [EMAIL_1], [AWS_KEY_1], etc...'
            }
            spellCheck={false}
            className={`flex-1 min-h-[380px] w-full rounded-xl bg-zinc-900/80 p-4 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none resize-none transition ${
              dragging ? 'border-2 border-dashed border-emerald-400 bg-emerald-950/20' : 'border border-zinc-800 focus:border-emerald-500/50'
            }`}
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
          {mode === 'sanitize' ? (
            <div
              aria-label="Sanitized Output"
              className="flex-1 min-h-[380px] max-h-[540px] w-full overflow-y-auto rounded-xl bg-zinc-900/50 border border-zinc-800 pt-8 px-4 pb-4 font-mono text-xs leading-relaxed text-zinc-200 whitespace-pre-wrap break-words"
            >
              {sanitized ? (
                highlightedParts.map((part, i) => {
                  const info = meta[part]
                  if (!info) return <span key={i}>{part}</span>
                  const isPeeked = Boolean(peeked[part])
                  return (
                    <span key={i} className="group relative inline-flex items-center align-baseline mx-0.5">
                      <button
                        type="button"
                        onClick={() => setPeeked((prev) => ({ ...prev, [part]: !prev[part] }))}
                        title={`Caught by: ${info.method} (click to ${isPeeked ? 'hide' : 'peek'})`}
                        className={`px-1.5 py-0.5 rounded border text-[11px] font-medium cursor-pointer transition ${
                          isPeeked
                            ? 'bg-zinc-800 text-zinc-100 border-amber-400/70 ring-1 ring-amber-400/40'
                            : pillStyle(info)
                        }`}
                      >
                        {isPeeked ? mapping[part] : part}
                      </button>
                      <span
                        role="tooltip"
                        className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-zinc-950 border border-zinc-700 text-zinc-100 text-[11px] font-sans whitespace-nowrap shadow-lg z-30"
                      >
                        Caught by: {info.method}
                      </span>
                    </span>
                  )
                })
              ) : (
                <span className="text-zinc-600">Sanitized output will appear here...</span>
              )}
            </div>
          ) : (
            <textarea
              readOnly
              value={outputText}
              placeholder="Restored text will appear here..."
              spellCheck={false}
              className="flex-1 min-h-[380px] w-full rounded-xl bg-zinc-900/50 border border-zinc-800 p-4 font-mono text-xs leading-relaxed text-emerald-200/90 placeholder:text-zinc-600 focus:outline-none resize-none"
            />
          )}
        </section>
      </main>

      {mode === 'sanitize' && (
        <section className="px-5 pb-5">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
            <div className="px-4 py-2.5 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setVaultOpen((o) => !o)}
                className="inline-flex items-center gap-2 font-medium text-zinc-200 hover:text-white"
              >
                {vaultOpen ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                <span>Token Vault ({vaultEntries.length} {vaultEntries.length === 1 ? 'item' : 'items'})</span>
              </button>
              {vaultOpen && vaultEntries.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllVault}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition"
                >
                  {allVaultRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {allVaultRevealed ? 'Hide All' : 'Reveal All'}
                </button>
              )}
            </div>
            {vaultOpen && (
              <div className="border-t border-zinc-800/80 px-4 py-3 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                {vaultEntries.length === 0 ? (
                  <p className="text-xs text-zinc-500 col-span-full">No scrubbed tokens yet.</p>
                ) : (
                  vaultEntries.map(([tok, orig]) => {
                    const shown = Boolean(vaultRevealed[tok])
                    return (
                      <div key={tok} className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/70 border border-zinc-800/80 px-2.5 py-1.5 text-xs font-mono">
                        <span className={`px-1.5 py-0.5 rounded border text-[11px] shrink-0 ${pillStyle(meta[tok])}`}>{tok}</span>
                        <span className={`truncate transition ${shown ? 'text-zinc-200' : 'blur-sm select-none text-zinc-400'}`}>{orig}</span>
                        <button
                          type="button"
                          aria-label={shown ? `Hide ${tok}` : `Reveal ${tok}`}
                          onClick={() => setVaultRevealed((p) => ({ ...p, [tok]: !p[tok] }))}
                          className="text-zinc-400 hover:text-zinc-100 shrink-0"
                        >
                          {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
