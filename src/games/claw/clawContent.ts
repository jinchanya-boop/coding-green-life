import type { StudentProfile } from '../../types'

/*
 * ตู้คีบรักษ์โลก — a review claw machine. It never changes mission scores.
 * A question appears only after the mission that teaches it is passed.
 */
export type Topic = 'code' | 'eco' | 'disc'
export const TOPICS: { id: Topic; name: string; pic: string; color: string; dark: string }[] = [
  { id: 'code', name: 'โค้ดดิ้ง', pic: 'gear', color: '#60a5fa', dark: '#1d4ed8' },
  { id: 'eco', name: 'สิ่งแวดล้อม', pic: 'potted_plant', color: '#4ade80', dark: '#15803d' },
  { id: 'disc', name: 'วินัย', pic: 'alarm_clock', color: '#fbbf24', dark: '#b45309' },
]
export const topicOf = (id: Topic) => TOPICS.find((t) => t.id === id)!

export interface ClawQuestion {
  id: string
  topic: Topic
  /** the mission that must be passed first */
  after: string
  q: string
  /** the first option is the right one; the screen shuffles them */
  options: [string, string, string, string]
  explain: string
  /** a bar chart shown above the options, for questions that read data */
  chart?: { unit: string; bars: { label: string; value: number }[] }
  /** a picture the question talks about */
  figure?: 'parallelogram' | 'bottle-flow'
  /** a few lines of code the question talks about */
  code?: string
}

