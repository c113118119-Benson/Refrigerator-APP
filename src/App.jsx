import { useCallback, useEffect, useMemo, useState } from 'react'
import AlertBanner from './components/AlertBanner.jsx'
import CategoryTabs from './components/CategoryTabs.jsx'
import GroupModal from './components/GroupModal.jsx'
import ItemCard from './components/ItemCard.jsx'
import ItemModal from './components/ItemModal.jsx'
import { FILTERS } from './utils/constants.js'
import { daysUntil } from './utils/date.js'
import { useCloudSync } from './hooks/useCloudSync.js'
import {
  addCloudMember,
  changeCloudQuantity,
  createCloudGroup,
  deleteCloudGroup,
  deleteCloudItem,
  fetchCloudGroup,
  isCloudEnabled,
  removeCloudMember,
  upsertCloudItem,
} from './utils/cloud.js'
import {
  addGroup,
  addMember,
  createGroup,
  getActiveGroup,
  isMultiMember,
  joinGroup,
  removeGroup,
  removeMember,
  switchGroup,
  updateGroup,
} from './utils/groups.js'
import { createId, loadData, saveData } from './utils/storage.js'

export default function App() {
  // { version, activeGroupId, groups }：每個群組各自有成員與物品清單
  const [data, setData] = useState(loadData)
  const [filter, setFilter] = useState('全部')
  // null＝關閉；{ item: null }＝新增；{ item }＝編輯
  const [modal, setModal] = useState(null)
  const [groupModalOpen, setGroupModalOpen] = useState(false)

  useEffect(() => {
    saveData(data)
  }, [data])

  const activeGroup = getActiveGroup(data)
  const items = activeGroup.items
  const showOwner = isMultiMember(activeGroup)
  const { notice, clearNotice, sync } = useCloudSync(data, setData)

  // 只更新目前群組的物品，其他群組不受影響
  const setItems = useCallback(
    (updater) => setData((d) => updateGroup(d, d.activeGroupId, (g) => ({ ...g, items: updater(g.items) }))),
    [],
  )

  const handleSwitchGroup = (groupId) => {
    setData((d) => switchGroup(d, groupId))
    setFilter('全部')
  }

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

  // 以下操作都是先更新本機畫面；若目前是雲端群組，再同步寫入 Supabase
  const removeItem = (id) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
    sync(activeGroup, (code) => deleteCloudItem(code, id))
  }

  const changeQuantity = (id, delta) => {
    setItems((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0), // 減到 0 自動刪除
    )
    // 雲端在資料庫端加減，多人同時操作不會互相覆蓋
    sync(activeGroup, (code) => changeCloudQuantity(code, id, delta))
  }

  const handleSave = (formData) => {
    if (modal?.item) {
      const updated = { ...modal.item, ...formData }
      setItems((prev) => prev.map((i) => (i.id === modal.item.id ? { ...i, ...formData } : i)))
      sync(activeGroup, (code) => upsertCloudItem(code, updated))
    } else {
      const created = { ...formData, id: createId() }
      setItems((prev) => [...prev, created])
      sync(activeGroup, (code) => upsertCloudItem(code, created))
    }
    setModal(null)
  }

  const closeModal = useCallback(() => setModal(null), [])
  const closeGroupModal = useCallback(() => setGroupModalOpen(false), [])

  // ===== 群組管理（結果需要回傳給視窗顯示） =====

  /** 已設定 Supabase 時建立雲端群組；未設定時退回只存在本機的群組 */
  const handleCreateGroup = async (input) => {
    if (!isCloudEnabled) {
      const result = createGroup(data, input)
      setData(result.data)
      setFilter('全部')
      return { group: result.group, cloud: false }
    }
    const group = await createCloudGroup(input)
    setData((d) => addGroup(d, group))
    setFilter('全部')
    return { group, cloud: true }
  }

  /** 先找本機已加入的群組，找不到再查詢雲端 */
  const handleJoinGroup = async (code) => {
    const local = joinGroup(data, code)
    if (local.status !== 'notFound') {
      if (local.data !== data) {
        setData(local.data)
        setFilter('全部')
      }
      return local
    }
    if (!isCloudEnabled) return { status: 'notConfigured' }

    const group = await fetchCloudGroup(code)
    if (!group) return { status: 'notFound' }
    setData((d) => addGroup(d, group))
    setFilter('全部')
    return { status: 'joined', group }
  }

  const handleAddMember = (name) => {
    setData((d) => addMember(d, d.activeGroupId, name))
    sync(activeGroup, (code) => addCloudMember(code, name))
  }

  const handleRemoveMember = (name) => {
    setData((d) => removeMember(d, d.activeGroupId, name))
    sync(activeGroup, (code) => removeCloudMember(code, name))
  }

  /** leave＝只從這台裝置移除；delete＝雲端群組會從資料庫刪除（所有成員都看不到） */
  const handleRemoveGroup = async (groupId, mode) => {
    const group = data.groups.find((g) => g.id === groupId)
    if (mode === 'delete' && group?.cloud) await deleteCloudGroup(group.inviteCode)
    setData((d) => removeGroup(d, groupId))
    setFilter('全部')
  }

  return (
    <div className="min-h-screen bg-slate-200">
      <div className="relative mx-auto min-h-screen max-w-[430px] bg-slate-50 shadow-xl">
        <header className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur">
          <div className="flex items-center gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <span className="text-2xl" aria-hidden="true">🧊</span>
            <div>
              <h1 className="text-xl font-bold tracking-wide text-slate-800">冰箱效期管家</h1>
              <p className="text-xs text-slate-400">
                共 {items.length} 項物品・依到期日排序
                {activeGroup.cloud && <span className="ml-1 text-sky-500">・☁️ 雲端即時同步</span>}
              </p>
            </div>
          </div>

          {/* 冰箱群組切換列 */}
          <div className="mt-3 flex items-center gap-2 px-4">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">切換冰箱群組</span>
              <select
                value={activeGroup.id}
                onChange={(e) => handleSwitchGroup(e.target.value)}
                className="w-full appearance-none truncate rounded-xl bg-white py-2.5 pr-9 pl-3.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-emerald-300"
              >
                {data.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.cloud ? '☁️' : isMultiMember(g) ? '👥' : '🧊'} {g.name}（{g.members.length} 人）
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400" aria-hidden="true">
                ▼
              </span>
            </label>
            <button
              type="button"
              onClick={() => setGroupModalOpen(true)}
              className="shrink-0 rounded-xl bg-violet-500 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-200 active:bg-violet-600"
            >
              👥 群組管理
            </button>
          </div>
          {notice && (
            <div
              role={notice.tone === 'error' ? 'alert' : 'status'}
              className={`mx-4 mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-medium ring-1 ${
                notice.tone === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-sky-50 text-sky-700 ring-sky-200'
              }`}
            >
              <span className="flex-1">{notice.text}</span>
              <button type="button" onClick={clearNotice} aria-label="關閉提示" className="shrink-0 px-1 text-base leading-none opacity-60">
                ×
              </button>
            </div>
          )}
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
                  showOwner={showOwner}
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
          members={activeGroup.members}
          showOwner={showOwner}
          onClose={closeModal}
          onSave={handleSave}
        />
      )}

      {groupModalOpen && (
        <GroupModal
          group={activeGroup}
          onClose={closeGroupModal}
          onCreate={handleCreateGroup}
          onJoin={handleJoinGroup}
          onAddMember={handleAddMember}
          onRemoveMember={handleRemoveMember}
          onRemoveGroup={handleRemoveGroup}
        />
      )}
    </div>
  )
}
