export const CATEGORIES = ['生鮮', '飲料', '零食', '冷凍', '其他']
export const FILTERS = ['全部', ...CATEGORIES]
export const STORAGES = ['冷藏', '冷凍', '常溫']

export const CATEGORY_ICONS = {
  生鮮: { icon: '🥬', bg: 'bg-green-100' },
  飲料: { icon: '🥤', bg: 'bg-sky-100' },
  零食: { icon: '🍪', bg: 'bg-amber-100' },
  冷凍: { icon: '🧊', bg: 'bg-cyan-100' },
  其他: { icon: '📦', bg: 'bg-slate-100' },
}

export const STORAGE_STYLES = {
  冷藏: 'bg-blue-50 text-blue-600 ring-blue-200',
  冷凍: 'bg-indigo-50 text-indigo-600 ring-indigo-200',
  常溫: 'bg-stone-100 text-stone-600 ring-stone-200',
}

/** 依剩餘天數取得效期狀態 */
export function getStatus(days) {
  if (days < 0) {
    return { key: 'expired', label: `已過期 ${-days} 天`, bar: 'bg-red-500', text: 'text-red-600' }
  }
  const label = days === 0 ? '今天到期' : `剩餘 ${days} 天`
  if (days <= 3) return { key: 'urgent', label, bar: 'bg-orange-500', text: 'text-orange-600' }
  if (days <= 7) return { key: 'soon', label, bar: 'bg-yellow-400', text: 'text-yellow-600' }
  return { key: 'safe', label, bar: 'bg-emerald-500', text: 'text-emerald-600' }
}