export const QUESTIONS: ClawQuestion[] = [
  // ---------------------------------------------------------------- โค้ดดิ้ง
  { id: 'c1', topic: 'code', after: 'm1', q: 'กราฟแท่งแสดงขยะที่โรงเรียนเก็บได้ใน 1 สัปดาห์ ถ้าอยากลดขยะให้ได้ผลมากที่สุด ควรเริ่มที่ขยะประเภทใด?', chart: { unit: 'กก.', bars: [{ label: 'ขวดพลาสติก', value: 35 }, { label: 'เศษอาหาร', value: 60 }, { label: 'กระดาษ', value: 25 }, { label: 'กระป๋อง', value: 10 }] }, options: ['เศษอาหาร', 'กระป๋อง', 'ขวดพลาสติก', 'กระดาษ'], explain: 'แท่งเศษอาหารสูงที่สุด (60 กก.) คือปัญหาที่ใหญ่ที่สุด แก้ตรงนั้นก่อนจึงเห็นผลมากที่สุด' },
  { id: 'c2', topic: 'code', after: 'm1', q: 'อยากรู้ว่าโรงเรียนมีขยะแบบไหนเยอะที่สุด ควรทำอะไรก่อน?', options: ['นับและจดขยะจริง', 'ถามเพื่อนสนิท 1 คน', 'เดาจากที่เคยเห็น', 'ซื้อถังขยะเพิ่มทันที'], explain: 'ข้อมูลคือหลักฐาน ต้องเก็บข้อมูลจริงก่อน แล้วค่อยสรุป' },
  { id: 'c3', topic: 'code', after: 'm1', q: 'เก็บขวดได้ วันจันทร์ 12 วันอังคาร 15 วันพุธ 9 ขวด ข้อใดสรุปถูก?', options: ['วันอังคารมากสุด รวม 36 ขวด', 'วันจันทร์มากสุด รวม 36 ขวด', 'วันอังคารมากสุด รวม 27 ขวด', 'วันพุธมากสุด รวม 36 ขวด'], explain: 'เทียบค่าทีละวันได้ 15 มากที่สุด แล้วบวก 12 + 15 + 9 = 36 ขวด' },
  { id: 'c4', topic: 'code', after: 'm2', q: 'ทำความสะอาดโรงเรียนทีละโซน โรงอาหาร → สนาม → อาคารเรียน ใช้ทักษะใด?', options: ['Decomposition', 'Debugging', 'Abstraction', 'Output'], explain: 'Decomposition คือแตกงานใหญ่เป็นส่วนย่อย แล้วทำทีละส่วน งานจึงง่ายขึ้น' },
  { id: 'c5', topic: 'code', after: 'm2', q: 'เราหลบสัตว์ประหลาดได้ เพราะสังเกตว่ามันเดินวนทางเดิมทุกครั้ง นี่คือทักษะใด?', options: ['Pattern Recognition', 'Decomposition', 'Input', 'Reflection'], explain: 'Pattern Recognition คือการมองหาสิ่งที่ซ้ำ ๆ เมื่อเจอแล้วเราเดาสิ่งที่จะเกิดต่อไปได้' },
  { id: 'c6', topic: 'code', after: 'm3', q: 'ถังอัจฉริยะทำงานว่า “ถ้าเป็นขวด → ถังรีไซเคิล มิฉะนั้น → ถังทั่วไป” ใส่เปลือกกล้วยจะไปถังไหน?', options: ['ถังทั่วไป', 'ถังอินทรีย์', 'ถังรีไซเคิล', 'ไม่ไปถังไหนเลย'], explain: 'เปลือกกล้วยไม่ใช่ขวด จึงไปทาง “มิฉะนั้น” คอมพิวเตอร์ทำตามกฎเท่านั้น ถ้าอยากให้ไปถังอินทรีย์ต้องเพิ่มเงื่อนไข', figure: 'bottle-flow' },
  { id: 'c7', topic: 'code', after: 'm3', q: 'ในผังงาน รูปสี่เหลี่ยมด้านขนานใช้ทำอะไร?', options: ['รับหรือแสดงข้อมูล', 'ตัดสินใจ', 'เริ่มหรือจบงาน', 'คำนวณค่า'], explain: 'สี่เหลี่ยมด้านขนาน = INPUT/OUTPUT ส่วนการตัดสินใจคือข้าวหลามตัด', figure: 'parallelogram' },
  { id: 'c8', topic: 'code', after: 'm4', q: 'โปรแกรมรวมคะแนน แต่คำสั่ง total = 0 อยู่ “ในลูป” จะเกิดอะไรขึ้น?', options: ['total ถูกล้างเป็น 0 ทุกรอบ', 'total เพิ่มเป็นสองเท่า', 'ผลรวมถูกต้องเหมือนเดิม', 'ลูปหยุดตั้งแต่รอบแรก'], explain: 'ต้องตั้ง total = 0 ครั้งเดียวก่อนเข้าลูป ไม่อย่างนั้นค่าที่สะสมไว้จะหายทุกรอบ', code: 'scores = [5, 8, 7]\nfor s in scores:\n    total = 0\n    total = total + s\nprint(total)' },
  { id: 'c9', topic: 'code', after: 'm4', q: 'ต้องการเปิดพัดลมเมื่ออุณหภูมิ “ตั้งแต่ 30 องศาขึ้นไป” ต้องเขียนเงื่อนไขแบบใด?', options: ['temp >= 30', 'temp > 30', 'temp < 30', 'temp <= 30'], explain: '“ตั้งแต่ 30” ต้องนับ 30 ด้วยจึงใช้ >= ถ้าใช้ > ตอน 30 พอดีพัดลมจะไม่เปิด', code: 'if ________:\n    fan_on()' },
  { id: 'c10', topic: 'code', after: 'm5', q: 'ตอนนี้ score = 20 แล้วทำคำสั่ง score = score + 10 สองครั้ง score เป็นเท่าไร?', options: ['40', '30', '10', '20'], explain: 'ครั้งแรก 20 + 10 = 30 ครั้งที่สอง 30 + 10 = 40 เพราะเอาค่าเดิมมาบวกเพิ่มทุกครั้ง', code: 'score = 20\nscore = score + 10\nscore = score + 10\nprint(score)' },
  // ------------------------------------------------------------- สิ่งแวดล้อม
  { id: 'e1', topic: 'eco', after: 'm1', q: 'ถ่านไฟฉายที่หมดแล้ว ควรทิ้งที่ไหน?', options: ['ถังขยะอันตราย (สีแดง)', 'ถังรีไซเคิล (สีเหลือง)', 'ถังอินทรีย์ (สีเขียว)', 'ฝังไว้ใต้ต้นไม้'], explain: 'ถ่านมีโลหะหนักที่รั่วลงดินและน้ำได้ ต้องแยกไปกำจัดอย่างถูกวิธี' },
  { id: 'e2', topic: 'eco', after: 'm1', q: 'เปลือกกล้วยควรทิ้งลงถังใด?', options: ['ถังอินทรีย์ (สีเขียว)', 'ถังทั่วไป (สีน้ำเงิน)', 'ถังรีไซเคิล (สีเหลือง)', 'ถังขยะอันตราย (สีแดง)'], explain: 'เปลือกผลไม้ย่อยสลายได้ ถ้าแยกไว้จะนำไปทำปุ๋ยหมักได้' },
  { id: 'e3', topic: 'eco', after: 'm1', q: 'ก่อนทิ้งขวดน้ำลงถังรีไซเคิล ควรทำอะไร?', options: ['เทน้ำออกให้หมด', 'ใส่เศษขนมลงไป', 'เติมน้ำให้เต็ม', 'ห่อด้วยถุงพลาสติก'], explain: 'ขวดที่ไม่มีน้ำค้างจะไม่ทำให้กระดาษหรือของอื่นในถังเปียกเสีย' },
  { id: 'e4', topic: 'eco', after: 'm1', q: 'ถ้าทิ้งเศษอาหารรวมกับกระดาษสะอาด จะเกิดอะไรขึ้น?', options: ['กระดาษเปื้อน รีไซเคิลยาก', 'กระดาษกลายเป็นปุ๋ยทันที', 'เศษอาหารสะอาดขึ้น', 'ไม่มีผลอะไรเลย'], explain: 'การแยกขยะตั้งแต่ต้นทางทำให้ของที่รีไซเคิลได้ไม่ปนเปื้อน' },
  { id: 'e5', topic: 'eco', after: 'm1', q: 'ซองขนมที่เปื้อนและรีไซเคิลไม่ได้ ควรทิ้งลงถังใด?', options: ['ถังทั่วไป (สีน้ำเงิน)', 'ถังอินทรีย์ (สีเขียว)', 'ถังขยะอันตราย (สีแดง)', 'ถังรีไซเคิล (สีเหลือง)'], explain: 'ของที่ย่อยสลายยากและรีไซเคิลไม่คุ้ม แต่ไม่เป็นพิษ อยู่ในกลุ่มขยะทั่วไป' },
  { id: 'e6', topic: 'eco', after: 'm2', q: 'เศษผักจากโรงอาหารใช้ประโยชน์ต่อได้ดีที่สุดอย่างไร?', options: ['ทำปุ๋ยหมัก', 'เผากลางแจ้ง', 'ทิ้งลงแม่น้ำ', 'ใส่ถุงพลาสติกเก็บไว้'], explain: 'ปุ๋ยหมักเปลี่ยนขยะเป็นอาหารของต้นไม้ ส่วนการเผาทำให้เกิดควันพิษ' },
  { id: 'e7', topic: 'eco', after: 'm2', q: 'ทำไมธนาคารขยะต้องให้แยกพลาสติก กระดาษ และโลหะ?', options: ['แต่ละชนิดรีไซเคิลคนละวิธี', 'เพื่อให้ถุงดูสวย', 'ของหนักต้องอยู่ล่างสุด', 'เพื่อให้ขยะมากขึ้น'], explain: 'วัสดุต่างกันต้องผ่านกระบวนการต่างกัน แยกไว้ก่อนจึงมีค่าและรีไซเคิลได้จริง' },
  { id: 'e8', topic: 'eco', after: 'm2', q: 'วิธีใดช่วยลดขยะได้ตั้งแต่ก่อนเกิดขยะ?', options: ['พกกระบอกน้ำมาเติม', 'ซื้อน้ำขวดใหม่ทุกวัน', 'ขอถุงเผื่อไว้หลายใบ', 'ใช้แก้วครั้งเดียวทิ้ง'], explain: 'ใช้ซ้ำช่วยให้ไม่มีขยะเกิดขึ้นตั้งแต่แรก ดีกว่ารอไปจัดการทีหลัง' },
  { id: 'e9', topic: 'eco', after: 'm5', q: 'ปิดไฟห้องที่ไม่มีคน ช่วยสิ่งแวดล้อมอย่างไร?', options: ['ลดมลพิษจากการผลิตไฟฟ้า', 'ทำให้หลอดไฟสว่างขึ้น', 'ทำให้ฝนตกมากขึ้น', 'ไม่ช่วย แค่ห้องมืด'], explain: 'ไฟฟ้าส่วนหนึ่งผลิตจากเชื้อเพลิงที่ปล่อยก๊าซเรือนกระจก ใช้ไฟน้อยลงก็ปล่อยน้อยลง' },
  { id: 'e10', topic: 'eco', after: 'm5', q: 'น้ำมันทอดที่ใช้แล้ว ควรจัดการอย่างไร?', options: ['ใส่ขวดปิดฝา ส่งจุดรับ', 'เทลงอ่างล้างจาน', 'เทลงแม่น้ำ', 'เทลงท่อหน้าบ้าน'], explain: 'น้ำมันอุดตันท่อและทำให้น้ำเสีย หลายแห่งรับไปทำเชื้อเพลิงต่อได้' },
  // ------------------------------------------------------------------ วินัย
  { id: 'd1', topic: 'disc', after: 'm1', q: 'เห็นขยะตกอยู่ข้างถัง แต่ไม่ใช่ของเรา ควรทำอย่างไร?', options: ['เก็บทิ้งให้ถูกถัง', 'เดินผ่านไป', 'เตะไปไว้ที่อื่น', 'ถ่ายรูปแซวเพื่อน'], explain: 'โรงเรียนเป็นของทุกคน คนมีวินัยช่วยดูแลส่วนรวมแม้ไม่มีใครสั่ง' },
  { id: 'd2', topic: 'disc', after: 'm1', q: 'เธอเป็นคนสุดท้ายที่ออกจากห้องเรียน ควรทำอะไร?', options: ['ปิดไฟและพัดลม', 'เปิดไว้รอครู', 'รีบวิ่งออกไป', 'เปิดเพลงทิ้งไว้'], explain: 'คนสุดท้ายช่วยปิดไฟ ได้ทั้งวินัยและประหยัดพลังงาน' },
  { id: 'd3', topic: 'disc', after: 'm1', q: 'วันนี้เป็นเวรทำความสะอาดของเธอ แต่เพื่อนชวนไปเล่น ควรทำอย่างไร?', options: ['ทำเวรเสร็จก่อนค่อยไป', 'ไปเล่น แล้วบอกว่าลืม', 'ให้เพื่อนทำแทนทุกครั้ง', 'กวาดแค่หน้าห้องพอ'], explain: 'ความรับผิดชอบคือทำหน้าที่ของเราให้เสร็จก่อน แล้วเล่นได้อย่างสบายใจ' },
  { id: 'd4', topic: 'disc', after: 'm1', q: 'แถวซื้ออาหารยาว เพื่อนที่อยู่ข้างหน้าเรียกให้ไปแทรก ควรทำอย่างไร?', options: ['ขอบคุณ แล้วต่อท้ายแถว', 'แทรกเร็ว ๆ ไม่ให้ใครเห็น', 'ชวนเพื่อนมาแทรกด้วย', 'ฝากเพื่อนซื้อทุกวัน'], explain: 'ทุกคนรอเหมือนกัน การต่อแถวคือการเคารพสิทธิของคนอื่น' },
  { id: 'd5', topic: 'disc', after: 'm2', q: 'ครูให้งานชิ้นใหญ่ ส่งอีก 5 วัน วิธีใดดีที่สุด?', options: ['แบ่งเป็นส่วนเล็ก ทำทุกวัน', 'รอทำคืนสุดท้าย', 'รอลอกของเพื่อน', 'ทำวันแรกแล้วไม่ตรวจ'], explain: 'นี่คือ Decomposition ในชีวิตจริง งานใหญ่จะไม่น่ากลัว และมีเวลาแก้ไข' },
  { id: 'd6', topic: 'disc', after: 'm2', q: 'ลืมวันส่งงานบ่อย ๆ ควรแก้อย่างไร?', options: ['จดลงปฏิทินและดูทุกวัน', 'รอให้เพื่อนเตือน', 'บอกครูว่าไม่ได้ยิน', 'จำไว้ในใจเหมือนเดิม'], explain: 'การจดแล้วเปิดดูทุกวันช่วยให้ไม่ต้องพึ่งความจำ และฝึกให้รับผิดชอบเอง' },
  { id: 'd7', topic: 'disc', after: 'm3', q: 'ลำดับก่อนนอนแบบใดช่วยให้ตอนเช้าไม่วุ่นวาย?', options: ['การบ้าน → จัดกระเป๋า → เข้านอน', 'เล่นเกม → เล่นเกมต่อ → หลับ', 'เข้านอน → ตื่นมาทำการบ้านตอนสาย', 'จัดกระเป๋า → รื้อออก → เข้านอน'], explain: 'กิจวัตรที่ดีก็เหมือนอัลกอริทึม เรียงขั้นตอนให้ถูก ผลลัพธ์ก็ดีทุกเช้า' },
  { id: 'd8', topic: 'disc', after: 'm4', q: 'เธอทำโค้ดของกลุ่มพัง ควรทำอย่างไร?', options: ['บอกเพื่อนตรง ๆ แล้วช่วยกันแก้', 'เงียบไว้ไม่บอกใคร', 'โทษว่าคอมพิวเตอร์เสีย', 'ลบไฟล์ทิ้งทั้งหมด'], explain: 'ความซื่อสัตย์ช่วยให้ทีมเจอบั๊กเร็วขึ้น ความผิดพลาดแก้ได้เสมอ' },
  { id: 'd9', topic: 'disc', after: 'm5', q: 'เล่นเกมเพลินจนนอนดึกบ่อย ควรทำอย่างไร?', options: ['ตั้งเวลาเลิกเล่นและทำตาม', 'เล่นต่อแล้วไปหลับในห้อง', 'ปิดนาฬิกาปลุกตอนเช้า', 'เล่นเงียบ ๆ ไม่ให้ใครรู้'], explain: 'การควบคุมตัวเองคือวินัยที่สำคัญที่สุด เล่นได้ แต่ต้องหยุดได้ด้วย' },
  { id: 'd10', topic: 'disc', after: 'm5', q: 'ใช้คอมพิวเตอร์ห้องเรียนเสร็จแล้ว ควรทำอะไร?', options: ['ออกจากระบบ ปิดเครื่อง เก็บเก้าอี้', 'เปิดค้างไว้ให้เพื่อน', 'ลุกไปเลยเพราะหมดคาบ', 'ปิดแต่จอก็พอ'], explain: 'ออกจากระบบช่วยรักษาข้อมูลของเรา ปิดเครื่องช่วยประหยัดไฟ เก็บเก้าอี้ช่วยคนที่มาทีหลัง' },
]

