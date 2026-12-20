import { useEffect, useRef, useState } from 'react'
import { useDateScan } from '../hooks/useDateScan.js'
import { CATEGORIES, CATEGORY_ICONS, STORAGES } from '../utils/constants.js'
import { addDaysFromToday } from '../utils/date.js'
import { SHARED_OWNER } from '../utils/storage.js'

const EMPTY_FORM = {
  name: '',
  category: '生鮮',
  storage: '冷藏',
  quantity: 1,
  expiryDate: '',
  note: '',
}

function ChipGroup({ options, value, onChange, renderLabel = (o) => o }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          aria-pressed={value === opt}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
            value === opt
              ? 'bg-emerald-500 text-white'
              : 'bg-slate-100 text-slate-600 active:bg-slate-200'
          }`}
        >
          {renderLabel(opt)}
        </button>
      ))}
    </div>
  )
}

function Field({ label, htmlFor, children, error }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-slate-700">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
}

const SCAN_FAIL_MESSAGE = '未能辨識出有效期限，請重新拍攝清晰照片或手動選擇'

function ScanStatus({ scan }) {
  if (scan.status === 'idle') return null

  if (scan.status === 'loading') {
    const percent = Math.round(scan.progress * 100)
    return (
      <div role="status" aria-live="polite" className="mt-2 rounded-xl bg-sky-50 px-3 py-2.5 text-sm text-sky-700 ring-1 ring-sky-100">
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-sky-300 border-t-sky-600" aria-hidden="true" />
          <span className="font-semibold">辨識日期中...</span>
          <span className="ml-auto text-xs text-sky-600">
            {scan.stage} {percent}%
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sky-100">
          <div className="h-full rounded-full bg-sky-500 transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      </div>
    )
  }

  if (scan.status === 'success') {
    return (
      <p role="status" className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200">
        ✅ 已自動填入辨識日期，請確認是否正確
      </p>
    )
  }

  // notFound＝辨識完成但找不到日期（橘色）；error＝辨識過程失敗（紅色）
  const tone =
    scan.status === 'error'
      ? 'bg-red-50 text-red-700 ring-red-200'
      : 'bg-orange-50 text-orange-700 ring-orange-200'
  return (
    <p role="alert" className={`mt-2 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${tone}`}>
      ⚠️ {SCAN_FAIL_MESSAGE}
    </p>
  )
}

export default function ItemModal({ item, members = [], showOwner = false, onClose, onSave }) {
  const isEdit = Boolean(item)
  const [form, setForm] = useState(() =>
    item
      ? { ...EMPTY_FORM, ...item, owner: item.owner || SHARED_OWNER }
      : { ...EMPTY_FORM, expiryDate: addDaysFromToday(7), owner: SHARED_OWNER },
  )

  // 放入者選項：共用 + 群組成員；若原本的放入者已被移出群組，仍保留該選項避免資料被改掉
  const ownerOptions = [SHARED_OWNER, ...members]
  if (!ownerOptions.includes(form.owner)) ownerOptions.push(form.owner)
  const [errors, setErrors] = useState({})

  // 開啟時鎖定背景捲動，並支援 Esc 關閉
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const fileInputRef = useRef(null)
  const { scan, start: startScan, isScanning } = useDateScan((date) => {
    update('expiryDate', date)
    setErrors(({ expiryDate: _removed, ...rest }) => rest)
  })

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    // 清空 value，讓使用者能重新選同一張圖片
    e.target.value = ''
    startScan(file)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (isScanning) return
    const name = form.name.trim()
    const quantity = Number(form.quantity)
    const nextErrors = {}
    if (!name) nextErrors.name = '請輸入品項名稱'
    if (!form.expiryDate) nextErrors.expiryDate = '請選擇有效期限'
    if (!Number.isInteger(quantity) || quantity < 1) nextErrors.quantity = '數量需為 1 以上的整數'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const { owner, ...rest } = form
    const data = { ...rest, name, quantity, note: form.note.trim() }
    // 多人群組才寫入放入者；個人冰箱編輯時不動原本的放入者
    if (showOwner) data.owner = owner
    onSave(data)
  }

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-800 outline-none focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-100'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby="item-modal-title">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="relative flex max-h-[90vh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id="item-modal-title" className="text-lg font-bold text-slate-800">
            {isEdit ? '編輯物品' : '新增物品'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="flex h-8 w-8 items-center justify-center rounded-full text-xl text-slate-400 active:bg-slate-100"
          >
            ×
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <Field label="品項名稱" htmlFor="f-name" error={errors.name}>
            <input
              id="f-name"
              type="text"
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="例如：鮮奶、雞蛋"
              maxLength={40}
              autoFocus={!isEdit}
              className={inputClass}
            />
          </Field>

          <Field label="分類">
            <ChipGroup
              options={CATEGORIES}
              value={form.category}
              onChange={(v) => update('category', v)}
              renderLabel={(c) => `${CATEGORY_ICONS[c].icon} ${c}`}
            />
          </Field>

          <Field label="存放位置">
            <ChipGroup options={STORAGES} value={form.storage} onChange={(v) => update('storage', v)} />
          </Field>

          {showOwner && (
            <Field label="放入者">
              <ChipGroup
                options={ownerOptions}
                value={form.owner}
                onChange={(v) => update('owner', v)}
                renderLabel={(o) => (o === SHARED_OWNER ? `👥 ${o}` : `👤 ${o}`)}
              />
            </Field>
          )}

          <Field label="數量" htmlFor="f-qty" error={errors.quantity}>
            <div className="flex w-40 items-center rounded-xl border border-slate-200 bg-slate-50">
              <button
                type="button"
                aria-label="數量減一"
                onClick={() => update('quantity', Math.max(1, Number(form.quantity) - 1 || 1))}
                className="h-11 w-10 shrink-0 text-xl text-slate-500"
              >
                −
              </button>
              <input
                id="f-qty"
                type="number"
                inputMode="numeric"
                min="1"
                value={form.quantity}
                onChange={(e) => update('quantity', e.target.value)}
                className="w-full min-w-0 bg-transparent text-center text-base font-semibold text-slate-800 outline-none"
              />
              <button
                type="button"
                aria-label="數量加一"
                onClick={() => update('quantity', (Number(form.quantity) || 0) + 1)}
                className="h-11 w-10 shrink-0 text-xl text-slate-500"
              >
                +
              </button>
            </div>
          </Field>

          <Field label="有效期限" htmlFor="f-date" error={errors.expiryDate}>
            <div className="flex gap-2">
              <input
                id="f-date"
                type="date"
                value={form.expiryDate}
                onChange={(e) => update('expiryDate', e.target.value)}
                disabled={isScanning}
                className={`${inputClass} h-11 min-w-0 flex-1 py-0 disabled:opacity-60`}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isScanning}
                className="flex h-11 shrink-0 items-center gap-1 rounded-xl bg-sky-500 px-3.5 text-sm font-semibold text-white shadow-sm shadow-sky-200 active:bg-sky-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                <span aria-hidden="true">📷</span> 掃描日期
              </button>
              {/* 不加 capture，手機可選擇拍照或相簿，電腦可直接選圖 */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
              />
            </div>
            <ScanStatus scan={scan} />
          </Field>

          <Field label="備註" htmlFor="f-note">
            <textarea
              id="f-note"
              rows={3}
              value={form.note}
              onChange={(e) => update('note', e.target.value)}
              placeholder="例如：已開封、購買地點⋯"
              maxLength={200}
              className={`${inputClass} resize-none`}
            />
          </Field>
        </div>

        <div className="flex gap-3 border-t border-slate-100 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-slate-100 py-3 font-semibold text-slate-600 active:bg-slate-200"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={isScanning}
            className="flex-[2] rounded-xl bg-emerald-500 py-3 font-semibold text-white shadow-sm shadow-emerald-200 active:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {isScanning ? '辨識日期中...' : isEdit ? '儲存變更' : '新增'}
          </button>
        </div>
      </form>
    </div>
  )
}
