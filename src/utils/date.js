const DAY_MS = 24 * 60 * 60 * 1000

/** 將 Date 轉為本地時區的 YYYY-MM-DD 字串 */
export function formatDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** 以今天為基準加減天數，回傳 YYYY-MM-DD */
export function addDaysFromToday(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return formatDate(date)
}

/** 將 YYYY-MM-DD 以本地時區解析（避免 new Date('YYYY-MM-DD') 被當成 UTC） */
function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** 距離到期的天數：負數＝已過期，0＝今天到期 */
export function daysUntil(dateStr) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  // 使用 Math.round 吸收夏令時間造成的 ±1 小時誤差
  return Math.round((parseLocalDate(dateStr) - today) / DAY_MS)
}

/** 顯示用日期：2025/06/01 */
export function displayDate(dateStr) {
  return dateStr.replaceAll('-', '/')
}
