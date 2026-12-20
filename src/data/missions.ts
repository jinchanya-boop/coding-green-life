import type { GreenHeroLevel, MissionDef, StudentProfile } from '../types'

export const MISSIONS: MissionDef[] = [
  {
    id: 'm1',
    order: 1,
    code: 'M01',
    title: 'Green Detective',
    role: 'นักสืบสิ่งแวดล้อม',
    gpas: 'Gathering',
    threeR: 'Re-think',
    learningGoal: 'สำรวจและวิเคราะห์ปัญหาขยะในโรงเรียนด้วยข้อมูลจริง',
    storyIntro:
      'ที่โรงเรียนมีขยะล้นถังทุกวัน แต่ไม่มีใครรู้ว่าขยะแบบไหนเยอะที่สุด และทำไม ภารกิจของเธอคือสวมบทบาทนักสืบสิ่งแวดล้อม เก็บหลักฐาน วิเคราะห์ข้อมูล แล้วสรุปสาเหตุที่แท้จริง',
    maxScore: 100,
    icon: '🔍',
    keyConcepts: ['ข้อมูล (Data) คือหลักฐาน — เก็บก่อน แล้วค่อยสรุป', 'ดูกราฟ: แท่งไหนสูงสุด = ปัญหาที่ควรแก้ก่อน', 'แยกขยะ 4 ประเภท: ทั่วไป · รีไซเคิล · อินทรีย์ · อันตราย'],
    ecoLink: 'ก่อนแก้ปัญหาขยะ ต้องรู้ก่อนว่าขยะแบบไหนเยอะที่สุด — นี่คือการ Re-think',
    practiceLabs: ['lab1'],
  },
  {
    id: 'm2',
    order: 2,
    code: 'M02',
    title: 'Think Before Code',
    role: 'นักวางแผนเชิงระบบ',
    gpas: 'Processing',
    threeR: 'Re-form',
    learningGoal: 'ฝึก Decomposition, Pattern Recognition และ Algorithmic Thinking ก่อนลงมือเขียนโค้ด',
    storyIntro:
      'ก่อนจะแก้ปัญหาขยะด้วยโปรแกรม เธอต้องคิดเป็นขั้นตอนก่อน ห้ามรีบเขียนโค้ดทันที ลองจัดลำดับความคิดของเธอให้เป็นระบบก่อนว่าไปถึงคำตอบได้อย่างไร',
    maxScore: 100,
    icon: '🧩',
    keyConcepts: ['Decomposition = แตกปัญหาใหญ่เป็นส่วนย่อย', 'Pattern = หาสิ่งที่ซ้ำ ๆ · Abstraction = ตัดรายละเอียดที่ไม่จำเป็น', 'Algorithm = เรียงขั้นตอนให้ถูกลำดับ'],
    ecoLink: 'การแยกขยะทั้งโรงเรียนดูยาก แต่ถ้าแตกเป็นขั้นตอนเล็ก ๆ ทุกคนทำได้',
    practiceLabs: ['lab1', 'lab5'],
    unlockRequires: 'm1',
  },
  {
    id: 'm3',
    order: 3,
    code: 'M03',
    title: 'Algorithm Builder',
    role: 'นักออกแบบอัลกอริทึม',
    gpas: 'Processing',
    threeR: 'Re-form',
    learningGoal: 'สร้าง Flowchart และ Algorithm ด้วยบล็อกคำสั่ง',
    storyIntro:
      'ทีมงานเมืองต้องการโปรแกรมช่วยตัดสินใจในสถานการณ์จริง เธอต้องประกอบบล็อกคำสั่ง START, INPUT, PROCESS, IF, ELSE, OUTPUT, END ให้เป็น Algorithm ที่ทำงานได้ถูกต้อง',
    maxScore: 100,
    icon: '🔀',
    keyConcepts: ['วงรี = START/END · สี่เหลี่ยมด้านขนาน = INPUT/OUTPUT', 'สี่เหลี่ยมผืนผ้า = PROCESS (ประมวลผล)', 'ข้าวหลามตัด = IF (ถ้า...ให้ไปทาง ใช่/ไม่ใช่)'],
    ecoLink: 'ถังขยะอัจฉริยะก็คิดแบบ IF-ELSE: ถ้าเป็นขวดพลาสติก → ถังรีไซเคิล',
    practiceLabs: ['lab2', 'lab5'],
    unlockRequires: 'm2',
  },
  {
    id: 'm4',
    order: 4,
    code: 'M04',
    title: 'Debug Detective',
    role: 'นักสืบบั๊ก',
    gpas: 'Applying 1',
    threeR: 'Re-form',
    learningGoal: 'วิเคราะห์และแก้ไขข้อผิดพลาดในโปรแกรมอย่างเป็นระบบ',
    storyIntro:
      'โปรแกรมของทีมงานเมืองเริ่มมีปัญหา ผลลัพธ์ไม่ตรงกับที่ควรจะเป็น เธอต้อง READ → ANALYZE → FIND BUG → FIX → RUN → REFLECT เพื่อกู้ระบบให้กลับมาทำงานถูกต้อง',
    maxScore: 100,
    icon: '🐞',
    keyConcepts: ['บั๊ก (Bug) = จุดที่โปรแกรมทำงานไม่ตรงที่ตั้งใจ', 'ขั้นตอน: READ → ANALYZE → FIND BUG → FIX → RUN', 'ผิดพลาดไม่ใช่ความล้มเหลว — คือข้อมูลให้แก้ไข'],
    ecoLink: 'นักสืบบั๊กไม่ยอมแพ้ — เหมือนการแก้ปัญหาขยะที่ต้องลองแล้วปรับซ้ำ ๆ',
    practiceLabs: ['lab6'],
    unlockRequires: 'm3',
  },
  {
    id: 'm5',
    order: 5,
    code: 'M05',
    title: 'Green Game Lab',
    role: 'นักออกแบบเกม',
    gpas: 'Applying 1',
    threeR: 'Responsibility',
    learningGoal: 'ใช้เงื่อนไขและตัวแปรสร้างกฎของเกม แล้วทดสอบและปรับปรุงจนเหมาะกับผู้เล่น',
    storyIntro:
      'ห้องแล็บของเมืองมีเกมที่ยังสร้างไม่เสร็จ มาใส่กฎ ปรับความยาก ให้ผู้ทดสอบลองเล่น แล้วเปิดตัวเกมรักษ์โลกของตัวเอง',
    maxScore: 100,
    icon: '🎮',
    keyConcepts: [
      'กฎของเกมคือเงื่อนไข: ถ้า… ให้…',
      'ตัวแปร score, life, combo, speed เก็บค่าที่เปลี่ยนระหว่างเล่น',
      'นักพัฒนาทดสอบกับผู้เล่นหลายแบบ แล้วปรับจนพอดี',
    ],
    ecoLink: 'เกมที่ดีชวนคนมารักษาน้ำ ประหยัดไฟ และมีวินัยได้',
    practiceLabs: ['lab2'],
    unlockRequires: 'm4',
  },
  {
    id: 'm6',
    order: 6,
    code: 'M06',
    title: 'Code Builder',
    role: 'นักพัฒนา',
    gpas: 'Applying 1',
    threeR: 'Responsibility',
    learningGoal: 'เขียนโปรแกรมภาษา Python ด้วยตัวแปร, for และ if',
    storyIntro:
      'ถึงเวลาลงมือเขียนโปรแกรมจริงแล้ว! ต่อบล็อกหรือพิมพ์โค้ดภาษา Python ด้วยตัวเอง แล้วกด RUN เพื่อดูผลลัพธ์จากข้อมูลขยะของเมือง',
    maxScore: 100,
    icon: '💻',
    keyConcepts: ['count = 0 สร้างตัวแปรเก็บค่า · print( ) แสดงผล', 'for … in …: วนทำซ้ำกับข้อมูลทุกชิ้น · if …: ตัดสินใจ', 'การย่อหน้า บอกว่าคำสั่งไหนอยู่ใน for หรือ if'],
    ecoLink: 'โปรแกรมนับขยะช่วยให้โรงเรียนรู้ว่ามาตรการลดขยะได้ผลจริงหรือไม่',
    practiceLabs: ['lab3', 'lab4'],
    unlockRequires: 'm5',
  },
  {
    id: 'm7',
    order: 7,
    code: 'M07',
    title: 'Green Game Creator',
    role: 'นักสร้างสรรค์นวัตกรรม',
    gpas: 'Applying 2 / Self-Regulating',
    threeR: 'Responsibility',
    learningGoal: 'สร้างเกมสิ่งแวดล้อมของตนเองตั้งแต่นิยามปัญหาจนถึงนำเสนอผลงาน',
    storyIntro:
      'ภารกิจสุดท้าย! นำทุกทักษะที่เรียนมาสร้างเกมสิ่งแวดล้อมของตัวเอง เขียนกฎด้วยภาษา Python แล้วเปิดให้เพื่อนเล่นได้จริง',
    maxScore: 100,
    icon: '🎮',
    keyConcepts: ['ทำทีละตอน 4 ตอน — ระบบบันทึกให้อัตโนมัติ ทำต่อคาบหน้าได้', 'โค้ด Python ของเธอคือกฎของเกม แก้ตัวเลข 1 ตัว เกมก็เปลี่ยน', 'เกมที่ดีต้องช่วยให้ผู้เล่นรักษ์โลกในชีวิตจริง'],
    ecoLink: 'เกมของเธอคือสื่อรณรงค์ — ชวนเพื่อนเปลี่ยนพฤติกรรมเพื่อสิ่งแวดล้อม',
    practiceLabs: ['lab7'],
    unlockRequires: 'm6',
  },
]

