import { useEffect, useRef } from 'react'

/** A small Python editor: line numbers, auto-indent, and the line of an error marked. */
export function CodeEditor({ value, badLine, onChange }: { value: string; badLine?: number; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const caret = useRef<number | null>(null)
  const lines = value.split('\n').length

  useEffect(() => {
    if (caret.current === null) return
    ref.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  const put = (from: number, to: number, text: string) => {
    caret.current = from + text.length
    onChange(value.slice(0, from) + text + value.slice(to))
  }
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const { selectionStart: s, selectionEnd: t } = e.currentTarget
    const before = value.slice(value.lastIndexOf('\n', s - 1) + 1, s)
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      put(s, t, '    ')
    } else if (e.key === 'Backspace' && s === t && before && !before.trim()) {
      e.preventDefault()
      put(s - (before.length % 4 || 4), s, '')
    }
  }

  // Indents after a new line. Read from the text, not the Enter key: phone keyboards often do not report keys.
  const onText = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value
    const s = e.target.selectionStart
    const newLine = next[s - 1] === '\n' && next.length === value.length + 1 && next.slice(0, s - 1) === value.slice(0, s - 1)
    if (!newLine) return onChange(next)
    const above = next.slice(next.lastIndexOf('\n', s - 2) + 1, s - 1)
    const pad = /^ */.exec(above)![0] + (above.trimEnd().endsWith(':') ? '    ' : '')
    caret.current = s + pad.length
    onChange(next.slice(0, s) + pad + next.slice(s))
  }

  return (
    <div className="flex font-mono text-base leading-7 py-2">
      <div className="w-9 shrink-0 text-right pr-2 text-[var(--color-ink-dim)] select-none" aria-hidden>
        {Array.from({ length: Math.max(lines, 7) }, (_, i) => (
          <div key={i} style={badLine === i + 1 ? { color: 'var(--color-coral)', fontWeight: 700 } : undefined}>
            {i + 1}
          </div>
        ))}
      </div>
      <textarea
        ref={ref}
        aria-label="พิมพ์โค้ด Python"
        value={value}
        onChange={onText}
        onKeyDown={onKeyDown}
        rows={Math.max(lines, 7)}
        wrap="off"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        placeholder="# พิมพ์โค้ด Python ตรงนี้"
        className="flex-1 min-w-0 bg-transparent outline-none resize-none overflow-x-auto text-[var(--color-ink)] pl-1 pr-3"
      />
    </div>
  )
}
