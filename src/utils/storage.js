import { addDaysFromToday } from './date.js'

const STORAGE_KEY = 'fridge-items-v1'

export function createId() {
  // crypto.randomUUID 只在 HTTPS / localhost 可用，用手機透過區網 IP 開啟時需要備援
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** 範例資料的到期日以「今天」為基準動態產生，任何時候開啟都能展示各種狀態 */
function createSampleItems() {
  return [
    { name: '林鳳營鮮乳 936ml', category: '飲料', storage: '冷藏', quantity: 1, offset: -2, note: '已經開封，喝之前先聞聞看' },
    { name: '雞胸肉', category: '生鮮', storage: '冷藏', quantity: 2, offset: 1, note: '全聯買的，明天晚餐要煮' },
    { name: '大湖草莓', category: '生鮮', storage: '冷藏', quantity: 1, offset: 3, note: '一盒，記得先洗再吃' },
    { name: '樂事洋芋片 海苔口味', category: '零食', storage: '常溫', quantity: 3, offset: 45, note: '' },
    { name: '冷凍高麗菜水餃', category: '冷凍', storage: '冷凍', quantity: 2, offset: 90, note: '一包 50 顆' },
  ].map(({ offset, ...item }) => ({
    ...item,
    id: createId(),
    expiryDate: addDaysFromToday(offset),
  }))
}

export function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    // 只有第一次開啟（尚無資料）才載入範例；使用者清空後存的是 []，不會再被覆蓋
    if (raw === null) return createSampleItems()
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : createSampleItems()
  } catch {
    return createSampleItems()
  }
}

export function saveItems(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // 無痕模式或容量已滿時忽略，避免整個 App 當掉
  }
}
