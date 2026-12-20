import { EMPTY_ANSWERS, ITEMS, TOPICS, configOf, howToPlay, type CreatorAnswers } from '../games/creator/creatorContent'
import { HEROES, SCENES, THEMES, themeOf, type MyGame, type SceneId } from '../games/lab/labContent'
import { RIGHT_RULES } from '../games/lab/labEngine'
import { FEEDBACK_CRITERIA } from '../data/creatorStudioContent'

/*
 * "ตู้เกมของห้อง": a game made in Mission 5 or 7 is stored as one row of the
 * existing `projects` table (no new SQL): project_type = GAME_TYPE and the
 * game itself as JSON in `code_notes`.
 */
export const GAME_TYPE = 'class_game'
export type GameSource = 'm5' | 'm7'

export interface ProjectRow {
  id: string
  student_id: string
  project_type: string
  title: string
  problem: string | null
  goal: string | null
  algorithm: string | null
  flowchart: string | null
  code_notes: string | null
  test_notes: string | null
  debug_notes: string | null
  improve_notes: string | null
  reflection: string | null
}
export interface FeedbackRow {
  id: number
  project_id: string
  reviewer_student_id: string
  clarity_score: number
  fun_score: number
  correctness_score: number
  creativity_score: number
  problem_solving_score: number
  env_benefit_score: number
  comment: string | null
}

export interface SharedGame {
  from: GameSource
  game: MyGame
  how: string
  message: string
  /** Mission 7 only: the student's Python */
  code?: string
}

type Packed = Record<string, unknown>
const tune = (c: { speed: number; lives: number; seconds: number }) => ({ speed: c.speed, lives: c.lives, seconds: c.seconds })

/** The columns to save for a game. Same game → same values, so "has it changed?" is a plain comparison. */
export function packM5(g: MyGame): Packed {
  return {
    project_type: GAME_TYPE,
    title: g.name,
    problem: themeOf(g.cfg.theme).desc,
    goal: themeOf(g.cfg.theme).eco,
    code_notes: JSON.stringify({ from: 'm5', hero: g.hero, scene: g.scene, best: g.best, theme: g.cfg.theme, ...tune(g.cfg) }),
  }
}
export function packM7(a: CreatorAnswers): Packed {
  const c = configOf(a)
  return {
    project_type: GAME_TYPE,
    title: a.gameName,
    problem: a.problem,
    goal: a.goal,
    code_notes: JSON.stringify({ from: 'm7', hero: a.hero, scene: a.scene, best: a.best, topic: a.topic, good: c.items!.good.map((i) => i.code), bad: c.items!.bad.map((i) => i.code), code: a.code, ...tune(c) }),
  }
}
export const isChanged = (row: ProjectRow, packed: Packed) => Object.entries(packed).some(([k, v]) => row[k as keyof ProjectRow] !== v)

const int = (v: unknown, lo: number, hi: number, otherwise: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : otherwise)
const codes = (v: unknown) => (Array.isArray(v) ? v.filter((c): c is string => ITEMS.some((i) => i.code === c)).slice(0, 3) : [])

/** A row written by another student: every field is checked before it reaches the game. null = not a playable game. */
export function readGame(row: Pick<ProjectRow, 'project_type' | 'title' | 'goal' | 'code_notes'>): SharedGame | null {
  if (row.project_type !== GAME_TYPE) return null
  let d: Packed
  try {
    d = JSON.parse(row.code_notes ?? '') as Packed
  } catch {
    return null
  }
  if (!d || typeof d !== 'object') return null
  const look = {
    name: (row.title || 'เกมไม่มีชื่อ').slice(0, 40),
    hero: HEROES.includes(d.hero as string) ? (d.hero as string) : HEROES[0],
    scene: (SCENES.some((s) => s.id === d.scene) ? d.scene : 'day') as SceneId,
    best: int(d.best, 0, 99999, 0),
  }
  const t = { speed: int(d.speed, 1, 5, 3), lives: int(d.lives, 1, 5, 3), seconds: int(d.seconds, 15, 120, 45) }
  if (d.from === 'm5') {
    const theme = THEMES.find((x) => x.id === d.theme)
    if (!theme) return null
    return { from: 'm5', game: { ...look, cfg: { theme: theme.id, rules: RIGHT_RULES, ...t } }, how: theme.how, message: theme.eco }
  }
  if (d.from !== 'm7' || typeof d.code !== 'string' || !d.code.trim() || !TOPICS.some((x) => x.id === d.topic)) return null
  const a: CreatorAnswers = { ...EMPTY_ANSWERS, topic: d.topic as string, good: codes(d.good), bad: codes(d.bad), code: d.code.slice(0, 4000), tune: t }
  return { from: 'm7', game: { ...look, cfg: configOf(a) }, how: howToPlay(a), message: (row.goal ?? '').slice(0, 300), code: a.code }
}

const columnOf = (id: string) => id.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()) as keyof FeedbackRow
export const CRITERIA = FEEDBACK_CRITERIA.map((c) => ({ ...c, column: columnOf(c.id) }))

/** Average stars over all six questions; null = nobody has rated it yet. */
export function stars(list: FeedbackRow[]): number | null {
  if (!list.length) return null
  return list.reduce((s, f) => s + CRITERIA.reduce((x, c) => x + Number(f[c.column]), 0) / CRITERIA.length, 0) / list.length
}
export function groupByProject(list: FeedbackRow[]): Map<string, FeedbackRow[]> {
  const m = new Map<string, FeedbackRow[]>()
  for (const f of list) {
    const l = m.get(f.project_id)
    if (l) l.push(f)
    else m.set(f.project_id, [f])
  }
  return m
}

/** Games I have not rated yet first, and among them the ones still waiting for stars, so every game gets some. */
export function shelfOrder<T extends { row: ProjectRow }>(list: T[], feedback: Map<string, FeedbackRow[]>, me: string): T[] {
  const rated = (x: T) => Number((feedback.get(x.row.id) ?? []).some((f) => f.reviewer_student_id === me))
  const count = (x: T) => (feedback.get(x.row.id) ?? []).length
  return [...list].sort((a, b) => rated(a) - rated(b) || count(a) - count(b))
}