// ------------------------------------------------------------------ ตุ๊กตา
export interface Doll {
  pic: string
  name: string
  set: Topic | 'rare' | 'secret'
}
export const DOLLS: Doll[] = [
  { pic: 'robot', name: 'บอทน้อย', set: 'code' },
  { pic: 'octopus', name: 'หมึกแปดงาน', set: 'code' },
  { pic: 'owl', name: 'ฮูกนักคิด', set: 'code' },
  { pic: 'fox', name: 'จิ้งจอกแก้บั๊ก', set: 'code' },
  { pic: 'panda', name: 'แพนด้ารักป่า', set: 'eco' },
  { pic: 'koala', name: 'โคอาลากอดต้นไม้', set: 'eco' },
  { pic: 'turtle', name: 'เต่าทะเลใส', set: 'eco' },
  { pic: 'spouting_whale', name: 'วาฬพ่นน้ำ', set: 'eco' },
  { pic: 'penguin', name: 'เพนกวินเข้าแถว', set: 'disc' },
  { pic: 'honeybee', name: 'ผึ้งขยัน', set: 'disc' },
  { pic: 'hatching_chick', name: 'เจี๊ยบตื่นเช้า', set: 'disc' },
  { pic: 'dog_face', name: 'ตูบตรงเวลา', set: 'disc' },
  { pic: 'teddy_bear', name: 'หมีฮีโร่', set: 'rare' },
  { pic: 'unicorn', name: 'ยูนิคอร์นรุ้ง', set: 'rare' },
  { pic: 'dragon_face', name: 'มังกรพิทักษ์โลก', set: 'rare' },
  { pic: 'lion', name: 'ราชสีห์วินัย', set: 'rare' },
]
/** this many right answers in a row earn a rare doll: skill, not luck */
export const RARE_STREAK = 3

