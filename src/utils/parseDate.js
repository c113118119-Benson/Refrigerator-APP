// 從 OCR 辨識文字中找出包裝上的有效期限

const SEP = '\\s*[\\/\\-.]\\s*'
// 不使用 lookbehind（舊版 iOS Safari 不支援），改用 (^|\D) 確保前面不是數字
const PATTERNS = [
  // YYYY/MM/DD、YYYY-MM-DD、YYYY.MM.DD
  { regex: new RegExp(`(^|\\D)((?:19|20)\\d{2})${SEP}(\\d{1,2})${SEP}(\\d{1,2})(?!\\d)`, 'g'), shortYear: false },
  // YYYYMMDD（8 碼純數字）
  { regex: /(^|\D)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)/g, shortYear: false },
  // YY.MM.DD、YY/MM/DD、YY-MM-DD（補上 20 成為西元年）
  { regex: new RegExp(`(^|\\D)(\\d{2})${SEP}(\\d{1,2})${SEP}(\\d{1,2})(?!\\d)`, 'g'), shortYear: true },
]

/** 全形數字與符號轉半形，並修正 OCR 常把 0 認成 O 的情況 */
function normalize(text) {
  return text
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[／]/g, '/')
    .replace(/[－—–]/g, '-')
    .replace(/[．。]/g, '.')
    .replace(/(\d)[Oo]/g, '$10')
    .replace(/[Oo](\d)/g, '0$1')
}

function toValidDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  // 再用 Date 檢查真實日曆（例如排除 2 月 30 日、4 月 31 日）
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** 找出文字中所有合理的日期（YYYY-MM-DD），已去除重複 */
export function findDates(text) {
  if (!text) return []
  const source = normalize(text)
  const found = new Set()

  for (const { regex, shortYear } of PATTERNS) {
    for (const m of source.matchAll(regex)) {
      const year = shortYear ? 2000 + Number(m[2]) : Number(m[2])
      const date = toValidDate(year, Number(m[3]), Number(m[4]))
      if (date) found.add(date)
    }
  }
  return [...found]
}

/**
 * 從辨識文字取出有效期限，找不到回傳 null。
 * 包裝常同時印有製造日期與有效日期，有效日期一定較晚，因此取最晚的日期。
 */
export function parseExpiryDate(text) {
  const dates = findDates(text)
  if (dates.length === 0) return null
  return dates.sort().at(-1)
}
