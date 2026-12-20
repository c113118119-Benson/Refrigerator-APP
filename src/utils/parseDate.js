// 從 OCR 辨識文字中找出包裝上的有效期限
// 注意：不使用 lookbehind（舊版 iOS Safari 不支援），改用 (^|\D) 確保前面不是數字

const SEP = '\\s*[\\/\\-.,年月]\\s*' // 斜線、橫線、點、逗號（點常被誤認成逗號）、年、月
const SEP_OR_SPACE = `(?:${SEP}|[ \\t]+)` // 西元 4 碼年份也接受只用空白分隔（2026 12 31）
const MONTH = '(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEPT?|OCT|NOV|DEC)[A-Z]*\\.?'
const MONTH_INDEX = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, SEPT: 9, OCT: 10, NOV: 11, DEC: 12 }

const re = (source) => new RegExp(source, 'gi')
const n = Number
const month = (name) => MONTH_INDEX[name.toUpperCase()]

/** 日在前或月在前無法判斷時（兩者都 ≤ 12），以國際較常見的「日/月/年」解讀 */
function dayFirst(a, b) {
  if (a > 12) return [b, a]
  if (b > 12) return [a, b]
  return [b, a]
}

// 每個規則回傳 [年, 月, 日]
const PATTERNS = [
  // YYYY/MM/DD、YYYY-MM-DD、YYYY.MM.DD、YYYY 12 31、2026年12月31日
  { regex: re(`(^|\\D)((?:19|20)\\d{2})${SEP_OR_SPACE}(\\d{1,2})${SEP_OR_SPACE}(\\d{1,2})(?!\\d)`), toYMD: (m) => [n(m[2]), n(m[3]), n(m[4])] },
  // YYYYMMDD（8 碼純數字）
  { regex: re('(^|\\D)((?:19|20)\\d{2})(\\d{2})(\\d{2})(?!\\d)'), toYMD: (m) => [n(m[2]), n(m[3]), n(m[4])] },
  // 民國年 115/12/31、115.12.31（加 1911 轉西元）
  { regex: re(`(^|\\D)(1[0-4]\\d)${SEP}(\\d{1,2})${SEP}(\\d{1,2})(?!\\d)`), toYMD: (m) => [n(m[2]) + 1911, n(m[3]), n(m[4])] },
  // 民國年 7 碼純數字 1151231
  { regex: re('(^|\\D)(1[0-4]\\d)(\\d{2})(\\d{2})(?!\\d)'), toYMD: (m) => [n(m[2]) + 1911, n(m[3]), n(m[4])] },
  // YY.MM.DD、YY/MM/DD、YY-MM-DD（補上 20 成為西元年）
  { regex: re(`(^|\\D)(\\d{2})${SEP}(\\d{1,2})${SEP}(\\d{1,2})(?!\\d)`), toYMD: (m) => [2000 + n(m[2]), n(m[3]), n(m[4])] },
  // DD/MM/YYYY、MM/DD/YYYY（進口商品）
  {
    regex: re(`(^|\\D)(\\d{1,2})${SEP}(\\d{1,2})${SEP}((?:19|20)\\d{2})(?!\\d)`),
    toYMD: (m) => [n(m[4]), ...dayFirst(n(m[2]), n(m[3]))],
  },
  // 31 DEC 2026、31-DEC-26
  {
    regex: re(`(^|[^A-Z0-9])(\\d{1,2})[\\s\\-.\\/]*${MONTH}[\\s\\-.\\/,]*(\\d{4}|\\d{2})(?!\\d)`),
    toYMD: (m) => [m[4].length === 2 ? 2000 + n(m[4]) : n(m[4]), month(m[3]), n(m[2])],
  },
  // DEC 31, 2026
  {
    regex: re(`(^|[^A-Z0-9])${MONTH}[\\s\\-.\\/]*(\\d{1,2})[\\s,]+((?:19|20)\\d{2})(?!\\d)`),
    toYMD: (m) => [n(m[4]), month(m[2]), n(m[3])],
  },
  // 2026 DEC 31
  {
    regex: re(`(^|\\D)((?:19|20)\\d{2})[\\s\\-.\\/]*${MONTH}[\\s\\-.\\/]*(\\d{1,2})(?!\\d)`),
    toYMD: (m) => [n(m[2]), month(m[3]), n(m[4])],
  },
]

// 日期前方出現這些字，代表它很可能就是有效期限
const EXPIRY_KEYWORD = /(EXP|BEST\s*BEFORE|BEST\s*BY|USE\s*BY|BBE|BB|有效|到期|保存期限|賞味)/i
// 日期前方出現這些字，代表它是製造／包裝日期，一定不是有效期限
const MADE_KEYWORD = /(MFD|MFG|PROD|PKD|PKG|PACKED|製造|生產|包裝)/i
const KEYWORD_LOOKBACK = 20

/** 只看「上一段數字之後」到日期之間的文字，避免前一個日期的標示被算到這個日期 */
function labelsBefore(source, start) {
  const before = source.slice(Math.max(0, start - KEYWORD_LOOKBACK), start).replace(/^[\s\S]*\d/, '')
  return { hasKeyword: EXPIRY_KEYWORD.test(before), isMade: MADE_KEYWORD.test(before) }
}

