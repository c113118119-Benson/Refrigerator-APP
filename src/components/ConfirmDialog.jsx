import { useEffect, useRef } from 'react'

/** 危險操作前的確認視窗，預設焦點在「取消」避免誤觸 */
export default function ConfirmDialog({ title, message, confirmLabel, busy = false, onConfirm, onCancel }) {
  const cancelRef = useRef(null)
  // 處理中（例如等待雲端刪除）不允許取消，避免畫面與實際結果不一致
  const cancel = busy ? () => {} : onCancel

  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  useEffect(() => {
    // 用捕獲階段攔下 Esc，只關閉確認視窗，不連帶關閉後面的群組管理視窗
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      if (!busy) onCancel()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [busy, onCancel])

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-6"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
    >
      <div className="absolute inset-0 bg-slate-900/50" onClick={cancel} aria-hidden="true" />
      <div className="relative w-full max-w-[340px] rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-2xl" aria-hidden="true">
          ⚠️
        </div>
        <h3 id="confirm-title" className="text-lg font-bold text-slate-800">
          {title}
        </h3>
        <div id="confirm-message" className="mt-2 space-y-1 text-sm leading-relaxed text-slate-600">
          {message}
        </div>
        <div className="mt-5 flex gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={cancel}
            disabled={busy}
            className="flex-1 rounded-xl bg-slate-100 py-3 font-semibold text-slate-600 active:bg-slate-200 disabled:opacity-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 rounded-xl bg-red-500 py-3 font-semibold text-white shadow-sm shadow-red-200 active:bg-red-600 disabled:opacity-60"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
