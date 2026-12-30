import { fluent } from '../lib/fluent'
import type { ClawQuestion } from '../games/claw/clawContent'

const INK = '#e2f5f0'
const LINE = '#94e2d5'

function Arrow({ d, label, lx, ly }: { d: string; label?: string; lx?: number; ly?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={LINE} strokeWidth={3} markerEnd="url(#claw-arrow)" />
      {label && (
        <text x={lx} y={ly} fill={INK} fontSize={15} fontWeight={700} textAnchor="middle">
          {label}
        </text>
      )}
    </>
  )
}

/** Pictures for claw questions that talk about a shape or a flowchart. */
export function ClawFigure({ kind }: { kind: NonNullable<ClawQuestion['figure']> }) {
  return (
    <figure className="rounded-xl p-3 flex justify-center" style={{ background: 'var(--color-surface-2)' }}>
      {kind === 'parallelogram' ? (
        <svg viewBox="0 0 240 110" className="w-full max-w-60" role="img" aria-label="รูปสี่เหลี่ยมด้านขนานในผังงาน">
          <path d="M50 20H225L190 90H15Z" fill="#60a5fa33" stroke="#60a5fa" strokeWidth={4} strokeLinejoin="round" />
          <text x={120} y={66} fill={INK} fontSize={34} fontWeight={800} textAnchor="middle">
            ?
          </text>
        </svg>
      ) : (
        <svg viewBox="0 0 330 250" className="w-full max-w-80" role="img" aria-label="ผังงาน: รับขยะ แล้วถามว่าเป็นขวดไหม ถ้าใช่ไปถังรีไซเคิล ถ้าไม่ใช่ไปถังทั่วไป">
          <defs>
            <marker id="claw-arrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={6} markerHeight={6} orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10Z" fill={LINE} />
            </marker>
          </defs>
          {/* input: the banana peel */}
          <path d="M40 8H170L150 52H20Z" fill="#60a5fa33" stroke="#60a5fa" strokeWidth={3} strokeLinejoin="round" />
          <image href={fluent('banana')} x={34} y={12} width={36} height={36} />
          <text x={112} y={36} fill={INK} fontSize={15} fontWeight={700} textAnchor="middle">
            เปลือกกล้วย
          </text>
          <Arrow d="M95 52V74" />
          {/* decision */}
          <path d="M95 78L160 116L95 154L30 116Z" fill="#fbbf2433" stroke="#fbbf24" strokeWidth={3} strokeLinejoin="round" />
          <text x={95} y={121} fill={INK} fontSize={15} fontWeight={700} textAnchor="middle">
            เป็นขวด?
          </text>
          <Arrow d="M160 116H214" label="ใช่" lx={186} ly={108} />
          <rect x={216} y={94} width={106} height={44} rx={8} fill="#facc1533" stroke="#facc15" strokeWidth={3} />
          <text x={269} y={121} fill={INK} fontSize={14} fontWeight={700} textAnchor="middle">
            ถังรีไซเคิล
          </text>
          <Arrow d="M95 154V196" label="ไม่ใช่" lx={124} ly={180} />
          <rect x={42} y={200} width={106} height={44} rx={8} fill="#3b82f633" stroke="#3b82f6" strokeWidth={3} />
          <text x={95} y={227} fill={INK} fontSize={14} fontWeight={700} textAnchor="middle">
            ถังทั่วไป
          </text>
        </svg>
      )}
    </figure>
  )
}

/** A few lines of Python, read left to right whatever the page language. */
export function ClawCode({ code }: { code: string }) {
  return (
    <pre dir="ltr" className="rounded-xl px-4 py-3 text-sm leading-relaxed overflow-x-auto text-left" style={{ background: '#0b1715', color: '#a7f3d0', border: '1px solid #1f3d37', fontFamily: 'ui-monospace, Consolas, monospace' }}>
      <code>{code}</code>
    </pre>
  )
}
