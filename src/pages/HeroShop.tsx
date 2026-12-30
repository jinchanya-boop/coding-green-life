import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AmbientBackground } from '../components/AmbientBackground'
import { Avatar } from '../components/Avatar'
import { useStudent } from '../context/StudentContext'
import { SHOP, lookValue, onSale, readShop, type ShopItem, type Slot } from '../data/shop'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { currentSeason } from '../lib/season'
import { sfx } from '../lib/sfx'

const TABS: { slot: Slot; name: string; pic: string }[] = [
  { slot: 'hat', name: 'ของบนหัว', pic: 'top_hat' },
  { slot: 'pet', name: 'เพื่อนคู่ใจ', pic: 'cat_face' },
]

/** "ร้านแต่งตัวฮีโร่": try things on for free, buy with tickets, wear what you own. */
export default function HeroShop() {
  const navigate = useNavigate()
  const { profile, buyItem, wearItem } = useStudent()
  const [slot, setSlot] = useState<Slot>('hat')
  const [trying, setTrying] = useState<ShopItem | null>(null)
  const [note, setNote] = useState<string | null>(null)
  if (!profile) return null

  const season = currentSeason()
  const shop = readShop(profile.drafts)
  const tickets = profile.arcade?.tickets ?? 0
  const look = lookValue(profile.avatar, shop)
  const owns = (i: ShopItem) => shop.own.includes(i.id)
  const worn = (i: ShopItem) => shop[i.slot] === i.id
  // seasonal things first, then cheap to dear; old seasonal things only for those who have them
  const list = SHOP.filter((i) => i.slot === slot && (onSale(i, season?.id ?? null) || owns(i))).sort((a, b) => Number(!!b.season) - Number(!!a.season) || a.price - b.price)

  const pick = (i: ShopItem) => {
    setTrying(i)
    setNote(null)
    sfx.pop()
  }
  const buy = (i: ShopItem) => {
    if (!buyItem(i.id)) return
    burstConfetti(70)
    sfx.levelUp()
    setNote(`ได้ “${i.name}” แล้ว! ใส่ให้เลย เพื่อนๆ จะเห็นในหน้า TOP 10 และต้นไม้ของห้อง`)
  }
  const wear = (i: ShopItem, on: boolean) => {
    wearItem(i.slot, on ? i.id : null)
    sfx.good()
    setNote(null)
  }
  const t = trying && trying.slot === slot ? trying : null

  return (
    <div className="min-h-screen eco-grid-bg pb-16 relative">
      <AmbientBackground />
      <header className="border-b border-white/5 relative z-10">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between gap-3">
          <button onClick={() => navigate('/world')} className="btn-ghost rounded-full px-3 py-1.5 text-xs">
            ← Green City
          </button>
          <span className="chip chip-gold text-sm !py-1 !px-3">🎟 {tickets} ตั๋ว</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 mt-5 relative z-10 space-y-5">
        <section className="glass-strong rounded-3xl p-5 grid sm:grid-cols-[auto_1fr] gap-5 items-center">
          <div className="mx-auto pt-10 pb-3 px-8 rounded-3xl" style={{ background: 'radial-gradient(circle at 50% 60%, rgba(244,185,66,0.22), transparent 70%)' }}>
            <Avatar id={look} size={130} hat={t?.slot === 'hat' ? t.id : undefined} pet={t?.slot === 'pet' ? t.id : undefined} />
          </div>
          <div className="space-y-2 text-center sm:text-left">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              ร้านแต่งตัว<span className="text-gradient">ฮีโร่</span>
            </h1>
            <p className="text-sm text-[var(--color-ink-dim)]">แตะของเพื่อลองใส่ฟรี ถูกใจค่อยแลกด้วยตั๋ว เพื่อนๆ จะเห็นชุดของเธอในหน้า TOP 10</p>
            {t && (
              <div className="rounded-2xl p-3 flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-2" style={{ background: 'rgba(8,21,18,0.4)' }}>
                <p className="font-display font-semibold">
                  {t.name} {t.season && <span className="chip chip-gold ml-1">ช่วงพิเศษ</span>}
                </p>
                {owns(t) ? (
                  worn(t) ? (
                    <button onClick={() => wear(t, false)} className="btn-ghost rounded-xl px-4 min-h-11 text-sm">
                      ถอดออก
                    </button>
                  ) : (
                    <button onClick={() => wear(t, true)} className="btn-primary rounded-xl px-5 min-h-11 font-semibold">
                      ใส่อันนี้
                    </button>
                  )
                ) : tickets >= t.price ? (
                  <button onClick={() => buy(t)} className="btn-gold rounded-xl px-5 min-h-11 font-display font-semibold">
                    แลกเลย 🎟 {t.price}
                  </button>
                ) : (
                  <p className="text-sm text-[var(--color-coral)]">ยังขาดตั๋วอีก {t.price - tickets} ใบ</p>
                )}
              </div>
            )}
            {note && (
              <p role="status" className="text-sm rounded-xl px-3 py-2 pop-in" style={{ background: 'rgba(94,234,212,0.12)' }}>
                🎉 {note}
              </p>
            )}
          </div>
        </section>

        {season && SHOP.some((i) => i.season === season.id && !owns(i)) && (
          <p className="rounded-2xl px-4 py-3 flex items-center gap-3 text-sm" style={{ background: 'linear-gradient(100deg,#7c2d12,#4c1d95)', border: '2px solid #fde047' }}>
            <img src={fluent(season.pic)} alt="" className="w-10 h-10 shrink-0 float-y" />
            <span>
              <b className="text-[#fde047]">ของพิเศษช่วง{season.name}!</b> มีขายเฉพาะช่วงนี้ แลกไว้แล้วเก็บไว้ได้ตลอดไป
            </span>
          </p>
        )}

        <div className="flex gap-2" role="tablist" aria-label="ประเภทของ">
          {TABS.map((x) => (
            <button
              key={x.slot}
              role="tab"
              aria-selected={slot === x.slot}
              onClick={() => setSlot(x.slot)}
              className="flex-1 rounded-2xl min-h-12 flex items-center justify-center gap-2 font-display font-semibold border"
              style={slot === x.slot ? { background: 'var(--color-mint)', borderColor: 'var(--color-mint)', color: 'var(--color-bg-deep)' } : { background: 'var(--color-surface)', borderColor: 'var(--color-surface-3)' }}
            >
              <img src={fluent(x.pic)} alt="" className="w-7 h-7" /> {x.name}
            </button>
          ))}
        </div>

        <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {list.map((i) => {
            const mine = owns(i)
            const on = worn(i)
            const picked = t?.id === i.id
            return (
              <li key={i.id}>
                <button
                  onClick={() => pick(i)}
                  aria-pressed={picked}
                  className="card-hover w-full rounded-2xl p-2.5 text-center border-2 flex flex-col items-center gap-1"
                  style={{ background: i.season ? 'linear-gradient(180deg,rgba(253,224,71,0.16),var(--color-surface))' : 'var(--color-surface)', borderColor: picked ? 'var(--color-gold)' : on ? 'var(--color-mint)' : 'var(--color-surface-3)' }}
                >
                  <img src={fluent(i.id)} alt="" className="w-14 h-14" />
                  <span className="text-xs leading-tight min-h-8 flex items-center">{i.name}</span>
                  <span className={`text-xs font-bold ${on ? 'text-[var(--color-mint)]' : mine ? 'text-[var(--color-ink-dim)]' : tickets >= i.price ? 'text-[var(--color-gold)]' : 'text-[var(--color-ink-faint)]'}`}>
                    {on ? '✓ ใส่อยู่' : mine ? 'ของฉัน' : `🎟 ${i.price}`}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <p className="text-center text-xs text-[var(--color-ink-dim)]">
          ตั๋วได้จากเช็กอิน ภารกิจรักษ์โลกจริง ผ่านภารกิจ ภารกิจประจำสัปดาห์ และต้นไม้ของห้อง ·{' '}
          <button onClick={() => navigate('/arcade')} className="underline">
            ดูทั้งหมด
          </button>
        </p>
      </main>
    </div>
  )
}
