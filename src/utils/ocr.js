// 以 tesseract.js 在瀏覽器端辨識包裝上的有效期限（不需後端）
import { analyzeExpiryDate } from './parseDate.js'
import { VARIANTS, grayToCanvas, loadGrayImage } from './preprocess.js'

const INIT_STAGES = {
  'loading tesseract core': '載入辨識引擎',
  'initializing tesseract': '初始化辨識引擎',
  'loading language traineddata': '下載語言資料',
  'initializing api': '準備辨識',
}

function abortError() {
  return new DOMException('已取消', 'AbortError')
}

/** 多次辨識結果中出現最多次的日期；次數相同時取較晚的日期（與有效期限取最晚的規則一致） */
function mostCommon(dates) {
  if (dates.length === 0) return null
  const counts = new Map()
  dates.forEach((d) => counts.set(d, (counts.get(d) ?? 0) + 1))
  return [...counts].sort(([a, ca], [b, cb]) => cb - ca || b.localeCompare(a))[0][0]
}

/**
 * 掃描圖片中的有效期限。
 * 會依序嘗試多種影像處理方式，任何一種找到日期就立即停止。
 * @param {File} file 使用者選擇的圖片
 * @param {{ onProgress?: (p: { stage: string, progress: number }) => void, signal?: AbortSignal }} options
 * @returns {Promise<{ date: string | null, texts: string[] }>} date 為 YYYY-MM-DD；texts 為每次辨識的原始文字（除錯用）
 */
export async function scanExpiryDate(file, { onProgress, signal } = {}) {
  onProgress?.({ stage: '處理圖片', progress: 0 })
  const image = await loadGrayImage(file)
  if (signal?.aborted) throw abortError()

  // 動態載入，只有使用掃描功能時才下載 OCR 套件，不影響首頁載入速度
  const { createWorker } = await import('tesseract.js')
  let pass = 0

  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (typeof m.progress !== 'number') return
      if (m.status === 'recognizing text') {
        // 總進度：已完成的次數 + 目前這次的進度
        onProgress?.({
          stage: `辨識文字（${VARIANTS[pass].label} ${pass + 1}/${VARIANTS.length}）`,
          progress: (pass + m.progress) / VARIANTS.length,
        })
      } else if (INIT_STAGES[m.status]) {
        onProgress?.({ stage: INIT_STAGES[m.status], progress: m.progress })
      }
    },
  })

  let terminated = false
  const terminate = () => {
    if (terminated) return
    terminated = true
    worker.terminate().catch(() => {})
  }
  // 視窗在辨識途中被關閉時，立即結束背景 worker
  signal?.addEventListener('abort', terminate, { once: true })

  const texts = []
  const corrected = [] // 經數字誤判修正才得到的日期，可信度較低，先收集起來當備案
  try {
    for (pass = 0; pass < VARIANTS.length; pass += 1) {
      if (signal?.aborted) throw abortError()
      const variant = VARIANTS[pass]
      await worker.setParameters({ tessedit_pageseg_mode: variant.psm, user_defined_dpi: '300' })
      const canvas = grayToCanvas(variant.build(image), image.width, image.height)
      const { data } = await worker.recognize(canvas)
      const text = data.text ?? ''
      texts.push(text)

      const result = analyzeExpiryDate(text)
      if (result && !result.corrected) return { date: result.date, texts }
      if (result) corrected.push(result.date)
    }
    return { date: mostCommon(corrected), texts }
  } finally {
    signal?.removeEventListener('abort', terminate)
    terminate()
  }
}
