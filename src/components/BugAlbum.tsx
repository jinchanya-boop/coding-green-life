import { BUG_CARDS, GOLD_AT, cardsFound, type BugAlbumData, type BugId, type CardId } from '../games/rescue/bossContent'
import { fluent } from '../lib/fluent'

const IDS = Object.keys(BUG_CARDS) as CardId[]

/** The detective's case file: one card per bug the student has caught. */
export function BugAlbum({ album }: { album: BugAlbumData }) {
  return (
    <section className="rounded-3xl p-4 space-y-3 text-left" style={{ background: 'linear-gradient(160deg,#3f2d1a,#241a10)', border: '2px solid #b98a4a' }}>
      <div className="flex items-center gap-2">
        <img src={fluent('file_folder')} alt="" className="w-9 h-9" />
        <h2 className="font-display text-lg font-bold flex-1">แฟ้มคดีของฉัน</h2>
        <span className="text-sm font-bold text-[#fde68a]">
          {cardsFound(album)}/{IDS.length} ใบ
        </span>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {IDS.map((id) => {
          const c = BUG_CARDS[id]
          const n = album.caught[id] ?? 0
          const stars = id === 'king' ? 0 : (album.stars[id as BugId] ?? 0)
          const gold = n >= GOLD_AT[id]
          if (!n)
            return (
              <div key={id} className="rounded-2xl p-3 flex gap-3 items-center" style={{ border: '2px dashed rgba(255,255,255,0.3)', background: 'rgba(0,0,0,0.25)' }}>
                <img src={fluent(c.pic)} alt="" className="w-14 h-14 shrink-0" style={{ filter: 'brightness(0)', opacity: 0.55 }} />
                <p className="text-sm">
                  <b className="font-display text-base">???</b>
                  <br />
                  พบได้ที่: {c.where}
                </p>
              </div>
            )
          return (
            <div key={id} className="rounded-2xl p-3 space-y-2" style={{ background: gold ? 'linear-gradient(135deg,#92610a,#4a3208)' : `linear-gradient(135deg, ${c.color}55, rgba(0,0,0,0.35))`, border: `2px solid ${gold ? '#fde047' : c.color}` }}>
              <div className="flex gap-3 items-center">
                <span className="relative shrink-0">
                  {id === 'king' && <img src={fluent('crown')} alt="" className="absolute left-1/2 -translate-x-1/2 -top-4 w-7 h-7 z-10" />}
                  <img src={fluent(c.pic)} alt="" className="w-14 h-14" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-base font-bold">
                    {c.name} {gold && <span className="text-xs text-[#fde047]">✨ การ์ดทอง</span>}
                  </p>
                  <p className="text-xs">
                    {stars > 0 && `${'⭐'.repeat(stars)} · `}
                    {id === 'king' ? 'ปราบ' : 'จับ'}ได้ {n} ครั้ง{!gold && ` · อีก ${GOLD_AT[id] - n} ครั้งเป็นการ์ดทอง`}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed">
                <b>นิสัย:</b> {c.trait}
                <br />
                <b>วิธีปราบ:</b> {c.cure}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
