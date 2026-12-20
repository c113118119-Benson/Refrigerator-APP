// 冰箱群組的資料操作（純函式：傳入舊資料，回傳新資料，不直接修改原物件）
import {
  DEMO_GROUP_ID,
  PERSONAL_GROUP_ID,
  SHARED_OWNER,
  createDemoGroup,
  createId,
  createInviteCode,
  normalizeInviteCode,
} from './storage.js'

export const MAX_GROUP_NAME = 20
export const MAX_MEMBER_NAME = 12

export function getActiveGroup(data) {
  return data.groups.find((g) => g.id === data.activeGroupId) ?? data.groups[0]
}

/** 成員 2 人以上才算多人群組，才需要標示放入者 */
export const isMultiMember = (group) => group.members.length > 1

export function updateGroup(data, groupId, fn) {
  return { ...data, groups: data.groups.map((g) => (g.id === groupId ? fn(g) : g)) }
}

export function switchGroup(data, groupId) {
  return data.groups.some((g) => g.id === groupId) ? { ...data, activeGroupId: groupId } : data
}

/** 檢查成員名稱，回傳錯誤訊息；沒問題回傳 null */
export function validateMemberName(name, members = []) {
  if (!name) return '請輸入成員名稱'
  if (name.length > MAX_MEMBER_NAME) return `成員名稱最多 ${MAX_MEMBER_NAME} 個字`
  if (name === SHARED_OWNER) return `「${SHARED_OWNER}」是保留字，請換一個名稱`
  if (members.includes(name)) return '這位成員已在群組中'
  return null
}

/** 把「雨承、智偉, 紹評」拆成成員陣列：支援頓號、逗號、空白、換行，並去除重複與不合法名稱 */
export function parseMemberNames(text) {
  const names = []
  for (const raw of String(text ?? '').split(/[,，、;；\s]+/)) {
    const name = raw.trim()
    if (name && !validateMemberName(name, names)) names.push(name)
  }
  return names
}

/** 建立新群組並切換過去；沒有輸入成員時預設為「我」 */
export function createGroup(data, { name, members }) {
  const group = {
    id: createId(),
    name,
    inviteCode: createInviteCode(data.groups.map((g) => g.inviteCode)),
    members: members.length > 0 ? members : ['我'],
    items: [],
  }
  return { data: { ...data, groups: [...data.groups, group], activeGroupId: group.id }, group }
}

/**
 * 以邀請碼加入群組（純前端模擬）。
 * status：invalid（格式錯誤）、already（已在該群組）、joined（找到對應群組並切換）、demo（任意 6 碼 → 加入範例共用冰箱）
 */
export function joinGroup(data, code) {
  const normalized = normalizeInviteCode(code)
  if (normalized.length !== 6) return { data, status: 'invalid' }

  const target = data.groups.find((g) => normalizeInviteCode(g.inviteCode) === normalized)
  if (target) {
    return {
      data: switchGroup(data, target.id),
      status: target.id === data.activeGroupId ? 'already' : 'joined',
      group: target,
    }
  }

  // 沒有對應的代碼：展示用，加入範例「室友共用」冰箱（若已被刪除則重新建立）
  let next = data
  let demo = data.groups.find((g) => g.id === DEMO_GROUP_ID)
  if (!demo) {
    demo = createDemoGroup()
    next = { ...data, groups: [...data.groups, demo] }
  }
  return { data: switchGroup(next, demo.id), status: 'demo', group: demo }
}

export function addMember(data, groupId, name) {
  return updateGroup(data, groupId, (g) => ({ ...g, members: [...g.members, name] }))
}

/** 個人冰箱是基本群組，不能退出或刪除，確保至少保留一個群組 */
export const canRemoveGroup = (group) => group.id !== PERSONAL_GROUP_ID

/**
 * 退出或刪除群組：從這台裝置移除該群組與其物品。
 * 若移除的是目前群組，切換回個人冰箱。
 */
export function removeGroup(data, groupId) {
  const target = data.groups.find((g) => g.id === groupId)
  if (!target || !canRemoveGroup(target)) return data
  const groups = data.groups.filter((g) => g.id !== groupId)
  const activeGroupId = data.activeGroupId === groupId ? PERSONAL_GROUP_ID : data.activeGroupId
  return { ...data, groups, activeGroupId: groups.some((g) => g.id === activeGroupId) ? activeGroupId : groups[0].id }
}

/** 移除成員；不刪除他放入的物品，物品卡片仍會顯示原本的放入者 */
export function removeMember(data, groupId, name) {
  return updateGroup(data, groupId, (g) => ({ ...g, members: g.members.filter((m) => m !== name) }))
}
