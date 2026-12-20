import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchCloudGroup, isCloudEnabled, subscribeCloudGroup } from '../utils/cloud.js'
import { removeGroup, replaceGroup } from '../utils/groups.js'

/**
 * 雲端群組同步：
 * - 訂閱本機所有雲端群組的即時變動通知，收到後重新讀取
 * - 回到 App（切回分頁、手機解鎖）時重新讀取，補上離線期間的變動
 * - 提供 sync()：本機先更新畫面，再寫入雲端；失敗時重新載入雲端資料
 */
export function useCloudSync(data, setData) {
  const [notice, setNotice] = useState(null) // { tone: 'error' | 'info', text }
  const dataRef = useRef(data)
  useEffect(() => {
    dataRef.current = data
  }, [data])

  const refresh = useCallback(
    async (groupId, inviteCode) => {
      try {
        const fresh = await fetchCloudGroup(inviteCode)
        if (fresh) {
          setData((d) => replaceGroup(d, fresh))
          return
        }
        // 雲端已找不到：被其他成員刪除。若本機還有此群組就移除並提示
        const local = dataRef.current.groups.find((g) => g.id === groupId)
        if (local) {
          setData((d) => removeGroup(d, groupId))
          setNotice({ tone: 'info', text: `「${local.name}」已被其他成員刪除，已從清單移除。` })
        }
      } catch {
        setNotice({ tone: 'error', text: '無法連線到雲端，目前顯示的是上次同步的資料。' })
      }
    },
    [setData],
  )

  // 只有雲端群組的 id 或邀請碼改變時才重新訂閱
  const cloudKey = JSON.stringify(data.groups.filter((g) => g.cloud).map((g) => [g.id, g.inviteCode]))
  const cloudGroups = useMemo(() => JSON.parse(cloudKey), [cloudKey])

  useEffect(() => {
    if (!isCloudEnabled || cloudGroups.length === 0) return undefined
    const unsubscribes = cloudGroups.map(([id, code]) => subscribeCloudGroup(id, () => refresh(id, code)))

    const onVisible = () => {
      if (document.visibilityState === 'visible') cloudGroups.forEach(([id, code]) => refresh(id, code))
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      unsubscribes.forEach((unsubscribe) => unsubscribe())
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [cloudGroups, refresh])

  /** 對雲端群組執行寫入；本機群組不做任何事 */
  const sync = useCallback(
    (group, operation) => {
      if (!group?.cloud) return
      operation(group.inviteCode).catch(() => {
        setNotice({ tone: 'error', text: '同步失敗，已重新載入雲端上的最新資料。' })
        refresh(group.id, group.inviteCode)
      })
    },
    [refresh],
  )

  const clearNotice = useCallback(() => setNotice(null), [])

  return { notice, clearNotice, sync }
}