/** Secret dolls: the shelf only shows a riddle. Each one comes once. */
export interface Secret extends Doll {
  set: 'secret'
  riddle: string
  /** shown when it is found: what the player did */
  why: string
}
export const SECRETS: Secret[] = [
  { pic: 'butterfly', name: 'ผีเสื้อล้มแล้วลุก', set: 'secret', riddle: 'ใครพลาดแล้วกลับมาแก้ตัว จะได้เห็นปีกของฉัน', why: 'แก้ข้อที่เคยผิดได้ครบ 3 ข้อ' },
  { pic: 't_rex', name: 'ไดโนไร้พ่าย', set: 'secret', riddle: 'ฉันออกมาเมื่อตู้ว่างเปล่า และไม่มีใครพลาดสักข้อ', why: 'ตอบถูกทั้งตู้โดยไม่พลาดเลย' },
  { pic: 'rooster', name: 'ไก่ขันทุกเช้า', set: 'secret', riddle: 'ฉันชอบคนมาสม่ำเสมอ ไม่ใช่มาวันเดียวแล้วหาย', why: 'มาตอบคำถามถูกครบ 3 วัน' },
  { pic: 'ghost', name: 'ผีน้อยนำโชค', set: 'secret', riddle: 'ฉันซ่อนอยู่หลังตุ๊กตาตัวไหนก็ได้ ยิ่งตอบถูกบ่อย ยิ่งมีโอกาสเจอ', why: 'โชคดีเจอหลังตุ๊กตา' },
]
const FIXES = 3
const DAYS = 3
/** the ghost hides in about 1 of 20 right answers, and surely comes by this one */
const LUCKY = 1 / 20
const LUCKY_BY = 25

