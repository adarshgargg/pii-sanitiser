import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Check, Trash2, Sparkles, ArrowLeftRight, Upload, Download, X, Eye, EyeOff, ChevronDown, ChevronUp } from 'lucide-react'
import { CATEGORIES, sanitize, rehydrate } from './engine'
import { parseUploadedFile, ACCEPT_FILES } from './fileParser'

const SAMPLE_LOG = `[2026-12-24 16:42:11] INFO profile: User rohan.sharma@acme-corp.in (DOB: 14/08/1994)
[2026-12-24 16:42:12] DEBUG shipping: Address Flat 402, Lotus Nagar Road, Pune 411014
[2026-12-24 16:42:13] INFO kyc-pay: Verified PAN ABCDE1234F, UPI rohan.sharma@okaxis
[2026-12-24 16:42:14] WARN s3-client: Retrying upload with aws_access_key=AKIAIOSFODNN7EXAMPLE
[2026-12-24 16:42:15] ERROR webhook: Signing failed secret=x9KmP2vL8qR4zW7nB5cT1yF6jH3dA0sQ`

const DEFAULT_ENABLED = Object.fromEntries(CATEGORIES.map((c) => [c.id, true]))
const SCRAMBLE_CHARS = '!@#$%^&*01ABCDEF?_~'

