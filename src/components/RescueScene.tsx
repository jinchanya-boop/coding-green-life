import { DROPS, STUDENTS, type SceneState } from '../games/rescue/rescueContent'
import { fluent } from '../lib/fluent'

export type Mood = 'alarm' | 'work' | 'happy'

const SKY: Record<Mood, string> = {
  alarm: 'linear-gradient(180deg, #4c1d24 0%, #2a1a24 62%, #1f2a24 62%, #17201c 100%)',
  work: 'linear-gradient(180deg, #155e75 0%, #1f5f5b 62%, #1d4d3c 62%, #14382c 100%)',
  happy: 'linear-gradient(180deg, #38bdf8 0%, #a7e8f5 62%, #4ade80 62%, #22a35a 100%)',
}

function Fan({ on }: { on: boolean }) {
  return (
    <svg viewBox="-50 -50 100 100" className="w-full h-full" aria-label={on ? 'พัดลมหมุน' : 'พัดลมหยุด'}>
      <circle r="46" fill="#0f172a" stroke={on ? '#5eead4' : '#64748b'} strokeWidth="5" />
      <g className={on ? 'fan-spin' : undefined}>
        {[0, 120, 240].map((a) => (
          <path key={a} d="M0 0 C 8 -14 22 -34 2 -38 C -16 -38 -10 -14 0 0" fill={on ? '#a5f3fc' : '#94a3b8'} transform={`rotate(${a})`} />
        ))}
      </g>
      <circle r="6" fill="#e2e8f0" />
    </svg>
  )
}

/** The place in Green City that the program controls. Purely driven by the current step. */
export function RescueScene({ scene, mood, say }: { scene: SceneState; mood: Mood; say?: string }) {
  return (
    <div className="relative rounded-2xl overflow-hidden transition-all duration-500" style={{ height: 250, background: SKY[mood], border: `2px solid ${mood === 'alarm' ? '#f87171' : mood === 'happy' ? '#facc15' : '#2dd4bf66'}` }}>
      {mood === 'happy' && <img src={fluent('sun')} alt="" className="absolute right-4 top-3 w-12 h-12 float-y" />}
      {mood === 'alarm' && <img src={fluent('police_car_light')} alt="สัญญาณเตือน" className="absolute right-4 top-3 w-11 h-11 alarm-blink" />}

      {scene.kind === 'bottle' && (
        <div className="absolute inset-0">
          <div className="absolute left-[4%] bottom-6 flex gap-1 items-end" style={{ maxWidth: '50%' }}>
            {DROPS.map((d, i) =>
              i > scene.at ? <img key={d.key} src={fluent(d.key)} alt={d.name} className="w-9 h-9 sm:w-11 sm:h-11" /> : <span key={d.key} className="w-9 sm:w-11" />,
            )}
          </div>
          {scene.at >= 0 && scene.at < DROPS.length && <img key={scene.at} src={fluent(DROPS[scene.at].key)} alt={DROPS[scene.at].name} className="absolute w-12 h-12 drop-in" style={{ right: 'calc(8% + 52px)', top: 44 }} />}
          <div className="absolute right-[8%] bottom-4 rounded-xl flex flex-col items-center gap-2 pt-3" style={{ width: 152, height: 150, background: 'linear-gradient(90deg,#0f766e,#14b8a6)', border: '3px solid #99f6e4' }}>
            <span className="block w-16 h-2.5 rounded-full" style={{ background: '#042f2e' }} />
            <span key={scene.score} className="rounded-lg px-3 py-0.5 font-mono text-2xl font-bold grow-in" style={{ background: '#042f2e', color: scene.done && mood === 'alarm' ? '#fca5a5' : '#bef264' }}>
              {scene.score} แต้ม
            </span>
            <img src={fluent('recycling_symbol')} alt="" className="w-10 h-10" />
          </div>
        </div>
      )}

      {scene.kind === 'green' && (
        <div className="absolute inset-0">
          <div className="absolute left-[4%] top-4 rounded-xl px-3 py-1.5 flex items-center gap-1 font-display text-2xl font-bold" style={{ background: 'rgba(2,6,23,0.65)', color: (scene.temp ?? 0) >= 35 ? '#fdba74' : '#bae6fd' }}>
            <img src={fluent('thermometer')} alt="" className="w-8 h-8" />
            {scene.temp === null ? '--' : scene.temp}°C
          </div>
          <div className="absolute left-[62%] sm:left-1/2 -translate-x-1/2 top-4 w-24 h-24">
            <Fan on={scene.fan === 'on'} />
          </div>
          <div className="absolute inset-x-[6%] bottom-4 flex justify-around items-end pt-2 rounded-t-3xl" style={{ background: 'rgba(186,230,253,0.14)', border: '2px solid rgba(186,230,253,0.4)', height: 108 }}>
            {[0, 1, 2, 3].map((n) => {
              const wilt = scene.fan === 'off' && (scene.temp ?? 0) >= 35
              return <img key={n + String(wilt)} src={fluent(wilt ? 'wilted_flower' : n % 2 ? 'sunflower' : 'potted_plant')} alt="" className="w-14 h-14 sm:w-16 sm:h-16 grow-in" />
            })}
          </div>
          {scene.fan === 'on' && (scene.temp ?? 99) < 35 && <p className="absolute right-3 top-16 text-sm font-bold rounded-lg px-2 py-1" style={{ background: '#7f1d1d' }}>💸 เปลืองไฟ</p>}
        </div>
      )}

      {scene.kind === 'robot' && (
        <div className="absolute inset-0">
          <div className="absolute inset-x-[3%] bottom-3 grid" style={{ gridTemplateColumns: `repeat(${STUDENTS}, 1fr)` }}>
            {Array.from({ length: STUDENTS }, (_, k) => k + 1).map((n) => {
              const times = scene.checked.filter((c) => c === n).length
              return (
                <div key={n} className="flex flex-col items-center">
                  <span className="h-6 text-sm font-bold">{times === 1 ? '✅' : times > 1 ? <span style={{ color: '#fca5a5' }}>ซ้ำ ×{times}</span> : ''}</span>
                  <img src={fluent('student')} alt="" className="w-14 h-14" />
                  <span className="text-xs font-semibold rounded-full px-2" style={{ background: 'rgba(2,6,23,0.6)' }}>
                    คนที่ {n}
                  </span>
                </div>
              )
            })}
          </div>
          <img
            src={fluent('robot')}
            alt="หุ่นยนต์ตรวจเวร"
            className={`absolute w-16 h-16 top-12 -translate-x-1/2 transition-all duration-300 ${scene.stuck ? 'robot-stuck' : ''}`}
            style={{ left: scene.at === null ? (scene.done ? '50%' : '8%') : `${3 + ((scene.at - 0.5) * 94) / STUDENTS}%` }}
          />
        </div>
      )}

      {say && (
        <p className="absolute left-2 right-16 top-2 mx-auto w-fit max-w-[80%] rounded-full px-3 py-1 text-xs sm:text-sm font-semibold text-center z-10" style={{ background: 'rgba(2,6,23,0.82)', display: scene.kind === 'green' ? 'none' : undefined }}>
          {say}
        </p>
      )}
    </div>
  )
}
