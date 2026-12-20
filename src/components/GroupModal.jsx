import { useCallback, useEffect, useState } from 'react'
import { copyText } from '../utils/clipboard.js'
import {
  MAX_GROUP_NAME,
  canRemoveGroup,
  isMultiMember,
  isValidInviteCode,
  parseMemberNames,
  validateMemberName,
} from '../utils/groups.js'
import ConfirmDialog from './ConfirmDialog.jsx'

const TABS = [
  { key: 'members', label: '成員管理' },
  { key: 'create', label: '建立新群組' },
  { key: 'join', label: '加入群組' },
  { key: 'leave', label: '退出／刪除' },
]

const inputClass =
  'w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-800 outline-none focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-100'
const primaryButton =
  'shrink-0 rounded-xl bg-emerald-500 px-4 py-2.5 font-semibold text-white shadow-sm shadow-emerald-200 active:bg-emerald-600'

function CopyButton({ text }) {
  const [state, setState] = useState('idle') // idle | copied | failed

  useEffect(() => {
    if (state === 'idle') return undefined
    const timer = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [state])

  return (
    <button
      type="button"
      onClick={async () => setState((await copyText(text)) ? 'copied' : 'failed')}
      className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 transition-colors ${
        state === 'copied'
          ? 'bg-emerald-500 text-white ring-emerald-500'
          : 'bg-white text-emerald-600 ring-emerald-200 active:bg-emerald-50'
      }`}
    >
      {state === 'copied' ? '✓ 已複製' : state === 'failed' ? '複製失敗，請手動複製' : '📋 複製邀請碼'}
    </button>
  )
}

function InviteCodeBox({ code }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-100">
      <div>
        <p className="text-xs text-emerald-700">邀請碼</p>
        <p className="font-mono text-xl font-bold tracking-widest text-emerald-800 select-all">{code}</p>
      </div>
      <CopyButton text={code} />
    </div>
  )
}

function Message({ tone, children }) {
  const tones = {
    success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    info: 'bg-sky-50 text-sky-700 ring-sky-200',
    error: 'bg-red-50 text-red-700 ring-red-200',
  }
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-3 py-2 text-sm font-medium ring-1 ${tones[tone]}`}>
      {children}
    </p>
  )
}

