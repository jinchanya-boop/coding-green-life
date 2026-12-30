import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStudent } from '../context/StudentContext'
import { timeAgo } from '../lib/classBoard'
import { fluent } from '../lib/fluent'
import { friendFeed } from '../lib/friendFeed'
import { useProjects, useRoster } from '../lib/useClassData'
import { Avatar } from './Avatar'

/** "เพื่อนๆ ทำอะไรกันอยู่": good news from classmates this week. Hidden when there is none. */
export function FriendFeed() {
  const { profile } = useStudent()
  const navigate = useNavigate()
  const rows = useRoster()
  const projects = useProjects()
  const items = useMemo(() => (profile && rows ? friendFeed(rows, projects ?? [], profile.id, profile.className) : []), [rows, projects, profile])
  if (!items.length) return null
  return (
    <section className="glass rounded-3xl p-4 sm:p-5 mb-6">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">
          <span className="relative flex w-2.5 h-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--color-mint)] opacity-60 animate-ping" />
            <span className="relative inline-flex rounded-full w-2.5 h-2.5 bg-[var(--color-mint)]" />
          </span>
          เพื่อนๆ ใน {profile!.className} ทำอะไรกันอยู่
        </h2>
        <button onClick={() => navigate('/progress')} className="text-xs text-[var(--color-ink-dim)] hover:text-[var(--color-ink)] shrink-0">
          ดูทั้งหมด →
        </button>
      </div>
      <ul className="space-y-1.5">
        {items.map((f) => {
          const body = (
            <>
              <Avatar id={f.avatar} size={34} />
              <span className="flex-1 min-w-0 text-sm leading-snug">
                <b className="font-display">{f.who}</b> {f.text}
                <span className="block text-[11px] text-[var(--color-ink-faint)]">{timeAgo(f.at)}</span>
              </span>
              <img src={fluent(f.pic)} alt="" className="w-8 h-8 shrink-0" />
            </>
          )
          return (
            <li key={f.id}>
              {f.to ? (
                <button onClick={() => navigate(f.to!)} className="w-full flex items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-white/5">
                  {body}
                </button>
              ) : (
                <div className="flex items-center gap-3 rounded-xl px-2.5 py-2">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
