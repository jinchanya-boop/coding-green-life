import { describe, expect, it } from 'vitest'
import { SHOP, lookValue, onSale, parseLook, readShop } from '../data/shop'
import { seasonOn, seasonsOf } from './season'
import { QUESTS, bump, questsOf, readWeek, weekId } from './weekly'
import { fluent } from './fluent'

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10)

describe('seasons', () => {
  it('finds the special days', () => {
    expect(seasonOn(day(2026, 12, 30))?.id).toBe('newyear')
    expect(seasonOn(day(2027, 1, 3))?.id).toBe('newyear')
    expect(seasonOn(day(2027, 1, 7))?.id).toBe('children') // the days before it
    expect(seasonOn(day(2027, 1, 12))).toBeNull()
    expect(seasonOn(day(2027, 1, 9))?.id).toBe('children') // second Saturday of January 2027
    expect(seasonOn(day(2026, 1, 10))?.id).toBe('children')
    expect(seasonOn(day(2027, 1, 16))?.id).toBe('teachers')
    expect(seasonOn(day(2027, 4, 13))?.id).toBe('songkran')
    expect(seasonOn(day(2027, 4, 22))?.id).toBe('earth')
    expect(seasonOn(day(2027, 6, 5))?.id).toBe('environment')
    expect(seasonOn(day(2027, 8, 1))?.id).toBe('rainy')
    expect(seasonOn(day(2027, 11, 20))).toBeNull()
  })
  it('every season has a picture and a seasonal shop item', () => {
    for (const s of seasonsOf(2027)) {
      expect(fluent(s.pic), s.id).toBeTruthy()
      expect(SHOP.some((i) => i.season === s.id), s.id).toBe(true)
    }
  })
})

describe('shop', () => {
  it('every item has a picture', () => {
    for (const i of SHOP) expect(fluent(i.id), i.id).toBeTruthy()
    expect(new Set(SHOP.map((i) => i.id)).size).toBe(SHOP.length)
  })
  it('stores what is worn in the avatar value and reads it back', () => {
    const shop = { own: ['crown', 'cat_face'], hat: 'crown', pet: 'cat_face' }
    expect(lookValue('moss', shop)).toBe('moss|crown|cat_face')
    expect(parseLook('moss|crown|cat_face')).toEqual({ base: 'moss', hat: 'crown', pet: 'cat_face' })
    expect(lookValue('moss', { own: ['crown'], pet: 'crown' })).toBe('moss') // not owned / wrong slot
    expect(lookValue('ember', { own: ['crown'], hat: 'crown' })).toBe('ember|crown|')
    expect(parseLook('ember|crown|')).toEqual({ base: 'ember', hat: 'crown', pet: undefined })
    expect(parseLook('coral')).toEqual({ base: 'coral', hat: undefined, pet: undefined })
    expect(parseLook('<b>|x|crown')).toEqual({ base: 'fern', hat: undefined, pet: undefined })
    expect(parseLook(null).base).toBe('fern')
    expect(readShop({ shop: { own: ['crown', 'nope'] } }).own).toEqual(['crown'])
  })
  it('seasonal things only in season', () => {
    const popper = SHOP.find((i) => i.id === 'party_popper')!
    expect(onSale(popper, 'newyear')).toBe(true)
    expect(onSale(popper, null)).toBe(false)
    expect(onSale(SHOP[0], null)).toBe(true)
  })
})

