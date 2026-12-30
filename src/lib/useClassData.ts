import { useEffect, useState } from 'react'
import { useStudent } from '../context/StudentContext'
import type { RosterRow } from './classBoard'
import type { FeedProject } from './friendFeed'
import { fetchClassRoster, fetchNews, fetchRecentGames } from './supabase'

const TTL = 120_000
interface Entry<T> {
  who: string
  at: number
  data: T
}
const caches: Record<string, Entry<unknown> | undefined> = {}

/**
 * Data the map page shows about the class. The map page is opened after every
 * game, so each list is asked for at most every 2 minutes; passing a mission
 * asks again at once. null = not loaded (or offline).
 */
function useCached<T>(name: string, load: (term: string | undefined) => Promise<T>): T | null {
  const { profile } = useStudent()
  const id = profile?.id ?? ''
  const term = profile?.term
  const passed = Object.values(profile?.missions ?? {}).filter((m) => m.status === 'completed').length
  const who = `${id}:${term}:${passed}`
  const hit = caches[name]?.who === who ? (caches[name] as Entry<T>) : undefined
  const [data, setData] = useState<T | null>(hit?.data ?? null)
  useEffect(() => {
    const c = caches[name] as Entry<T> | undefined
    if (!id) return
    if (c?.who === who) setData(c.data)
    if (c?.who === who && Date.now() - c.at < TTL) return
    let gone = false
    load(term)
      .then((d) => {
        caches[name] = { who, at: Date.now(), data: d }
        if (!gone) setData(d)
      })
      .catch(() => {})
    return () => {
      gone = true
    }
    // `load` is a module-level function
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, id, who, term])
  return data
}

const roster = (term: string | undefined) => fetchClassRoster(term) as Promise<RosterRow[]>
const projects = (): Promise<FeedProject[]> => fetchRecentGames()

export const useRoster = () => useCached('roster', roster)
export const useProjects = () => useCached('projects', projects)

const news = () => fetchNews()
/** null = not loaded, or the news table is missing */
export const useNews = () => useCached('news', news)