const onMagnetMove = (e) => {
  const r = e.currentTarget.getBoundingClientRect()
  const dx = Math.max(-4, Math.min(4, ((e.clientX - r.left) / r.width - 0.5) * 8))
  const dy = Math.max(-4, Math.min(4, ((e.clientY - r.top) / r.height - 0.5) * 8))
  e.currentTarget.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`
}
const onMagnetLeave = (e) => {
  e.currentTarget.style.transform = 'translate3d(0, 0, 0)'
}

const pillAccent = (info) => {
  if (info.category === 'custom') return 'border-l-[#8B5CF6]'
  if (info.category === 'apiKeys' || info.tag === 'SECRET') return 'border-l-[#EF4444]'
  if (info.tag === 'IPV4') return 'border-l-[#3B82F6]'
  return 'border-l-[#F59E0B]'
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('dossier-theme') || 'dark')
  const [mode, setMode] = useState('sanitize')
  const [rawInput, setRawInput] = useState('')
  const [llmInput, setLlmInput] = useState('')
  const [enabled, setEnabled] = useState(DEFAULT_ENABLED)
  const [copied, setCopied] = useState(false)
  const [squashingId, setSquashingId] = useState(null)
  const [holdingClear, setHoldingClear] = useState(false)
  const [scrambleText, setScrambleText] = useState(null)
  const [fileName, setFileName] = useState('')
  const [parsing, setParsing] = useState(false)
  const [fileError, setFileError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [customInput, setCustomInput] = useState('')
  const [peeked, setPeeked] = useState({})
  const [vaultOpen, setVaultOpen] = useState(false)
  const [vaultRevealed, setVaultRevealed] = useState({})
  const holdTimerRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('dossier-theme', theme)
  }, [theme])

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
    setFileError('')
    setRawInput(SAMPLE_LOG)
    triggerScramble()
  }

  const loadFile = async (file) => {
    if (!file) return
    setFileError('')
    setParsing(true)
    try {
      const text = await parseUploadedFile(file)
      setMode('sanitize')
      setFileName(file.name)
      setRawInput(text)
      triggerScramble()
    } catch (err) {
      setFileError(err?.message || 'Failed to read file.')
    } finally {
      setParsing(false)
    }
  }

  const downloadName = (() => {
    if (!fileName) return 'sanitized.txt'
    const base = fileName.replace(/\.(pdf|docx)$/i, '')
    return `sanitized-${base}${/\.\w+$/.test(base) ? '' : '.txt'}`
  })()

  const handleDownload = () => {
    if (!outputText) return
    const blob = new Blob([outputText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = downloadName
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
      setFileError('')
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
  const statusLabel = scrambleText ?? `${total} ${total === 1 ? 'REDACTION' : 'REDACTIONS'}`

  return (
    <div className={`paper-grid min-h-screen text-[var(--ink-primary)] flex flex-col ${theme === 'paper' ? 'theme-paper' : ''}`}>
      <header className="border-b border-[var(--border-main)] bg-[var(--bg-panel)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-mono text-base font-bold tracking-wider uppercase text-[var(--ink-primary)]">
            REDACT
          </h1>
          <p className="font-mono text-[11px] tracking-widest uppercase text-[var(--ink-secondary)]">
            HIDE SENSITIVE INFO BEFORE SHARING • RUNS PRIVATELY IN YOUR BROWSER
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            aria-label="Toggle theme"
            onClick={() => setTheme((t) => (t === 'dark' ? 'paper' : 'dark'))}
            className="px-2.5 py-1.5 rounded-sm font-mono text-[11px] font-medium uppercase tracking-wider border border-[var(--border-main)] bg-[var(--bg-page)] text-[var(--ink-primary)] hover:bg-[var(--bg-alt)] transition"
          >
            {theme === 'dark' ? '☾ DARK' : '☀ PAPER'}
          </button>
          <div className="relative grid grid-cols-2 rounded-sm bg-[var(--bg-page)] p-0.5 border border-[var(--border-main)] font-mono text-xs">
            <span
              aria-hidden="true"
              className="tab-glide absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-[2px] bg-[var(--active-bg)]"
              style={{ transform: mode === 'rehydrate' ? 'translateX(100%)' : 'translateX(0%)' }}
            />
            {['sanitize', 'rehydrate'].map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`relative z-10 px-3 py-1.5 rounded-[2px] font-medium uppercase tracking-wider transition-colors ${
                  mode === m ? 'text-[var(--active-ink)]' : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {m === 'sanitize' ? 'Mask' : 'Restore'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="border-b border-[var(--border-main)] bg-[var(--bg-page)]/90 px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => toggleCat(c.id)}
              onAnimationEnd={() => setSquashingId(null)}
              className={`px-2.5 py-1 rounded-sm font-mono text-[11px] font-medium uppercase tracking-wide border transition-colors ${
                squashingId === c.id ? 'animate-squash' : ''
              } ${
                enabled[c.id]
                  ? 'bg-[var(--active-bg)] text-[var(--active-ink)] border-[var(--active-bg)]'
                  : 'bg-transparent text-[var(--ink-secondary)] border-[var(--border-main)] line-through hover:text-[var(--ink-primary)]'
              }`}
            >
              {c.label}
              {counts[c.id] ? ` (${counts[c.id]})` : ''}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="text-[var(--ink-secondary)] text-[11px] tracking-wider min-w-[108px] text-right">{statusLabel}</span>
          <button
            onClick={handleLoadSample}
            onMouseMove={onMagnetMove}
            onMouseLeave={onMagnetLeave}
            className="magnetic-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[var(--bg-panel)] hover:bg-[var(--bg-alt)] text-[var(--ink-primary)] border border-[var(--border-main)] uppercase text-[11px] font-medium"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--stamp-red)]" />
            Load Sample
          </button>
          <button
            onPointerDown={startHoldClear}
            onPointerUp={cancelHoldClear}
            onPointerLeave={cancelHoldClear}
            onPointerCancel={cancelHoldClear}
            title="Hold 600ms to clear"
            className={`relative overflow-hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[var(--bg-panel)] hover:bg-[var(--bg-alt)] text-[var(--ink-primary)] border select-none uppercase text-[11px] font-medium ${
              holdingClear ? 'border-[var(--stamp-red)]' : 'border-[var(--border-main)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-0 left-0 bg-[var(--stamp-red)]/30 ${
                holdingClear ? 'w-full transition-[width] duration-[600ms] ease-linear' : 'w-0 transition-[width] duration-150 ease-out'
              }`}
            />
            <Trash2 className="relative z-10 w-3.5 h-3.5 text-[var(--stamp-red)]" />
            <span className="relative z-10">{holdingClear ? 'Hold…' : 'Clear'}</span>
          </button>
          <button
            onClick={handleCopy}
            onMouseMove={onMagnetMove}
            onMouseLeave={onMagnetLeave}
            disabled={!outputText}
            className={`magnetic-btn inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-sm disabled:opacity-40 uppercase text-[11px] font-medium overflow-hidden whitespace-nowrap border ${
              copied
                ? 'w-[104px] bg-[var(--bg-panel)] text-[var(--ink-primary)] border-[var(--border-main)]'
                : 'w-[80px] bg-[var(--active-bg)] text-[var(--active-ink)] border-[var(--active-bg)] hover:opacity-90'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
            <span>{copied ? 'COPIED ✓' : 'Copy'}</span>
          </button>
          <button
            onClick={handleDownload}
            disabled={!outputText}
            title={`Download ${downloadName}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[var(--bg-panel)] hover:bg-[var(--bg-alt)] disabled:opacity-40 text-[var(--ink-primary)] border border-[var(--border-main)] uppercase text-[11px] font-medium transition"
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
            className="w-full rounded-sm bg-[var(--bg-panel)] border border-[var(--border-main)] px-3 py-1.5 font-mono text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75 focus:outline-none focus:border-[var(--stamp-red)]"
          />
        </div>
      </div>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-5">
        <section className="flex flex-col gap-1.5">
          <div className="font-mono text-[11px] font-medium uppercase tracking-widest text-[var(--ink-secondary)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span>{mode === 'sanitize' ? 'Original Text' : 'Masked Text'}</span>
              {mode === 'sanitize' && fileName && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[var(--bg-panel)] border border-[var(--border-main)] text-[var(--ink-primary)] normal-case font-mono text-[11px]">
                  {fileName}
                  <button
                    type="button"
                    aria-label="Remove loaded file"
                    onClick={() => {
                      setFileName('')
                      if (fileInputRef.current) fileInputRef.current.value = ''
                    }}
                    className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
            {mode === 'sanitize' ? (
              <div className="flex items-center gap-2">
                {parsing && <span className="text-[var(--stamp-red)] normal-case">Parsing file...</span>}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPT_FILES}
                  className="hidden"
                  onChange={(e) => loadFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={parsing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[var(--bg-panel)] hover:bg-[var(--bg-alt)] disabled:opacity-50 text-[var(--ink-primary)] border border-[var(--border-main)] text-[11px] uppercase tracking-wider transition"
                >
                  <Upload className="w-3 h-3" />
                  Upload File
                </button>
              </div>
            ) : (
              <span className="text-[var(--ink-secondary)] normal-case font-mono">
                {Object.keys(mapping).length} mapped tokens in memory
              </span>
            )}
          </div>
          {mode === 'sanitize' && fileError && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm border border-[var(--stamp-red)] bg-[var(--bg-panel)] text-[var(--stamp-red)] font-mono text-[11px]">
              <span>{fileError}</span>
              <button type="button" onClick={() => setFileError('')} aria-label="Dismiss error">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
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
                ? 'Paste text or drop a .pdf, .docx, .txt, .csv, .json, .md, .log, .env file here...'
                : 'Paste text with [EMAIL_1], [PAN_1] placeholders to restore original values...'
            }
            spellCheck={false}
            className={`flex-1 min-h-[380px] w-full rounded-sm bg-[var(--bg-panel)] p-4 font-mono text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/65 focus:outline-none resize-none transition ${
              dragging ? 'border-2 border-dashed border-[var(--stamp-red)]' : 'border border-[var(--border-main)]'
            }`}
          />
        </section>

        <section className="flex flex-col gap-1.5">
          <label className="font-mono text-[11px] font-medium uppercase tracking-widest text-[var(--ink-secondary)] flex items-center justify-between">
            <span>{mode === 'sanitize' ? 'Masked Output' : 'Restored Output'}</span>
            {mode === 'sanitize' && total > 0 && (
              <button
                onClick={() => { setLlmInput(sanitized); setMode('rehydrate') }}
                className="inline-flex items-center gap-1 text-[var(--ink-primary)] hover:text-[var(--stamp-red)] underline underline-offset-2 normal-case font-mono text-[11px]"
              >
                <ArrowLeftRight className="w-3 h-3" />
                Test in Restore
              </button>
            )}
          </label>
          {mode === 'sanitize' ? (
            <div
              aria-label="Sanitized Output"
              className="flex-1 min-h-[380px] max-h-[540px] w-full overflow-y-auto rounded-sm bg-[var(--bg-panel)] border border-[var(--border-main)] pt-8 px-4 pb-4 font-mono text-xs leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap break-words"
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
                        className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[11px] font-medium cursor-pointer transition ${
                          isPeeked
                            ? 'bg-[var(--peek-bg)] text-[var(--peek-ink)] border border-[var(--peek-border)]'
                            : `bg-[var(--pill-bg)] text-[var(--pill-ink)] border border-[var(--pill-border)] border-l-[2px] ${pillAccent(info)}`
                        }`}
                      >
                        {isPeeked ? mapping[part] : part}
                      </button>
                      <span
                        role="tooltip"
                        className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-sm bg-[var(--pill-bg)] border border-[var(--pill-border)] text-[var(--pill-ink)] text-[11px] font-mono whitespace-nowrap z-30"
                      >
                        Caught by: {info.method}
                      </span>
                    </span>
                  )
                })
              ) : (
                <span className="text-[var(--ink-secondary)]/65">Masked text will appear here...</span>
              )}
            </div>
          ) : (
            <textarea
              readOnly
              value={outputText}
              placeholder="Restored original text will appear here..."
              spellCheck={false}
              className="flex-1 min-h-[380px] w-full rounded-sm bg-[var(--bg-panel)] border border-[var(--border-main)] p-4 font-mono text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/65 focus:outline-none resize-none"
            />
          )}
        </section>
      </main>

      {mode === 'sanitize' && (
        <section className="px-5 pb-5">
          <div className="rounded-sm border border-[var(--border-main)] bg-[var(--bg-panel)] overflow-hidden">
            <div className="px-4 py-2.5 flex items-center justify-between font-mono text-xs border-b border-[var(--border-main)]">
              <button
                type="button"
                onClick={() => setVaultOpen((o) => !o)}
                className="inline-flex items-center gap-2 font-semibold uppercase tracking-wider text-[11px] text-[var(--ink-primary)] hover:text-[var(--stamp-red)]"
              >
                {vaultOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                <span>Saved Replacements ({vaultEntries.length} {vaultEntries.length === 1 ? 'item' : 'items'})</span>
              </button>
              {vaultOpen && vaultEntries.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllVault}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-[var(--bg-page)] hover:bg-[var(--bg-alt)] text-[var(--ink-primary)] border border-[var(--border-main)] text-[11px] uppercase tracking-wider transition"
                >
                  {allVaultRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {allVaultRevealed ? 'Hide All' : 'Reveal All'}
                </button>
              )}
            </div>
            {vaultOpen && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[var(--border-main)] max-h-56 overflow-y-auto">
                {vaultEntries.length === 0 ? (
                  <p className="text-xs font-mono text-[var(--ink-secondary)] col-span-full bg-[var(--bg-panel)] px-4 py-3">
                    No scrubbed tokens yet.
                  </p>
                ) : (
                  vaultEntries.map(([tok, orig], idx) => {
                    const shown = Boolean(vaultRevealed[tok])
                    return (
                      <div
                        key={tok}
                        className={`flex items-center justify-between gap-2 px-3 py-2 text-xs font-mono ${
                          idx % 2 === 0 ? 'bg-[var(--bg-panel)]' : 'bg-[var(--bg-alt)]'
                        }`}
                      >
                        <span className={`px-1.5 py-0.5 rounded-[2px] text-[11px] shrink-0 bg-[var(--pill-bg)] text-[var(--pill-ink)] border border-[var(--pill-border)] border-l-[2px] ${pillAccent(meta[tok])}`}>
                          {tok}
                        </span>
                        <span className={`truncate transition ${shown ? 'text-[var(--ink-primary)]' : 'blur-sm select-none text-[var(--ink-secondary)]'}`}>
                          {orig}
                        </span>
                        <button
                          type="button"
                          aria-label={shown ? `Hide ${tok}` : `Reveal ${tok}`}
                          onClick={() => setVaultRevealed((p) => ({ ...p, [tok]: !p[tok] }))}
                          className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shrink-0"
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