/** right answers that turn one ball into the golden jackpot ball */
export const JACKPOT_AT = 5
/** lamps left after a wrong answer on the golden ball */
const JACKPOT_AFTER_MISS = 3
/** how often a ball slips out of the claw (never twice in a row) */
export const SLIP = 0.25

// ------------------------------------------------------------ saved progress
export const CLAW_KEY = 'claw'
export interface ClawSave {
  dolls: Record<string, number>
  /** questions answered right at least once */
  right: string[]
  /** questions to bring back: last answer was wrong */
  wrong: string[]
  /** lamps lit for the jackpot, 0 to JACKPOT_AT */
  jack: number
  /** questions that were wrong once and then answered right */
  fixed: string[]
  /** days with a right answer, for the rooster */
  days: string[]
  /** right answers so far, for the ghost */
  total: number
}
export function readClaw(drafts: Record<string, unknown> | undefined): ClawSave {
  const s = drafts?.[CLAW_KEY] as Partial<ClawSave> | undefined
  return { dolls: s?.dolls ?? {}, right: s?.right ?? [], wrong: s?.wrong ?? [], jack: s?.jack ?? 0, fixed: s?.fixed ?? [], days: s?.days ?? [], total: s?.total ?? 0 }
}
export const secretsFound = (s: ClawSave) => SECRETS.filter((d) => s.dolls[d.pic]).length
export const dollsFound = (s: ClawSave) => DOLLS.filter((d) => s.dolls[d.pic]).length

