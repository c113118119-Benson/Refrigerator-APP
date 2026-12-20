import { useEffect, useRef, useState } from 'react'
import { scanExpiryDate } from '../utils/ocr.js'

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
      const { date, texts } = await scanExpiryDate(file, {
        signal: controller.signal,
        onProgress: ({ stage, progress }) => {
          if (isActive()) setScan({ status: 'loading', stage, progress })
        },
      })
      if (!isActive()) return

      if (date) {
        onDetected(date)
        setScan({ status: 'success', date })
      } else {
        // 找不到日期時不動原本的期限欄位；在主控台留下原始文字方便調整解析規則
        console.info('OCR 未找到日期，辨識文字：', texts)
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