describe('weekly quests', () => {
  it('weeks start on Monday', () => {
    expect(weekId(day(2026, 12, 28))).toBe('2026-12-28') // Monday
    expect(weekId(day(2027, 1, 3))).toBe('2026-12-28') // Sunday
    expect(weekId(day(2027, 1, 4))).toBe('2027-01-04')
  })
  it('three different kinds, the same for everyone, changing between weeks', () => {
    const seen = new Set<string>()
    let d = day(2027, 1, 4)
    for (let i = 0; i < 20; i++, d = new Date(d.getTime() + 7 * 864e5)) {
      const q = questsOf(weekId(d))
      expect(q).toHaveLength(3)
      expect(new Set(q.map((x) => x.kind)).size).toBe(3)
      expect(questsOf(weekId(d))).toEqual(q)
      q.forEach((x) => seen.add(x.id))
    }
    expect(seen.size).toBeGreaterThan(QUESTS.length / 2)
  })
  it('counting starts again in a new week', () => {
    let w = readWeek({}, day(2027, 1, 4))
    w = bump(bump(w, 'claw', day(2027, 1, 4)), 'claw', day(2027, 1, 5))
    expect(w.n.claw).toBe(2)
    expect(readWeek({ week: w }, day(2027, 1, 10)).n.claw).toBe(2)
    expect(readWeek({ week: w }, day(2027, 1, 11)).n).toEqual({})
    expect(bump(w, 'arcade', day(2027, 1, 12)).n).toEqual({ arcade: 1 })
  })
})

import { friendFeed } from './friendFeed'
describe('friend feed', () => {
  const now = Date.parse('2027-01-10T10:00:00Z')
  const ago = (h: number) => new Date(now - h * 36e5).toISOString()
  const row = (id: string, name: string, cls: string, missions: Record<string, { status: string; lastAttemptAt?: string }>, badges: { name: string; earnedAt: string }[] = []) => ({ id, name, class_name: cls, avatar: 'fern|crown|', xp: 1, missions, badges, updated_at: ago(1) })
  const rows = [
    row('me', 'เด็กชายฉัน ก', 'ม.2/1', { m1: { status: 'completed', lastAttemptAt: ago(1) } }),
    row('a', 'เด็กหญิงน้ำใส ข', 'ม.2/1', { m1: { status: 'completed', lastAttemptAt: ago(50) }, m2: { status: 'completed', lastAttemptAt: ago(3) }, m3: { status: 'unlocked', lastAttemptAt: ago(1) } }, [{ name: 'นักสืบ', earnedAt: ago(4) }]),
    row('b', 'เด็กชายภูผา ค', 'ม.2/1', { m1: { status: 'completed', lastAttemptAt: ago(24 * 9) } }),
    row('c', 'เด็กชายเมฆ ง', 'ม.2/2', { m1: { status: 'completed', lastAttemptAt: ago(2) } }),
  ]
  const projects = [
    { id: 'p1', student_id: 'b', project_type: 'class_game', title: 'ผู้พิทักษ์น้ำ', created_at: ago(5) },
    { id: 'p2', student_id: 'c', project_type: 'class_game', title: 'ห้องอื่น', created_at: ago(5) },
    { id: 'p3', student_id: 'b', project_type: 'green_campaign', title: 'งานเขียน', created_at: ago(5) },
  ]
  it('good news from classmates of the last week, newest first, one mission each', () => {
    const f = friendFeed(rows, projects, 'me', 'ม.2/1', now)
    expect(f.map((x) => [x.who, x.text])).toEqual([
      ['น้ำใส', expect.stringContaining('M02')],
      ['น้ำใส', 'ได้เหรียญ “นักสืบ”'],
      ['ภูผา', 'ส่งเกม “ผู้พิทักษ์น้ำ” ขึ้นตู้เกมของห้อง'],
    ])
    expect(f[2].to).toBe('/studio/project/p1')
    expect(f.every((x) => !x.who.includes('ข'))).toBe(true) // first names only
  })
})

import { newsFor } from './news'
describe('news from the teacher', () => {
  const n = (id: number, class_name: string | null, until: string | null) => ({ id, body: 'x', pic: 'megaphone', class_name, until, created_at: '' })
  it('only my class or everyone, until its last day, at most two', () => {
    const rows = [n(1, 'ม.2/2', null), n(2, null, '2027-01-09'), n(3, 'ม.2/1', '2027-01-10'), n(4, null, null), n(5, null, null)]
    expect(newsFor(rows, 'ม.2/1', '2027-01-10').map((x) => x.id)).toEqual([3, 4])
    expect(newsFor(rows, 'ม.2/1', '2027-01-10', [3]).map((x) => x.id)).toEqual([4, 5])
  })
})