export const LEVEL_THRESHOLDS: { level: GreenHeroLevel; minXp: number }[] = [
  { level: 'GREEN ROOKIE', minXp: 0 },
  { level: 'GREEN EXPLORER', minXp: 100 },
  { level: 'GREEN CODER', minXp: 250 },
  { level: 'GREEN DEBUGGER', minXp: 450 },
  { level: 'GREEN CREATOR', minXp: 700 },
  { level: 'GREEN HERO', minXp: 1000 },
]

export function getHeroLevel(xp: number): GreenHeroLevel {
  let current: GreenHeroLevel = 'GREEN ROOKIE'
  for (const t of LEVEL_THRESHOLDS) {
    if (xp >= t.minXp) current = t.level
  }
  return current
}

export function xpToNextLevel(xp: number): { next: GreenHeroLevel | null; remaining: number; pct: number } {
  const idx = LEVEL_THRESHOLDS.findIndex((t) => xp < t.minXp)
  if (idx === -1) return { next: null, remaining: 0, pct: 100 }
  const prev = LEVEL_THRESHOLDS[idx - 1] ?? LEVEL_THRESHOLDS[0]
  const next = LEVEL_THRESHOLDS[idx]
  const span = next.minXp - prev.minXp
  const progressed = xp - prev.minXp
  return { next: next.level, remaining: next.minXp - xp, pct: Math.round((progressed / span) * 100) }
}

