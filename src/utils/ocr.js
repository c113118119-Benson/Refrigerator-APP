// 以 tesseract.js 在瀏覽器端辨識圖片文字（不需後端）

const STAGE_LABELS = {
  'loading tesseract core': '載入辨識引擎',
  'initializing tesseract': '初始化辨識引擎',
  'loading language traineddata': '下載語言資料',
  'initializing api': '準備辨識',
  'recognizing text': '辨識文字',
}

/**
 * 辨識圖片中的文字。
 * @param {File} image 使用者選擇的圖片
 * @param {{ onProgress?: (p: { stage: string, progress: number }) => void, signal?: AbortSignal }} options
 * @returns {Promise<string>} 辨識出的文字
 */
export async function recognizeText(image, { onProgress, signal } = {}) {
  // 動態載入，只有使用掃描功能時才下載 OCR 套件，不影響首頁載入速度
  const { createWorker } = await import('tesseract.js')

  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      const stage = STAGE_LABELS[m.status]
      if (stage && typeof m.progress === 'number') onProgress?.({ stage, progress: m.progress })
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

  try {
    if (signal?.aborted) throw new DOMException('已取消', 'AbortError')
    const { data } = await worker.recognize(image)
    return data.text ?? ''
  } finally {
    signal?.removeEventListener('abort', terminate)
    terminate()
  }
}
