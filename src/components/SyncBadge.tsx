import { useEffect, useState } from 'react'
import { getSyncStatus, onSyncStatus, supabaseEnabled, type SyncStatus } from '../lib/supabase'

const LABEL: Record<SyncStatus, { text: string; color: string; title: string }> = {
  idle: { text: '☁️ ออนไลน์', color: 'var(--color-ink-dim)', title: 'ความคืบหน้าบันทึกบนเซิร์ฟเวอร์ เล่นต่อได้ทุกเครื่อง' },
  saving: { text: '⏳ กำลังบันทึก', color: 'var(--color-gold)', title: 'กำลังบันทึกขึ้นเซิร์ฟเวอร์' },
  saved: { text: '☁️ บันทึกแล้ว', color: 'var(--color-mint)', title: 'บันทึกบนเซิร์ฟเวอร์แล้ว เล่นต่อได้ทุกเครื่อง' },
  offline: { text: '⚠️ ออฟไลน์', color: 'var(--color-coral)', title: 'ยังบันทึกขึ้นเซิร์ฟเวอร์ไม่ได้ — ข้อมูลเก็บไว้ในเครื่องนี้ก่อน จะส่งขึ้นอัตโนมัติเมื่อเน็ตกลับมา (อย่าเพิ่งออกจากระบบ)' },
}

export function SyncBadge() {
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus)
  useEffect(() => onSyncStatus(setStatus), [])
  if (!supabaseEnabled) return null
  const l = LABEL[status]
  return (
    <span className="text-[10px] whitespace-nowrap" style={{ color: l.color }} title={l.title}>
      {l.text}
    </span>
  )
}
