import type { NewsRow } from './supabase'

/** What a student sees: for their class or everyone, not past its last day, newest first. */
export function newsFor(rows: NewsRow[], className: string, today: string, hidden: number[] = []): NewsRow[] {
  return rows.filter((n) => (!n.class_name || n.class_name === className) && (!n.until || n.until >= today) && !hidden.includes(n.id)).slice(0, 2)
}

/** Pictures the teacher can choose for a message. */
export const NEWS_PICS = ['megaphone', 'trophy', 'star_face', 'crown', 'party_popper', 'seedling', 'alarm_clock', 'recycling_symbol']

const HIDE_KEY = 'cgl_news_hidden'
export function hiddenNews(): number[] {
  try {
    return JSON.parse(localStorage.getItem(HIDE_KEY) || '[]')
  } catch {
    return []
  }
}
export function hideNews(id: number) {
  localStorage.setItem(HIDE_KEY, JSON.stringify([...hiddenNews(), id].slice(-50)))
}
