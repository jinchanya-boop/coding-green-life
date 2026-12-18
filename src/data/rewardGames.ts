import type { StudentProfile } from '../types'

/**
 * Reward games ("เกมรางวัล"): each one unlocks when its mission is PASSED.
 * Plays cost tickets, and tickets come from discipline (check-in, real-life
 * eco actions, passing missions/labs) — see TICKET_REWARDS in StudentContext.
 */
export interface RewardGame {
  id: 'runner' | 'ocean' | 'forest' | 'drone'
  missionId: string
  icon: string
  title: string
  tag: string
  desc: string
  /** One-line eco takeaway shown on the result screen */
  eco: string
  color: string
}

export const REWARD_GAMES: RewardGame[] = [
  {
    id: 'runner',
    missionId: 'm1',
    icon: '🏃‍♀️',
    title: 'Green Runner',
    tag: 'วิ่งเก็บขยะ · คัดแยกให้ถูก',
    desc: 'พาน้องกรีนวิ่งผ่าน Green City เก็บเฉพาะขยะตามภารกิจที่กำหนด กระโดดหลบยุงและถังน้ำมัน ล้มแล้วตอบคำถามโค้ชโค้ดเพื่อชุบชีวิต!',
    eco: 'แยกขยะถูกตั้งแต่ต้นทาง ขยะรีไซเคิลจึงนำกลับมาใช้ใหม่ได้จริง',
    color: '#22C55E',
  },
  {
    id: 'ocean',
    missionId: 'm2',
    icon: '🌊',
    title: 'ภารกิจกู้ทะเล',
    tag: 'จับจังหวะ · 60 วินาที',
    desc: 'ตะขอแกว่งไปมาใต้เรือ แตะเพื่อปล่อยตะขอเก็บขยะ ขยะหนักแต้มสูงแต่ดึงช้า ระวังอย่าเกี่ยวโดนเต่าและปลา!',
    eco: 'ขยะพลาสติกในทะเลเป็นอันตรายต่อสัตว์ทะเล การลดใช้พลาสติกเริ่มได้ที่ตัวเรา',
    color: '#38BDF8',
  },
  {
    id: 'forest',
    missionId: 'm3',
    icon: '🌳',
    title: 'ปลูกป่าสร้างโลก',
    tag: 'ผ่อนคลาย · ไม่จับเวลา',
    desc: 'ปัดนิ้วรวมต้นไม้ที่เหมือนกันให้โตขึ้นทีละขั้น จากเมล็ดจนเป็นโลกสีเขียว ระวังขยะที่หล่นมาขวาง — รวม 2 ถังเพื่อรีไซเคิล',
    eco: 'ต้นไม้ 1 ต้นดูดซับคาร์บอนไดออกไซด์ได้ราว 20 กิโลกรัมต่อปี',
    color: '#8FD694',
  },
  {
    id: 'drone',
    missionId: 'm4',
    icon: '🛸',
    title: 'โดรนเมล็ดพันธุ์',
    tag: 'แตะบิน · ท้าทายฝีมือ',
    desc: 'แตะเพื่อบินลอดช่องควันโรงงาน เก็บแสงอาทิตย์ครบ 5 ดวงได้ปลูกต้นไม้ 1 ต้น ยิ่งปลูกมาก เมืองยิ่งเขียว!',
    eco: 'พลังงานแสงอาทิตย์เป็นพลังงานสะอาดที่ช่วยลดมลพิษทางอากาศ',
    color: '#F4B942',
  },
]

export function isRewardUnlocked(p: StudentProfile, g: RewardGame): boolean {
  return p.missions[g.missionId]?.status === 'completed'
}

export function rewardForMission(missionId: string): RewardGame | undefined {
  return REWARD_GAMES.find((g) => g.missionId === missionId)
}
