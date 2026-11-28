import { useEffect, useState } from 'react'
import { CATEGORIES, CATEGORY_ICONS, STORAGES } from '../utils/constants.js'
import { addDaysFromToday } from '../utils/date.js'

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

export default function ItemModal({ item, onClose, onSave }) {
  const isEdit = Boolean(item)
  const [form, setForm] = useState(() =>
    item ? { ...EMPTY_FORM, ...item } : { ...EMPTY_FORM, expiryDate: addDaysFromToday(7) },
  )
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

  const handleSubmit = (e) => {
    e.preventDefault()
    const name = form.name.trim()
    const quantity = Number(form.quantity)
    const nextErrors = {}
    if (!name) nextErrors.name = '請輸入品項名稱'
    if (!form.expiryDate) nextErrors.expiryDate = '請選擇有效期限'
    if (!Number.isInteger(quantity) || quantity < 1) nextErrors.quantity = '數量需為 1 以上的整數'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    onSave({ ...form, name, quantity, note: form.note.trim() })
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

          <div className="grid grid-cols-2 gap-3">
            <Field label="數量" htmlFor="f-qty" error={errors.quantity}>
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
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
              <input
                id="f-date"
                type="date"
                value={form.expiryDate}
                onChange={(e) => update('expiryDate', e.target.value)}
                className={`${inputClass} h-11 py-0`}
              />
            </Field>
          </div>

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
            className="flex-[2] rounded-xl bg-emerald-500 py-3 font-semibold text-white shadow-sm shadow-emerald-200 active:bg-emerald-600"
          >
            {isEdit ? '儲存變更' : '新增'}
          </button>
        </div>
      </form>
    </div>
  )
}
