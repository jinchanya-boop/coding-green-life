import { useState } from 'react'
import { MyGamePlay } from './GreenGameLab'
import { themeOf } from '../games/lab/labContent'
import { CRITERIA, stars, type FeedbackRow, type SharedGame } from '../lib/classArcade'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'
import { submitPeerFeedback } from '../lib/supabase'

export function Stars({ list }: { list: FeedbackRow[] }) {
  const s = stars(list)
  if (s === null) return <span className="text-[var(--color-ink-dim)]">ยังไม่มีดาว</span>
  return (
    <span className="whitespace-nowrap">
      <span className="text-[var(--color-gold)]">★</span> {s.toFixed(1)} <span className="text-[var(--color-ink-dim)]">({list.length} คน)</span>
    </span>
  )
}

const SCENE_BG = { day: '#38bdf8', sunset: '#fb923c', night: '#6366f1' }

/** One game on the shelf, drawn as a small arcade screen. */
export function GameCard({ g, by, list, done, onOpen }: { g: SharedGame; by: string; list: FeedbackRow[]; done: boolean; onOpen: () => void }) {
  const theme = themeOf(g.game.cfg.theme)
  const pics = g.game.cfg.items?.good.map((i) => i.pic) ?? [...new Set(theme.good)]
  return (
    <button onClick={onOpen} className="glass card-hover rounded-2xl p-2.5 text-left flex flex-col min-w-0">
      <span className="relative w-full rounded-xl flex items-end justify-center h-28 overflow-hidden" style={{ background: `linear-gradient(180deg, ${SCENE_BG[g.game.scene]}99, ${theme.accent}33)` }}>
        <span className="absolute top-2 inset-x-0 flex justify-center gap-2">
          {pics.map((p) => (
            <img key={p} src={fluent(p)} alt="" className="w-7 h-7" />
          ))}
        </span>
        <img src={fluent(g.game.hero)} alt="" className="w-16 h-16" />
      </span>
      <span className="font-display font-semibold leading-tight mt-2 break-words w-full">{g.game.name}</span>
      <span className="text-sm text-[var(--color-ink-dim)] w-full truncate">{by}</span>
      <span className="text-sm mt-auto pt-1.5 w-full flex flex-wrap justify-between gap-x-2">
        <Stars list={list} />
        {done && <span className="text-[var(--color-mint)]">✓ ให้ดาวแล้ว</span>}
      </span>
    </button>
  )
}

/** Play a shared game; the score to beat is the owner's. */
export function SharedGamePlay({ g, by, onPlayed }: { g: SharedGame; by: string; onPlayed?: () => void }) {
  const [beat, setBeat] = useState(0)
  return (
    <div className="space-y-3">
      <MyGamePlay game={{ ...g.game, best: Math.max(g.game.best, beat) }} by={by} how={g.how} message={g.message} onBest={setBeat} onPlayed={onPlayed} />
      {g.code && (
        <details className="rounded-2xl px-4 py-3 text-sm max-w-xl mx-auto" style={{ background: 'var(--color-surface)' }}>
          <summary className="cursor-pointer font-semibold">🐍 ดูโค้ด Python ของเกมนี้</summary>
          <pre className="mt-2 rounded-xl p-3 overflow-x-auto font-mono text-sm leading-relaxed" style={{ background: '#0B1E19' }}>
            {g.code}
          </pre>
        </details>
      )}
    </div>
  )
}

const IDEAS = [
  ['💚', 'ชอบไอเดียของผลงานนี้มาก'],
  ['💚', 'เข้าใจง่าย รู้เลยว่าต้องทำอะไร'],
  ['💚', 'ได้รู้เรื่องสิ่งแวดล้อมเพิ่มขึ้น'],
  ['🔧', 'ลองทำให้ง่ายขึ้นตอนเริ่มต้นอีกนิด'],
  ['🔧', 'ลองทำให้ท้าทายกว่านี้อีกนิด'],
  ['🔧', 'ลองเพิ่มกฎพิเศษอีก 1 ข้อ'],
]
const COMMENT_MAX = 300