export function openQuestions(missions: StudentProfile['missions'] | undefined): ClawQuestion[] {
  return QUESTIONS.filter((q) => missions?.[q.after]?.status === 'completed')
}

export interface Ball {
  q: ClawQuestion
  gone: boolean
  /** the jackpot ball */
  gold?: boolean
  /** the doll sitting in the machine (its pic); a right answer wins this one */
  doll?: string
}
export const BALLS = 9
/** Nine balls, three of each topic: mistakes first, then new questions, then old ones. */
export function fillMachine(open: ClawQuestion[], save: ClawSave, rng: () => number = Math.random): Ball[] {
  const mix = <T,>(a: T[]) => a.map((v) => ({ v, k: rng() })).sort((x, y) => x.k - y.k).map((x) => x.v)
  const rank = (q: ClawQuestion) => (save.wrong.includes(q.id) ? 0 : save.right.includes(q.id) ? 2 : 1)
  const picked = TOPICS.flatMap((t) => {
    // dolls they have fewest of come first, so the machine shows new ones
    const dolls = mix(DOLLS.filter((d) => d.set === t.id)).sort((a, b) => (save.dolls[a.pic] ?? 0) - (save.dolls[b.pic] ?? 0))
    return mix(open.filter((q) => q.topic === t.id))
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, BALLS / TOPICS.length)
      .map((q, i) => ({ q, gone: false, doll: dolls[i % dolls.length].pic }))
  })
  return withGold(mix(picked), save, rng)
}