/** 修正 OCR 常見的誤判：全形轉半形、數字旁的 O→0、l/I→1 等 */
function normalize(text) {
  let s = text
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/。/g, '.')
    .replace(/[—–]/g, '-')
    .replace(/[|\\]/g, '/')

  // 重複數次以處理連續誤判（例如 2OO6）
  for (let i = 0; i < 3; i += 1) {
    s = s
      .replace(/(\d)[Oo]/g, '$10')
      .replace(/[Oo](\d)/g, '0$1')
      // l/I 緊鄰數字且不在英文單字中才換成 1，避免把 Jul2026 改壞
      .replace(/(\d)[lI](?![A-Za-z])/g, '$11')
      .replace(/([\d/\-.])[lI](\d)/g, '$11$2')
      .replace(/(\d)S(?=\d)/g, '$15')
      .replace(/(\d)B(?=\d)/g, '$18')
      .replace(/(\d)Z(?=\d)/g, '$12')
  }
  return s
}

function toValidDate([year, month, day]) {
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null
  // 再用 Date 檢查真實日曆（例如排除 2 月 30 日、4 月 31 日）
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * 找出文字中所有合理的日期。
 * @returns {{ date: string, hasKeyword: boolean, isMade: boolean }[]}
 *   date 為 YYYY-MM-DD（已去除重複）；hasKeyword＝前方標示有效期限；isMade＝前方標示製造／包裝日期
 */
export function findDates(text) {
  if (!text) return []
  const source = normalize(text)
  const found = new Map()

  for (const { regex, toYMD } of PATTERNS) {
    for (const m of source.matchAll(regex)) {
      const date = toValidDate(toYMD(m))
      if (!date) continue
      const { hasKeyword, isMade } = labelsBefore(source, m.index + m[1].length)
      const prev = found.get(date)
      found.set(date, {
        date,
        hasKeyword: hasKeyword || Boolean(prev?.hasKeyword),
        isMade: isMade || Boolean(prev?.isMade),
      })
    }
  }
  return [...found.values()]
}

/** 有效期限合理範圍：3 年前到 10 年後，用來排除條碼、電話等被誤認的數字 */
function isPlausible(date, today = new Date()) {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(y, m - 1, d)
  const min = new Date(today.getFullYear() - 3, today.getMonth(), today.getDate())
  const max = new Date(today.getFullYear() + 10, today.getMonth(), today.getDate())
  return t >= min && t <= max
}

function pickBest(candidates) {
  const keyworded = candidates.filter((c) => c.hasKeyword)
  const pool = keyworded.length > 0 ? keyworded : candidates
  return pool.map((c) => c.date).sort().at(-1)
}

// 點陣／噴墨字的 0 常被認成 8、6、9
const CONFUSABLE = { 8: '0', 6: '0', 9: '0' }
const MAX_SWAPS = 8
// 看起來像日期的數字串：至少 3 組數字以分隔符號相連，例如 2827.85.19
const DATE_LIKE = /\d{2,4}(?:\s*[\/\-.,]\s*\d{1,4}){2}/g

/**
 * 嚴格比對找不到日期時的備案：把容易認錯的數字換回 0 再試一次，
 * 只採用「替換次數最少」就能變成合理日期的結果。
 */
function fuzzyCandidates(text, today) {
  const source = normalize(text)
  const results = []
  for (const m of source.matchAll(DATE_LIKE)) {
    const token = m[0]
    const positions = [...token].flatMap((ch, i) => (CONFUSABLE[ch] ? [i] : []))
    if (positions.length === 0 || positions.length > MAX_SWAPS) continue

    let best = null
    for (let mask = 1; mask < 1 << positions.length; mask += 1) {
      const swaps = positions.filter((_, bit) => mask & (1 << bit))
      if (best && swaps.length >= best.swaps) continue
      const chars = [...token]
      swaps.forEach((i) => (chars[i] = CONFUSABLE[chars[i]]))
      const found = findDates(chars.join('')).filter(({ date }) => isPlausible(date, today))
      if (found.length > 0) best = { swaps: swaps.length, date: found[0].date }
    }
    if (best) results.push({ date: best.date, ...labelsBefore(source, m.index) })
  }
  return results
}

/**
 * 從辨識文字取出有效期限，找不到回傳 null。
 * 1. 只保留合理範圍內、且沒有標示為製造／包裝日期的日期
 * 2. 若有日期前面標示 EXP、有效日期等字樣，優先採用
 * 3. 包裝常同時印有製造日期與有效日期，有效日期一定較晚，因此取最晚的日期
 * 4. 都找不到時，嘗試修正點陣字常見的數字誤判（8→0 等）
 */
export function analyzeExpiryDate(text, today = new Date()) {
  // 標示為製造／包裝日期的不列入（寧可回報找不到，也不要把製造日期當成有效期限）
  const usable = (c) => !c.isMade && isPlausible(c.date, today)
  const strict = findDates(text).filter(usable)
  if (strict.length > 0) return { date: pickBest(strict), corrected: false }
  const fuzzy = fuzzyCandidates(text, today).filter(usable)
  return fuzzy.length > 0 ? { date: pickBest(fuzzy), corrected: true } : null
}

/** 只回傳日期字串（YYYY-MM-DD），找不到回傳 null */
export function parseExpiryDate(text, today = new Date()) {
  return analyzeExpiryDate(text, today)?.date ?? null
}
