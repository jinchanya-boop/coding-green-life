export interface CreatorStepDef {
  id: string
  title: string
  en: string
  icon: string
  prompt: string
}

export const CREATOR_STEPS: CreatorStepDef[] = [
  { id: 'problem', title: 'เลือกปัญหา', en: 'Identify Problem', icon: '🔍', prompt: 'อยากสร้างเกมที่ช่วยแก้ปัญหาอะไรในโรงเรียนหรือชุมชน?' },
  { id: 'data', title: 'หาหลักฐาน', en: 'Gather Data', icon: '📊', prompt: 'รู้ได้อย่างไรว่าเป็นปัญหาจริง? เขียนสิ่งที่เห็นหรือนับได้ มีตัวเลขยิ่งดี' },
  { id: 'goal', title: 'ตั้งเป้าหมาย', en: 'Define Goal', icon: '🎯', prompt: 'คนที่เล่นเกมนี้แล้วจะเปลี่ยนไปอย่างไร? เขียนให้วัดผลได้' },
  { id: 'decompose', title: 'แบ่งงานย่อย', en: 'Decompose', icon: '🧩', prompt: 'จะสร้างเกม 1 เกม ต้องทำอะไรบ้าง? เลือกงานที่จำเป็นให้ครบ 4 อย่าง' },
  { id: 'algorithm', title: 'คิดกฎของเกม', en: 'Design Algorithm', icon: '🧠', prompt: 'เลือกกฎ 3 ข้อ อีกเดี๋ยวเธอจะได้เขียนกฎเหล่านี้เป็นโค้ดเอง' },
  { id: 'flowchart', title: 'เรียงผังงาน', en: 'Create Flowchart', icon: '🔗', prompt: 'เกมทำงานทีละขั้นอย่างไร? แตะขั้นตอนให้เรียงจากเริ่มจนจบ' },
  { id: 'gamedesign', title: 'ออกแบบหน้าตา', en: 'Design Game', icon: '🎨', prompt: 'ตั้งชื่อ เลือกตัวละคร ฉาก และของในเกม' },
  { id: 'code', title: 'เขียนโค้ด Python', en: 'Write Code', icon: '🐍', prompt: 'เกมจะทำตามโค้ดนี้จริง ๆ! กฎ 1 มีให้ดูเป็นตัวอย่าง เขียนกฎ 2 และกฎ 3 ต่อได้เลย' },
  { id: 'test', title: 'ให้คนอื่นทดสอบ', en: 'Test', icon: '🧪', prompt: 'ผู้ทดสอบ 3 คนจะเล่นเกมที่เธอเขียน ดูว่าแต่ละคนรู้สึกอย่างไร' },
  { id: 'debug', title: 'บันทึกการแก้ปัญหา', en: 'Debug', icon: '🐞', prompt: 'ตอนเขียนโค้ดหรือทดสอบ เจอปัญหาอะไร แล้วแก้อย่างไร?' },
  { id: 'improve', title: 'ทำให้ดีขึ้นอีก', en: 'Improve', icon: '✨', prompt: 'เพิ่มหรือแก้โค้ดอย่างน้อย 1 อย่างให้เกมดีกว่าเดิม แล้วเล่าว่าทำอะไร' },
  { id: 'present', title: 'เปิดตัวเกม', en: 'Present', icon: '🏆', prompt: 'เกมของเธอพร้อมแล้ว! ชวนเพื่อนหรือคุณครูมาลองเล่นที่เครื่องนี้ได้เลย' },
]