/** Puts the golden ball in the machine when the lamps are full and there is none yet. */
export function withGold(balls: Ball[], save: ClawSave, rng: () => number = Math.random): Ball[] {
  const left = balls.filter((b) => !b.gone)
  if (save.jack < JACKPOT_AT || !left.length || left.some((b) => b.gold)) return balls
  const pick = left[Math.floor(rng() * left.length)]
  return balls.map((b) => (b === pick ? { ...b, gold: true } : b))
}

export interface Turn {
  ok: boolean
  /** right answers in a row before this one */
  streak: number
  gold?: boolean
  /** the doll on the ball that was caught */
  doll?: string
  /** this ball empties the machine and no answer was wrong */
  perfect?: boolean
  /** today, as YYYY-MM-DD */
  today: string
}
export interface Prize {
  save: ClawSave
  /** what was won: 1 doll, 3 or more for a jackpot, and any secret ones last */
  dolls: (Doll | Secret)[]
  streak: number
}
export function answer(save: ClawSave, q: ClawQuestion, turn: Turn, rng: () => number = Math.random): Prize {
  const wrong = save.wrong.filter((x) => x !== q.id)
  if (!turn.ok) return { save: { ...save, wrong: [...wrong, q.id], jack: turn.gold ? JACKPOT_AFTER_MISS : save.jack }, dolls: [], streak: 0 }

  const streak = turn.streak + 1
  const have = { ...save.dolls }
  const won: (Doll | Secret)[] = []
  const give = (d: Doll | Secret) => {
    have[d.pic] = (have[d.pic] ?? 0) + 1
    won.push(d)
  }
  // the one they have fewest of, so a new doll comes before a second copy
  const from = (set: Doll['set']) => give(DOLLS.filter((d) => d.set === set).reduce((a, b) => ((have[b.pic] ?? 0) < (have[a.pic] ?? 0) ? b : a)))
  const rare = streak % RARE_STREAK === 0
  if (turn.gold) TOPICS.forEach((t) => from(t.id))
  else if (!rare) {
    const shown = DOLLS.find((d) => d.pic === turn.doll && d.set === q.topic)
    if (shown) give(shown)
    else from(q.topic)
  }
  if (rare) from('rare')

  const fixed = save.wrong.includes(q.id) ? [...new Set([...save.fixed, q.id])] : save.fixed
  const days = save.days.includes(turn.today) || save.days.length >= DAYS ? save.days : [...save.days, turn.today]
  const total = save.total + 1
  const earned = [fixed.length >= FIXES, !!turn.perfect, days.length >= DAYS, rng() < LUCKY || total >= LUCKY_BY]
  SECRETS.forEach((d, i) => earned[i] && !have[d.pic] && give(d))

  return {
    save: { dolls: have, right: [...new Set([...save.right, q.id])], wrong, jack: turn.gold ? 0 : Math.min(JACKPOT_AT, save.jack + 1), fixed, days, total },
    dolls: won,
    streak,
  }
}
