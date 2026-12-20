import { useEffect, useRef, useState } from 'react'
import { recognizeText } from '../utils/ocr.js'
import { parseExpiryDate } from '../utils/parseDate.js'

const IDLE = { status: 'idle' }

/**
 * 掃描圖片中的有效期限。
 * status：idle（未掃描）、loading（辨識中）、success（已填入）、notFound（找不到日期）、error（辨識失敗）
 * @param {(date: string) => void} onDetected 辨識成功時以 YYYY-MM-DD 呼叫
 */
export function useDateScan(onDetected) {
  const [scan, setScan] = useState(IDLE)
  const controllerRef = useRef(null)

  // 視窗關閉時中止尚未完成的辨識
  useEffect(() => () => controllerRef.current?.abort(), [])

  const start = async (file) => {
    if (!file) return
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const isActive = () => !controller.signal.aborted

    setScan({ status: 'loading', stage: '準備中', progress: 0 })
    try {
      const text = await recognizeText(file, {
        signal: controller.signal,
        onProgress: ({ stage, progress }) => {
          if (isActive()) setScan({ status: 'loading', stage, progress })
        },
      })
      if (!isActive()) return

      const date = parseExpiryDate(text)
      if (date) {
        onDetected(date)
        setScan({ status: 'success', date })
      } else {
        // 找不到日期時不動原本的期限欄位
        setScan({ status: 'notFound' })
      }
    } catch (err) {
      if (!isActive()) return
      console.error('OCR 辨識失敗', err)
      setScan({ status: 'error' })
    }
  }

  return { scan, start, isScanning: scan.status === 'loading' }
}