function MembersTab({ group, onAddMember, onRemoveMember }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const canRemove = group.members.length > 1

  const handleAdd = (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    const err = validateMemberName(trimmed, group.members)
    if (err) {
      setError(err)
      return
    }
    onAddMember(trimmed)
    setName('')
    setError('')
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-semibold text-slate-700">目前群組：{group.name}</p>
        <InviteCodeBox code={group.inviteCode} />
        <p className="mt-1.5 text-xs text-slate-400">
          {group.cloud
            ? '☁️ 雲端群組：把邀請碼傳給室友，對方在自己的手機「加入群組」輸入即可即時共用。'
            : '此群組只存在這台裝置，其他手機無法用邀請碼加入。'}
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold text-slate-700">成員（{group.members.length} 人）</p>
        <ul className="flex flex-wrap gap-2">
          {group.members.map((m) => (
            <li key={m} className="flex items-center gap-1 rounded-full bg-violet-50 py-1 pr-1 pl-3 text-sm font-medium text-violet-700 ring-1 ring-violet-200">
              👤 {m}
              <button
                type="button"
                onClick={() => onRemoveMember(m)}
                disabled={!canRemove}
                aria-label={`移除成員 ${m}`}
                title={canRemove ? `移除 ${m}` : '群組至少要保留 1 位成員'}
                className="flex h-6 w-6 items-center justify-center rounded-full text-violet-400 active:bg-violet-100 disabled:opacity-30"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-xs text-slate-400">
          {isMultiMember(group)
            ? '多人群組：新增物品時可選擇放入者。移除成員不會刪除他放入的物品。'
            : '目前只有 1 位成員，不會顯示放入者。新增成員後即變為多人群組。'}
        </p>
      </div>

      <form onSubmit={handleAdd} noValidate>
        <label htmlFor="g-member" className="mb-1.5 block text-sm font-semibold text-slate-700">
          新增成員
        </label>
        <div className="flex gap-2">
          <input
            id="g-member"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="成員名稱"
            maxLength={20}
            className={inputClass}
          />
          <button type="submit" className={primaryButton}>
            新增
          </button>
        </div>
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
      </form>
    </div>
  )
}

function CreateTab({ onCreate }) {
  const [name, setName] = useState('')
  const [membersText, setMembersText] = useState('')
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null) // { group, cloud }
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    const trimmed = name.trim()
    if (!trimmed) {
      setError('請輸入群組名稱')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      setCreated(await onCreate({ name: trimmed, members: parseMemberNames(membersText) }))
      setName('')
      setMembersText('')
    } catch {
      setError('建立失敗，請確認網路連線後再試一次')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="g-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
            群組名稱
          </label>
          <input
            id="g-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：402 室友冰箱"
            maxLength={MAX_GROUP_NAME}
            className={inputClass}
          />
          {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
        </div>
        <div>
          <label htmlFor="g-members" className="mb-1.5 block text-sm font-semibold text-slate-700">
            初始成員
          </label>
          <input
            id="g-members"
            type="text"
            value={membersText}
            onChange={(e) => setMembersText(e.target.value)}
            placeholder="例如：雨承、智偉、紹評"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-slate-400">以頓號、逗號或空白分隔；不填則只有「我」一位成員。</p>
        </div>
        <button type="submit" disabled={submitting} className={`${primaryButton} w-full disabled:bg-slate-300 disabled:shadow-none`}>
          {submitting ? '建立中...' : '建立群組'}
        </button>
      </form>

      {created && (
        <div className="space-y-2">
          <Message tone="success">
            {created.cloud ? '☁️ 已在雲端建立' : '已建立'}「{created.group.name}」（{created.group.members.length}{' '}
            人），並切換到此群組。
          </Message>
          {!created.cloud && <Message tone="info">尚未設定 Supabase，此群組只存在這台裝置。</Message>}
          <InviteCodeBox code={created.group.inviteCode} />
        </div>
      )}
    </div>
  )
}

function JoinTab({ onJoin }) {
  const [code, setCode] = useState('')
  const [message, setMessage] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    if (!isValidInviteCode(code)) {
      setMessage({ tone: 'error', text: '邀請碼需為 6 碼英文或數字，例如 FRG-8K2' })
      return
    }
    setSubmitting(true)
    setMessage(null)
    try {
      const result = await onJoin(code)
      const name = result.group?.name
      const messages = {
        invalid: { tone: 'error', text: '邀請碼需為 6 碼英文或數字，例如 FRG-8K2' },
        already: { tone: 'info', text: `你已經在「${name}」群組中` },
        joined: { tone: 'success', text: `已加入並切換到「${name}」${result.group?.cloud ? '（☁️ 雲端即時同步）' : ''}` },
        notFound: { tone: 'error', text: '查無此邀請碼，請確認代碼是否正確。' },
        notConfigured: { tone: 'error', text: '尚未設定 Supabase，無法加入其他手機建立的群組。' },
      }
      setMessage(messages[result.status])
      if (result.status === 'joined' || result.status === 'already') setCode('')
    } catch {
      setMessage({ tone: 'error', text: '無法連線到雲端，請確認網路連線後再試一次。' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="g-code" className="mb-1.5 block text-sm font-semibold text-slate-700">
          輸入邀請碼
        </label>
        <div className="flex gap-2">
          <input
            id="g-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="例如 FRG-8K2"
            maxLength={10}
            autoCapitalize="characters"
            autoComplete="off"
            className={`${inputClass} font-mono tracking-widest`}
          />
          <button type="submit" disabled={submitting} className={`${primaryButton} disabled:bg-slate-300 disabled:shadow-none`}>
            {submitting ? '查詢中' : '加入'}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          輸入室友分享的邀請碼，即可載入雲端群組並即時同步。範例群組「室友共用」的代碼為 FRG-8K2（僅存本機）。
        </p>
      </div>
      {message && <Message tone={message.tone}>{message.text}</Message>}
    </form>
  )
}

const REMOVE_ACTIONS = {
  leave: {
    button: '🚪 退出群組',
    buttonClass: 'bg-white text-red-600 ring-1 ring-red-200 active:bg-red-50',
    description: (cloud) =>
      cloud
        ? '只從這台裝置移除，其他成員與雲端資料不受影響，之後可再用邀請碼加入。'
        : '從這台裝置移除此群組。',
    title: (name) => `確定要退出「${name}」嗎？`,
    confirmLabel: '確定退出',
    done: (name) => `已退出「${name}」，並切換回個人冰箱。`,
  },
  delete: {
    button: '🗑️ 刪除群組',
    buttonClass: 'bg-red-500 text-white shadow-sm shadow-red-200 active:bg-red-600',
    description: (cloud) =>
      cloud
        ? '從雲端永久刪除此群組與所有物品，所有成員都會看不到，無法復原。'
        : '永久刪除此群組與裡面所有物品，無法復原。',
    title: (name) => `確定要刪除「${name}」嗎？`,
    confirmLabel: '確定刪除',
    done: (name) => `已刪除「${name}」，並切換回個人冰箱。`,
  },
}

function LeaveTab({ group, onRemoveGroup }) {
  const [pending, setPending] = useState(null) // 等待確認的動作：leave | delete
  const [doneMessage, setDoneMessage] = useState('')
  const removable = canRemoveGroup(group)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const closeConfirm = useCallback(() => setPending(null), [])

  const handleConfirm = async () => {
    if (busy) return
    const action = REMOVE_ACTIONS[pending]
    const name = group.name
    setBusy(true)
    setError('')
    try {
      await onRemoveGroup(group.id, pending)
      setDoneMessage(action.done(name))
    } catch {
      setError('刪除失敗，請確認網路連線後再試一次。群組資料未被刪除。')
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  return (
    <div className="space-y-4">
      {doneMessage && <Message tone="success">{doneMessage}</Message>}
      {error && <Message tone="error">{error}</Message>}

      <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-100">
        <p className="text-xs text-slate-400">目前群組</p>
        <p className="font-semibold text-slate-700">
          {group.name}
          <span className="ml-2 text-sm font-normal text-slate-500">
            {group.members.length} 位成員・{group.items.length} 項物品
          </span>
        </p>
      </div>

      {removable ? (
        Object.entries(REMOVE_ACTIONS).map(([key, action]) => (
          <div key={key}>
            <button
              type="button"
              onClick={() => setPending(key)}
              className={`w-full rounded-xl py-3 font-semibold ${action.buttonClass}`}
            >
              {action.button}
            </button>
            <p className="mt-1 text-xs text-slate-400">{action.description(group.cloud)}</p>
          </div>
        ))
      ) : (
        <Message tone="info">「個人冰箱」是基本群組，無法退出或刪除。如要退出其他群組，請關閉此視窗，從主畫面的群組選單切換過去後再操作。</Message>
      )}

      {pending && (
        <ConfirmDialog
          title={REMOVE_ACTIONS[pending].title(group.name)}
          confirmLabel={busy ? '處理中...' : REMOVE_ACTIONS[pending].confirmLabel}
          busy={busy}
          onConfirm={handleConfirm}
          onCancel={closeConfirm}
          message={
            <>
              {group.items.length > 0 && (
                <p>
                  群組內的 <span className="font-bold text-red-600">{group.items.length} 項物品</span>
                  {pending === 'delete' && group.cloud ? '會從雲端刪除，所有成員都會看不到。' : '會從這台裝置移除。'}
                </p>
              )}
              <p>{pending === 'delete' ? '刪除後無法復原。' : `之後可用邀請碼 ${group.inviteCode} 重新加入。`}</p>
            </>
          }
        />
      )}
    </div>
  )
}

export default function GroupModal({ group, onClose, onCreate, onJoin, onAddMember, onRemoveMember, onRemoveGroup }) {
  const [tab, setTab] = useState('members')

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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby="group-modal-title">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />

      <div className="relative flex max-h-[90vh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id="group-modal-title" className="text-lg font-bold text-slate-800">
            👥 群組管理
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

        <div className="flex gap-1 border-b border-slate-100 px-5 py-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                tab === t.key ? 'bg-emerald-500 text-white' : 'text-slate-500 active:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {tab === 'members' && (
            <MembersTab key={group.id} group={group} onAddMember={onAddMember} onRemoveMember={onRemoveMember} />
          )}
          {tab === 'create' && <CreateTab onCreate={onCreate} />}
          {tab === 'join' && <JoinTab onJoin={onJoin} />}
          {tab === 'leave' && <LeaveTab group={group} onRemoveGroup={onRemoveGroup} />}
        </div>
      </div>
    </div>
  )
}
