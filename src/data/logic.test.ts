import { describe, expect, it } from 'vitest'
import { bestStreak, checkInStreak, todayKey } from './greenHabits'
import { getHeroLevel, xpToNextLevel } from './missions'
import { shuffleOptions } from '../lib/shuffle'

// 2026-12-14 is a Monday
const d = (s: string) => {
  const [y, m, day] = s.split('-').map(Number)
  return new Date(y, m - 1, day, 9, 0)
}

describe('check-in streak (school days only)', () => {
  it('counts consecutive weekdays', () => {
    expect(checkInStreak(['2026-12-14', '2026-12-15', '2026-12-16'], d('2026-12-16'))).toBe(3)
  })
  it('a weekend does not break the streak', () => {
    expect(checkInStreak(['2026-12-11', '2026-12-14'], d('2026-12-14'))).toBe(2) // Fri → Mon
  })
  it('not checked in yet today still shows yesterday’s streak', () => {
    expect(checkInStreak(['2026-12-14', '2026-12-15'], d('2026-12-16'))).toBe(2)
  })
  it('a missed school day restarts the count', () => {
    expect(checkInStreak(['2026-12-14', '2026-12-16'], d('2026-12-17'))).toBe(1) // Tue missed
    expect(checkInStreak(['2026-12-14'], d('2026-12-16'))).toBe(0) // nothing since Monday
  })
  it('on Saturday the Friday streak still shows', () => {
    expect(checkInStreak(['2026-12-17', '2026-12-18'], d('2026-12-19'))).toBe(2)
  })
  it('best streak ignores duplicates and weekends', () => {
    expect(bestStreak(['2026-12-10', '2026-12-11', '2026-12-11', '2026-12-14', '2026-12-16'])).toBe(3)
  })
  it('todayKey uses local date', () => {
    expect(todayKey(new Date(2026, 0, 5, 6, 30))).toBe('2026-01-05')
  })
})

describe('Green Hero levels', () => {
  it('thresholds', () => {
    expect(getHeroLevel(0)).toBe('GREEN ROOKIE')
    expect(getHeroLevel(99)).toBe('GREEN ROOKIE')
    expect(getHeroLevel(100)).toBe('GREEN EXPLORER')
    expect(getHeroLevel(1000)).toBe('GREEN HERO')
  })
  it('progress to next level', () => {
    expect(xpToNextLevel(175)).toEqual({ next: 'GREEN CODER', remaining: 75, pct: 50 })
    expect(xpToNextLevel(5000)).toEqual({ next: null, remaining: 0, pct: 100 })
  })
})

describe('shuffleOptions', () => {
  it('always keeps the correct answer pointing at the same text', () => {
    const opts = ['ก', 'ข', 'ค', 'ง']
    for (let i = 0; i < 200; i++) {
      const correct = i % 4
      const r = shuffleOptions(opts, correct)
      expect(r.options[r.correctIndex]).toBe(opts[correct])
      expect([...r.options].sort()).toEqual([...opts].sort())
    }
  })
})
