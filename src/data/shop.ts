import type { AvatarId } from '../types'

/*
 * "ร้านแต่งตัวฮีโร่": things to wear, bought with arcade tickets.
 * What a student wears is stored in the avatar column as "fern|crown|cat_face",
 * so classmates see it on the class board without a new database column.
 */
export type Slot = 'hat' | 'pet'

export interface ShopItem {
  id: string
  name: string
  slot: Slot
  price: number
  /** sold only during this season (see lib/season.ts), kept for good once bought */
  season?: string
}

export const SHOP: ShopItem[] = [
  { id: 'billed_cap', name: 'หมวกแก๊ป', slot: 'hat', price: 2 },
  { id: 'ribbon', name: 'โบว์แดง', slot: 'hat', price: 2 },
  { id: 'cherry_blossom', name: 'ดอกซากุระ', slot: 'hat', price: 2 },
  { id: 'sunflower', name: 'ดอกทานตะวัน', slot: 'hat', price: 3 },
  { id: 'graduation_cap', name: 'หมวกบัณฑิต', slot: 'hat', price: 4 },
  { id: 'top_hat', name: 'หมวกนักมายากล', slot: 'hat', price: 5 },
  { id: 'crown', name: 'มงกุฎ', slot: 'hat', price: 8 },
  { id: 'hatching_chick', name: 'ลูกเจี๊ยบ', slot: 'pet', price: 2 },
  { id: 'hamster', name: 'แฮมสเตอร์', slot: 'pet', price: 3 },
  { id: 'frog', name: 'น้องกบ', slot: 'pet', price: 3 },
  { id: 'turtle', name: 'น้องเต่า', slot: 'pet', price: 3 },
  { id: 'cat_face', name: 'น้องแมว', slot: 'pet', price: 4 },
  { id: 'dog_face', name: 'น้องหมา', slot: 'pet', price: 4 },
  { id: 'penguin', name: 'เพนกวิน', slot: 'pet', price: 5 },
  { id: 'panda', name: 'แพนด้า', slot: 'pet', price: 6 },
  { id: 'elephant', name: 'ช้างน้อย', slot: 'pet', price: 7 },
  { id: 'unicorn', name: 'ยูนิคอร์น', slot: 'pet', price: 10 },
  { id: 'dragon_face', name: 'มังกร', slot: 'pet', price: 12 },
  // seasonal
  { id: 'party_popper', name: 'พลุปาร์ตี้', slot: 'hat', price: 3, season: 'newyear' },
  { id: 'seal', name: 'แมวน้ำวันเด็ก', slot: 'pet', price: 3, season: 'children' },
  { id: 'lotus', name: 'ดอกบัววันครู', slot: 'hat', price: 3, season: 'teachers' },
  { id: 'water_pistol', name: 'ปืนฉีดน้ำ', slot: 'pet', price: 3, season: 'songkran' },
  { id: 'hibiscus', name: 'ดอกชบา', slot: 'hat', price: 3, season: 'environment' },
  { id: 'bird', name: 'นกน้อยวันคุ้มครองโลก', slot: 'pet', price: 3, season: 'earth' },
  { id: 'umbrella_with_rain_drops', name: 'ร่มหน้าฝน', slot: 'pet', price: 3, season: 'rainy' },
]

export const itemOf = (id: string | undefined) => SHOP.find((i) => i.id === id)

export interface ShopSave {
  own: string[]
  hat?: string
  pet?: string
}
export const SHOP_KEY = 'shop'

export function readShop(drafts: Record<string, unknown> | undefined): ShopSave {
  const s = drafts?.[SHOP_KEY] as Partial<ShopSave> | undefined
  return { own: Array.isArray(s?.own) ? s.own.filter((id) => itemOf(id)) : [], hat: s?.hat, pet: s?.pet }
}

/** Is it for sale today? Seasonal things only in their season. */
export const onSale = (item: ShopItem, season: string | null) => !item.season || item.season === season

export interface Look {
  base: AvatarId
  hat?: string
  pet?: string
}
const BASES: AvatarId[] = ['fern', 'coral', 'moss', 'ember']

/** "fern|crown|cat_face" → its parts; unknown parts are dropped. */
export function parseLook(value: string | undefined | null): Look {
  const [b, hat, pet] = String(value ?? '').split('|')
  const base = BASES.includes(b as AvatarId) ? (b as AvatarId) : 'fern'
  return {
    base,
    hat: itemOf(hat)?.slot === 'hat' ? hat : undefined,
    pet: itemOf(pet)?.slot === 'pet' ? pet : undefined,
  }
}

/** What goes in the avatar column: only things the student owns. */
export function lookValue(base: AvatarId, shop: ShopSave): string {
  const wear = (id: string | undefined, slot: Slot) => (id && shop.own.includes(id) && itemOf(id)?.slot === slot ? id : '')
  const hat = wear(shop.hat, 'hat')
  const pet = wear(shop.pet, 'pet')
  return hat || pet ? `${base}|${hat}|${pet}` : base
}
