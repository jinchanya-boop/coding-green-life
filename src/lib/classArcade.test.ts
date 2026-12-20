import { describe, expect, it } from 'vitest'
import { EMPTY_ANSWERS, START_PLAN, configOf, itemsOf, starterCode, type CreatorAnswers } from '../games/creator/creatorContent'
import type { MyGame } from '../games/lab/labContent'
import { RIGHT_RULES } from '../games/lab/labEngine'
import { CRITERIA, groupByProject, isChanged, packM5, packM7, readGame, shelfOrder, stars, type FeedbackRow, type ProjectRow } from './classArcade'

const m5: MyGame = { name: 'น้ำใส', hero: 'turtle', scene: 'night', best: 120, cfg: { theme: 'water', rules: RIGHT_RULES, speed: 3, lives: 4, seconds: 45 } }
const base: CreatorAnswers = { ...EMPTY_ANSWERS, topic: 'late', gameName: 'ตื่นเช้า', goal: 'ไปทันเข้าแถว', tune: { speed: 2, lives: 3, seconds: 60 }, best: 70 }
const m7 = { ...base, code: starterCode(START_PLAN, itemsOf(base)) }
const asRow = (p: Record<string, unknown>, id = 'p1') => ({ id, student_id: 's', ...p }) as unknown as ProjectRow
const fb = (project_id: string, reviewer_student_id: string, n: number): FeedbackRow => ({
  id: 1, project_id, reviewer_student_id, clarity_score: n, fun_score: n, correctness_score: n, creativity_score: n, problem_solving_score: n, env_benefit_score: n, comment: null,
})

describe('class arcade', () => {
  it('a shared game comes back exactly as its owner made it', () => {
    expect(readGame(asRow(packM5(m5)))!.game).toEqual(m5)
    const g = readGame(asRow(packM7(m7)))!
    expect(g.game.cfg).toEqual(configOf(m7))
    expect([g.game.name, g.game.best, g.message, g.code]).toEqual(['ตื่นเช้า', 70, 'ไปทันเข้าแถว', m7.code])
  })
  it('notices a change after sharing', () => {
    const row = asRow(packM5(m5))
    expect(isChanged(row, packM5(m5))).toBe(false)
    expect(isChanged(row, packM5({ ...m5, hero: 'frog' }))).toBe(true)
  })
  it('broken or tampered rows never reach the game engine', () => {
    const row = (d: unknown) => asRow({ project_type: 'class_game', title: 'x', code_notes: typeof d === 'string' ? d : JSON.stringify(d) })
    expect(readGame(asRow({ ...packM5(m5), project_type: 'game' }))).toBeNull()
    for (const bad of ['', '{', 'null', '5', {}, { from: 'm5', theme: 'x' }, { from: 'm7', topic: 'late' }, { from: 'm7', topic: 'x', code: 'a=1' }]) expect(readGame(row(bad))).toBeNull()
    const g = readGame(row({ from: 'm5', theme: 'power', hero: '../x', scene: 7, speed: 1e9, lives: -4, seconds: 'a', best: null }))!
    expect(g.game).toMatchObject({ hero: 'robot', scene: 'day', best: 0, cfg: { speed: 5, lives: 1, seconds: 45 } })
  })
  it('stars and shelf order', () => {
    expect(CRITERIA.map((c) => c.column)).toEqual(['clarity_score', 'fun_score', 'correctness_score', 'creativity_score', 'problem_solving_score', 'env_benefit_score'])
    expect(stars([])).toBeNull()
    expect(stars([fb('a', 'x', 5), fb('a', 'y', 4)])).toBe(4.5)
    const list = ['a', 'b', 'c'].map((id) => ({ row: asRow({}, id) }))
    const f = groupByProject([fb('a', 'me', 5), fb('b', 'x', 3)])
    expect(shelfOrder(list, f, 'me').map((x) => x.row.id)).toEqual(['c', 'b', 'a'])
  })
})
