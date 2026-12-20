import { describe, expect, it } from 'vitest'
import { byMission, classesOf, nextGoal, nicknames, rank, stats, toPlayers, type RosterRow } from './classBoard'

const row = (id: string, scores: number[], extra: Partial<RosterRow> = {}): RosterRow => ({
  id, name: `เด็กชาย${id} ทดสอบ`, class_name: 'ม.2/1', avatar: 'fern', xp: 100, updated_at: '2026-12-20T05:00:00Z',
  missions: { m1: { status: 'unlocked', bestScore: 0 }, ...Object.fromEntries(scores.map((s, i) => [`m${i + 1}`, { status: 'completed', bestScore: s }])) },
  ...extra,
})

describe('class board', () => {
  it('shows first names only, adding a surname letter for namesakes in one class', () => {
    const n = nicknames([
      { id: '1', name: 'เด็กหญิงมานี ใจดี', class_name: 'ม.2/1' },
      { id: '2', name: 'ด.ญ. มานี  เรียนเก่ง', class_name: 'ม.2/1' },
      { id: '3', name: 'นายปิติ รักเรียน', class_name: 'ม.2/1' },
      { id: '4', name: 'มานี สุขใจ', class_name: 'ม.2/2' },
      { id: '5', name: '', class_name: 'ม.2/2' },
    ])
    expect([...n.values()]).toEqual(['มานี จ.', 'มานี ร.', 'ปิติ', 'มานี', 'เพื่อน'])
  })
  it('ranks by missions, then score, then XP, and shares places on a tie', () => {
    const r = rank(toPlayers([
      row('ก', [100]), row('ข', [60, 60]), row('ค', [90, 90]), row('ง', [60, 60]), row('จ', [60, 60], { xp: 200 }), row('ฉ', []),
    ]))
    expect(r.map((p) => [p.id, p.pos])).toEqual([['ค', 1], ['จ', 2], ['ข', 3], ['ง', 3], ['ก', 5]])
    expect(nextGoal(r, 'ค')).toBeNull()
    expect(nextGoal(r, 'จ')).toContain('60 คะแนน')
    expect(nextGoal(r, 'ง')).toContain('XP เพิ่มอีก 100')
    expect(nextGoal(r, 'ก')).toContain('อีก 1 ด่าน')
    expect(nextGoal(r, 'ฉ')).toBeNull()
  })
  it('tells accounts that never played from students who came in', () => {
    const now = new Date('2026-12-20T06:00:00Z')
    const p = toPlayers([
      row('ก', [80, 80]), row('ข', [], { updated_at: '2026-12-10T05:00:00Z' }),
      row('ค', [], { missions: {}, xp: 0 }), row('ง', [], { missions: null, xp: 0 }), row('จ', [1, 1, 1, 1, 1, 1, 1], { class_name: 'ม.2/10' }), row('ฉ', [], { class_name: 'ม.2/2' }),
    ])
    expect(stats(p, now)).toEqual({ total: 6, joined: 4, today: 3, passed: 9, finished: 1 })
    expect(byMission(p).map((g) => g.length)).toEqual([2, 0, 1, 0, 0, 0, 0, 1])
    expect(classesOf(p)).toEqual(['ม.2/1', 'ม.2/2', 'ม.2/10'])
  })
})
