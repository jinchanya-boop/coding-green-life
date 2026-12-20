import { MISSIONS } from '../data/missions'
import type { Player } from './classBoard'

/*
 * "ต้นไม้ของห้อง": every mission passed by anyone in the class waters one
 * shared tree. The goal of each stage is a share of everything the class
 * could pass, so small and large classes have the same chance.
 */
export const STAGES = [
  { share: 0, name: 'เมล็ดพันธุ์' },
  { share: 0.04, name: 'ต้นอ่อน' },
  { share: 0.12, name: 'ต้นกล้า' },
  { share: 0.25, name: 'ต้นไม้ใหญ่' },
  { share: 0.45, name: 'สวนดอกไม้' },
  { share: 0.7, name: 'ป่ามีชีวิต' },
  { share: 1, name: 'ป่ามหัศจรรย์' },
]

export interface ClassTree {
  className: string
  /** missions passed by the whole class */
  water: number
  /** missions needed for each stage */
  goals: number[]
  stage: number
  /** missions still needed for the next stage; 0 = the forest is finished */
  left: number
  /** how many different classmates have helped */
  helpers: number
}

export function classTree(players: Player[], className: string): ClassTree {
  const mates = players.filter((p) => p.className === className)
  const water = mates.reduce((s, p) => s + p.passed, 0)
  const all = mates.length * MISSIONS.length
  const goals = STAGES.map((s) => Math.ceil(all * s.share))
  // always at least one mission more than the stage before
  for (let i = 1; i < goals.length; i++) goals[i] = Math.max(goals[i], goals[i - 1] + 1)
  goals[goals.length - 1] = Math.max(all, 1)
  let stage = 0
  while (stage + 1 < goals.length && water >= goals[stage + 1]) stage++
  return { className, water, goals, stage, left: stage + 1 < goals.length ? goals[stage + 1] - water : 0, helpers: mates.filter((p) => p.passed > 0).length }
}

/** Ticket reward of one stage, paid once per student (see claimTickets). */
export const stageKey = (term: string | undefined, className: string, stage: number) => `tree:${term ?? ''}:${className}:${stage}`

/** One ticket for every 3 friends' works reviewed, at most 3 times. */
export const REVIEWS_PER_TICKET = 3
export const REVIEW_TICKETS_MAX = 3
export const reviewKeys = (given: number) => Array.from({ length: Math.min(REVIEW_TICKETS_MAX, Math.floor(given / REVIEWS_PER_TICKET)) }, (_, i) => `review:${(i + 1) * REVIEWS_PER_TICKET}`)
