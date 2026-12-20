// 雲端群組：呼叫 supabase/schema.sql 中定義的 RPC 函式，並訂閱即時變動通知
import { isCloudEnabled, supabase } from '../lib/supabase.js'

export { isCloudEnabled }

export class CloudError extends Error {
  constructor(code, cause) {
    super(code)
    this.code = code // NOT_CONFIGURED | GROUP_NOT_FOUND | NETWORK
    this.cause = cause
  }
}

function client() {
  if (!supabase) throw new CloudError('NOT_CONFIGURED')
  return supabase
}

async function rpc(fn, args) {
  const { data, error } = await client().rpc(fn, args)
  if (error) {
    throw new CloudError(error.message?.includes('GROUP_NOT_FOUND') ? 'GROUP_NOT_FOUND' : 'NETWORK', error)
  }
  return data
}

// ===== 資料格式轉換：資料庫 snake_case ↔ 前端 camelCase =====

function fromRowItem(row) {
  const item = {
    id: row.id,
    name: row.name,
    category: row.category,
    storage: row.storage,
    quantity: row.quantity,
    expiryDate: row.expiry_date,
    note: row.note ?? '',
  }
  if (row.owner) item.owner = row.owner
  return item
}

function toRowItem(item) {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    storage: item.storage,
    quantity: item.quantity,
    expiry_date: item.expiryDate,
    note: item.note ?? '',
    owner: item.owner ?? null,
  }
}

/** 資料庫回傳的群組 → 前端群組物件（cloud: true 代表需要同步） */
function fromRowGroup(row) {
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
    members: row.members ?? [],
    items: (row.items ?? []).map(fromRowItem),
    cloud: true,
  }
}

// ===== 群組 =====

export async function createCloudGroup({ name, members }) {
  return fromRowGroup(await rpc('create_group', { p_name: name, p_members: members }))
}

/** 以邀請碼讀取群組；找不到回傳 null */
export async function fetchCloudGroup(inviteCode) {
  const row = await rpc('get_group', { p_code: inviteCode })
  return row ? fromRowGroup(row) : null
}

export const deleteCloudGroup = (code) => rpc('delete_group', { p_code: code })
export const addCloudMember = (code, name) => rpc('add_member', { p_code: code, p_name: name })
export const removeCloudMember = (code, name) => rpc('remove_member', { p_code: code, p_name: name })

// ===== 物品 =====

export const upsertCloudItem = (code, item) => rpc('upsert_item', { p_code: code, p_item: toRowItem(item) })
export const deleteCloudItem = (code, itemId) => rpc('delete_item', { p_code: code, p_item_id: itemId })
export const changeCloudQuantity = (code, itemId, delta) =>
  rpc('change_item_quantity', { p_code: code, p_item_id: itemId, p_delta: delta })

// ===== 即時同步 =====

const REFRESH_DELAY = 300 // 短時間內多筆變動合併成一次重新讀取

/**
 * 訂閱群組的變動通知（由資料庫觸發器廣播）。
 * 連線成功時也會呼叫 onChange，補上離線期間錯過的變動。
 * @returns {() => void} 取消訂閱
 */
export function subscribeCloudGroup(groupId, onChange) {
  if (!supabase) return () => {}
  let timer = null
  const trigger = () => {
    clearTimeout(timer)
    timer = setTimeout(onChange, REFRESH_DELAY)
  }

  const channel = supabase
    .channel(`fridge-group-${groupId}`, { config: { private: false } })
    .on('broadcast', { event: 'changed' }, trigger)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') trigger()
    })

  return () => {
    clearTimeout(timer)
    supabase.removeChannel(channel)
  }
}
