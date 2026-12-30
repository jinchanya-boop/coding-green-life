import { useState } from 'react'
import { useStudent } from '../context/StudentContext'
import { fluent } from '../lib/fluent'
import { hideNews, hiddenNews, newsFor } from '../lib/news'
import { useNews } from '../lib/useClassData'
import { todayKey } from '../data/greenHabits'

/** "ข่าวจากครู" on the map page. A student can close a message; it stays closed on this device. */
export function NewsBanner() {
  const { profile } = useStudent()
  const rows = useNews()
  const [hidden, setHidden] = useState(hiddenNews)
  if (!profile || !rows) return null
  const list = newsFor(rows, profile.className, todayKey(), hidden)
  if (!list.length) return null
  return (
    <div className="space-y-2 mb-6">
      {list.map((n) => (
        <section key={n.id} className="pop-in rounded-2xl p-3.5 flex items-start gap-3" style={{ background: 'linear-gradient(100deg,#78350f,#7c2d12)', border: '2px solid var(--color-gold)' }} aria-label="ข่าวจากครู">
          <img src={fluent(n.pic) ?? fluent('megaphone')} alt="" className="w-12 h-12 shrink-0 float-y" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#fde047]">📣 ข่าวจากครู{n.class_name ? ` ถึง ${n.class_name}` : ''}</p>
            <p className="font-display text-base sm:text-lg font-semibold leading-snug whitespace-pre-line break-words">{n.body}</p>
          </div>
          <button
            onClick={() => {
              hideNews(n.id)
              setHidden(hiddenNews())
            }}
            aria-label="ปิดข่าวนี้"
            className="rounded-lg w-9 h-9 shrink-0 text-white/80 hover:bg-white/10"
          >
            ✕
          </button>
        </section>
      ))}
    </div>
  )
}