export function RateForm({ projectId, me, onSent }: { projectId: string; me: string; onSent: (f: FeedbackRow) => void }) {
  const [scores, setScores] = useState<Record<string, number>>({})
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const left = CRITERIA.filter((c) => !scores[c.column]).length

  const add = (t: string) => setComment((c) => (c.includes(t) ? c : `${c.trim()} ${t}`.trim().slice(0, COMMENT_MAX)))
  const send = async () => {
    if (left || busy) return
    setBusy(true)
    setFailed(false)
    const row = { project_id: projectId, reviewer_student_id: me, ...scores, comment: comment.trim() }
    try {
      await submitPeerFeedback(row)
      sfx.levelUp()
      onSent({ id: -1, ...row } as unknown as FeedbackRow)
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }
  return (
    <section className="rounded-2xl p-4 border space-y-4" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-surface-3)' }}>
      <h2 className="font-display text-lg font-semibold">ให้ดาวผลงานนี้</h2>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
        {CRITERIA.map((c) => (
          <div key={c.id} role="radiogroup" aria-label={c.label}>
            <p className="text-sm">{c.label}</p>
            <div className="flex">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  role="radio"
                  aria-checked={scores[c.column] === n}
                  aria-label={`${n} ดาว`}
                  onClick={() => {
                    sfx.pop()
                    setScores((s) => ({ ...s, [c.column]: n }))
                  }}
                  className="w-11 h-11 text-3xl leading-none"
                  style={{ color: (scores[c.column] ?? 0) >= n ? 'var(--color-gold)' : 'var(--color-ink-faint)' }}
                >
                  {(scores[c.column] ?? 0) >= n ? '★' : '☆'}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div>
        <p className="text-sm mb-2">
          บอกเพื่อนหน่อยว่าชอบอะไร และลองปรับอะไรดี <span className="text-[var(--color-ink-dim)]">(แตะตัวอย่าง หรือพิมพ์เอง)</span>
        </p>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {IDEAS.map(([icon, t]) => (
            <button key={t} onClick={() => add(t)} className="btn-ghost rounded-full px-3 min-h-10 text-sm text-left">
              {icon} {t}
            </button>
          ))}
        </div>
        <textarea
          value={comment}
          maxLength={COMMENT_MAX}
          onChange={(e) => setComment(e.target.value)}
          aria-label="ความเห็นถึงเพื่อน"
          rows={3}
          className="w-full rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-surface-3)] px-3.5 py-2.5 outline-none focus:border-[var(--color-mint)] text-base resize-none"
        />
        <p className="text-xs text-[var(--color-ink-dim)]">ใช้คำสุภาพนะ หน้าจอเพื่อนจะไม่บอกว่าใครเขียน แต่คุณครูเห็น</p>
      </div>
      {failed && (
        <p role="alert" className="text-sm text-[var(--color-coral)]">
          ส่งไม่สำเร็จ ดาวที่ให้ไว้ยังอยู่ ลองกดส่งอีกครั้งนะ
        </p>
      )}
      <button onClick={send} disabled={left > 0 || busy} className="btn-primary w-full rounded-xl py-3 font-display font-semibold">
        {busy ? 'กำลังส่ง...' : left ? `ให้ดาวอีก ${left} ด้าน` : 'ส่งดาวให้เพื่อน'}
      </button>
    </section>
  )
}

/** Averages, for the owner and the teacher. */
export function FeedbackSummary({ list }: { list: FeedbackRow[] }) {
  return (
    <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
      {CRITERIA.map((c) => {
        const avg = list.reduce((s, f) => s + Number(f[c.column]), 0) / list.length
        return (
          <div key={c.id}>
            <div className="flex justify-between gap-2">
              <dt>{c.label}</dt>
              <dd className="tabular-nums">{avg.toFixed(1)} / 5</dd>
            </div>
            <div className="h-2 mt-1 rounded bg-[var(--color-surface-2)]" aria-hidden>
              <div className="h-full rounded" style={{ width: `${avg * 20}%`, background: 'var(--color-mint)' }} />
            </div>
          </div>
        )
      })}
    </dl>
  )
}

const TEXTS = [
  ['problem', 'ปัญหา'],
  ['goal', 'เป้าหมาย'],
  ['algorithm', 'ขั้นตอนความคิด'],
  ['flowchart', 'ผังงาน'],
  ['code_notes', 'โค้ด'],
  ['test_notes', 'ผลการทดสอบ'],
  ['debug_notes', 'การแก้ไข'],
  ['improve_notes', 'การปรับปรุง'],
  ['reflection', 'สะท้อนคิด'],
]
/** Text fields of a written project. */
export function WrittenWork({ row }: { row: object }) {
  const r = row as Record<string, string | null>
  return (
    <dl className="rounded-2xl p-4 border space-y-3" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-surface-3)' }}>
      {TEXTS.filter(([k]) => r[k]).map(([k, label]) => (
        <div key={k}>
          <dt className="text-sm text-[var(--color-mint)]">{label}</dt>
          <dd className="whitespace-pre-wrap break-words">{r[k]}</dd>
        </div>
      ))}
    </dl>
  )
}
