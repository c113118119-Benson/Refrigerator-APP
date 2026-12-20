import { addDaysFromToday } from './date.js'

// v1：單一物品陣列（舊版格式，只讀取用來遷移，不再寫入也不刪除，保留可回復）
const LEGACY_KEY = 'fridge-items-v1'
// v2：多個冰箱群組 { version, activeGroupId, groups: Group[] }
const STORAGE_KEY = 'fridge-data-v2'

export const PERSONAL_GROUP_ID = 'personal'
export const DEMO_GROUP_ID = 'roommates'
export const DEMO_INVITE_CODE = 'FRG-8K2'
/** 放入者選「共用」時存的值 */
export const SHARED_OWNER = '共用'

export function createId() {
  // crypto.randomUUID 只在 HTTPS / localhost 可用，用手機透過區網 IP 開啟時需要備援
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

// ===== 邀請碼 =====

// 去掉容易混淆的 0/O、1/I/L
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** 只保留英文與數字並轉大寫，比對邀請碼時忽略大小寫與「-」 */
export function normalizeInviteCode(code) {
  return String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** 產生 6 碼英文數字邀請碼，顯示格式為 XXX-XXX，並避開已存在的代碼 */
export function createInviteCode(existingCodes = []) {
  const used = new Set(existingCodes.map(normalizeInviteCode))
  for (;;) {
    let raw = ''
    for (let i = 0; i < 6; i += 1) raw += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
    if (!used.has(raw)) return `${raw.slice(0, 3)}-${raw.slice(3)}`
  }
}

// ===== 預設資料 =====

/** 範例資料的到期日以「今天」為基準動態產生，任何時候開啟都能展示各種狀態 */
function toItems(list) {
  return list.map(({ offset, ...item }) => ({ ...item, id: createId(), expiryDate: addDaysFromToday(offset) }))
}

function createSampleItems() {
  return toItems([
    { name: '林鳳營鮮乳 936ml', category: '飲料', storage: '冷藏', quantity: 1, offset: -2, note: '已經開封，喝之前先聞聞看' },
    { name: '雞胸肉', category: '生鮮', storage: '冷藏', quantity: 2, offset: 1, note: '全聯買的，明天晚餐要煮' },
    { name: '大湖草莓', category: '生鮮', storage: '冷藏', quantity: 1, offset: 3, note: '一盒，記得先洗再吃' },
    { name: '樂事洋芋片 海苔口味', category: '零食', storage: '常溫', quantity: 3, offset: 45, note: '' },
    { name: '冷凍高麗菜水餃', category: '冷凍', storage: '冷凍', quantity: 2, offset: 90, note: '一包 50 顆' },
  ])
}

function createPersonalGroup(items) {
  return {
    id: PERSONAL_GROUP_ID,
    name: '個人冰箱',
    inviteCode: createInviteCode([DEMO_INVITE_CODE]),
    members: ['我'],
    items,
  }
}

/** 「室友共用」展示群組：3 位室友各放入一項食材 */
export function createDemoGroup() {
  return {
    id: DEMO_GROUP_ID,
    name: '室友共用',
    inviteCode: DEMO_INVITE_CODE,
    members: ['雨承', '智偉', '紹評'],
    items: toItems([
      { name: '統一布丁', category: '零食', storage: '冷藏', quantity: 3, offset: 2, owner: '雨承', note: '想吃可以問我' },
      { name: '光泉無糖豆漿', category: '飲料', storage: '冷藏', quantity: 1, offset: -1, owner: '智偉', note: '' },
      { name: '冷凍鮭魚片', category: '冷凍', storage: '冷凍', quantity: 2, offset: 30, owner: '紹評', note: '週末煮味噌湯用' },
    ]),
  }
}

// ===== 讀取時的資料檢查（避免壞資料讓畫面崩潰） =====

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

function sanitizeItems(items) {
  if (!Array.isArray(items)) return []
  return items
    .filter((i) => isObject(i) && typeof i.name === 'string' && typeof i.expiryDate === 'string')
    .map((i) => ({ ...i, id: typeof i.id === 'string' ? i.id : createId(), quantity: Number(i.quantity) || 1 }))
}

function sanitizeGroup(g) {
  if (!isObject(g) || typeof g.id !== 'string' || typeof g.name !== 'string') return null
  return {
    id: g.id,
    name: g.name,
    inviteCode: typeof g.inviteCode === 'string' ? g.inviteCode : '',
    members: Array.isArray(g.members) ? g.members.filter((m) => typeof m === 'string') : [],
    items: sanitizeItems(g.items),
    // 雲端群組：本機只是快取，實際資料以 Supabase 為準
    ...(g.cloud === true ? { cloud: true } : {}),
  }
}

function withInviteCodes(groups) {
  const codes = groups.map((g) => g.inviteCode).filter(Boolean)
  return groups.map((g) => {
    if (g.inviteCode) return g
    const inviteCode = createInviteCode(codes)
    codes.push(inviteCode)
    return { ...g, inviteCode }
  })
}

function readJSON(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? undefined : JSON.parse(raw)
  } catch {
    return null // 無法讀取或 JSON 損壞
  }
}

/** 讀取舊版 v1 物品陣列；沒有舊資料（第一次使用）時回傳範例資料 */
function loadLegacyItems() {
  const legacy = readJSON(LEGACY_KEY)
  if (legacy === undefined) return createSampleItems()
  // 使用者把東西刪光後存的是 []，要保留空清單，不重新塞範例
  return Array.isArray(legacy) ? sanitizeItems(legacy) : createSampleItems()
}

function createInitialData() {
  return {
    version: 2,
    activeGroupId: PERSONAL_GROUP_ID,
    groups: [createPersonalGroup(loadLegacyItems()), createDemoGroup()],
  }
}

export function loadData() {
  const stored = readJSON(STORAGE_KEY)
  // 沒有 v2 資料：第一次使用或從舊版升級，舊資料自動移到「個人冰箱」
  if (!isObject(stored) || !Array.isArray(stored.groups)) return createInitialData()

  const groups = withInviteCodes(stored.groups.map(sanitizeGroup).filter(Boolean))
  if (groups.length === 0) return createInitialData()

  const activeGroupId = groups.some((g) => g.id === stored.activeGroupId) ? stored.activeGroupId : groups[0].id
  return { version: 2, activeGroupId, groups }
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // 無痕模式或容量已滿時忽略，避免整個 App 當掉
  }
}