// GPAS 5 Steps × 3R — the learning route the platform is built on.
export const GPAS_STEPS: {
  key: string
  name: string
  th: string
  threeR: string
  missions: string[]
  color: string
}[] = [
  { key: 'G', name: 'Gathering', th: 'รวบรวมข้อมูลปัญหา', threeR: 'Re-think', missions: ['m1'], color: '#7DD3FC' },
  { key: 'P', name: 'Processing', th: 'คิดวิเคราะห์ ออกแบบอัลกอริทึม', threeR: 'Re-form', missions: ['m2', 'm3'], color: '#5EEAD4' },
  { key: 'A1', name: 'Applying 1', th: 'ลงมือเขียนโปรแกรม แก้บั๊ก', threeR: 'Re-form → Responsibility', missions: ['m4', 'm5', 'm6'], color: '#8FD694' },
  { key: 'A2', name: 'Applying 2', th: 'สร้างสรรค์ผลงาน นำเสนอ', threeR: 'Responsibility', missions: ['m7'], color: '#F4B942' },
  { key: 'S', name: 'Self-Regulating', th: 'สะท้อนคิด มีวินัย รักษ์โลก', threeR: 'Responsibility', missions: [], color: '#F2765C' },
]

export function gpasOfMission(missionId: string) {
  return GPAS_STEPS.find((s) => s.missions.includes(missionId))
}

/**
 * Why a mission can't be opened yet (null = it can).
 * M1 needs the Pre-test first, so every student has a "before" score for the
 * Pre/Post comparison. Students who already started M1 before this rule keep access.
 */
export function missionLockReason(p: StudentProfile, missionId: string): 'pretest' | 'previous' | null {
  const def = MISSIONS.find((m) => m.id === missionId)
  if (!def) return 'previous'
  const st = p.missions[missionId]?.status
  if (st === 'completed' || st === 'in_progress') return null
  if (!def.unlockRequires) return p.preTest ? null : 'pretest'
  return p.missions[def.unlockRequires]?.status === 'completed' ? null : 'previous'
}
