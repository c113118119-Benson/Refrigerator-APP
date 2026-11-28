import { useCallback, useEffect, useMemo, useState } from 'react'
import AlertBanner from './components/AlertBanner.jsx'
import CategoryTabs from './components/CategoryTabs.jsx'
import ItemCard from './components/ItemCard.jsx'
import ItemModal from './components/ItemModal.jsx'
import { FILTERS } from './utils/constants.js'
import { daysUntil } from './utils/date.js'
import { createId, loadItems, saveItems } from './utils/storage.js'

export default function App() {
  const [items, setItems] = useState(loadItems)
  const [filter, setFilter] = useState('全部')
  // null＝關閉；{ item: null }＝新增；{ item }＝編輯
  const [modal, setModal] = useState(null)

  useEffect(() => {
    saveItems(items)
  }, [items])

  // 固定依有效期限由近到遠排序（已過期的最前面），同一天再依名稱排序
  const sortedItems = useMemo(
    () =>
      items
        .map((item) => ({ item, days: daysUntil(item.expiryDate) }))
        .sort((a, b) => a.days - b.days || a.item.name.localeCompare(b.item.name, 'zh-Hant')),
    [items],
  )

  const visibleItems = filter === '全部' ? sortedItems : sortedItems.filter(({ item }) => item.category === filter)

  const expiredCount = sortedItems.filter(({ days }) => days < 0).length
  const urgentCount = sortedItems.filter(({ days }) => days >= 0 && days <= 3).length

  const counts = useMemo(() => {
    const result = Object.fromEntries(FILTERS.map((f) => [f, 0]))
    result['全部'] = items.length
    items.forEach((item) => {
      if (item.category in result) result[item.category] += 1
    })
    return result
  }, [items])

  const removeItem = (id) => setItems((prev) => prev.filter((i) => i.id !== id))

  const changeQuantity = (id, delta) =>
    setItems((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0), // 減到 0 自動刪除
    )

  const handleSave = (data) => {
    if (modal?.item) {
      setItems((prev) => prev.map((i) => (i.id === modal.item.id ? { ...i, ...data } : i)))
    } else {
      setItems((prev) => [...prev, { ...data, id: createId() }])
    }
    setModal(null)
  }

  const closeModal = useCallback(() => setModal(null), [])

  return (
    <div className="min-h-screen bg-slate-200">
      <div className="relative mx-auto min-h-screen max-w-[430px] bg-slate-50 shadow-xl">
        <header className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur">
          <div className="flex items-center gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <span className="text-2xl" aria-hidden="true">🧊</span>
            <div>
              <h1 className="text-xl font-bold tracking-wide text-slate-800">冰箱效期管家</h1>
              <p className="text-xs text-slate-400">共 {items.length} 項物品・依到期日排序</p>
            </div>
          </div>
          <AlertBanner expiredCount={expiredCount} urgentCount={urgentCount} />
          <CategoryTabs value={filter} onChange={setFilter} counts={counts} />
        </header>

        <main className="px-4 pb-28">
          {visibleItems.length === 0 ? (
            <div className="flex flex-col items-center py-20 text-center text-slate-400">
              <span className="mb-3 text-5xl" aria-hidden="true">🍽️</span>
              <p className="font-medium">{filter === '全部' ? '冰箱空空的' : `「${filter}」目前沒有物品`}</p>
              <p className="mt-1 text-sm">點右下角的 + 新增物品</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {visibleItems.map(({ item, days }) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  days={days}
                  onOpen={() => setModal({ item })}
                  onChangeQuantity={(delta) => changeQuantity(item.id, delta)}
                  onRemove={() => removeItem(item.id)}
                />
              ))}
            </ul>
          )}
        </main>

        {/* 懸浮新增按鈕：固定在手機版面範圍內的右下角 */}
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[430px]">
          <button
            type="button"
            onClick={() => setModal({ item: null })}
            aria-label="新增物品"
            className="pointer-events-auto absolute right-5 bottom-[max(1.5rem,env(safe-area-inset-bottom))] flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-4xl leading-none text-white shadow-lg shadow-emerald-300 transition active:scale-95 active:bg-emerald-600"
          >
            +
          </button>
        </div>
      </div>

      {modal && (
        <ItemModal
          key={modal.item?.id ?? 'new'}
          item={modal.item}
          onClose={closeModal}
          onSave={handleSave}
        />
      )}
    </div>
  )
}
