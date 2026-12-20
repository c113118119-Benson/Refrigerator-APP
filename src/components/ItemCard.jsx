import { CATEGORY_ICONS, STORAGE_STYLES, getStatus } from '../utils/constants.js'
import { displayDate } from '../utils/date.js'
import { SHARED_OWNER } from '../utils/storage.js'

export default function ItemCard({ item, days, showOwner = false, onOpen, onChangeQuantity, onRemove }) {
  const status = getStatus(days)
  // 舊資料或個人冰箱轉成多人群組前新增的物品沒有放入者，視為共用
  const owner = item.owner || SHARED_OWNER
  const { icon, bg } = CATEGORY_ICONS[item.category] ?? CATEGORY_ICONS['其他']

  // 卡片內的按鈕不應觸發開啟編輯視窗
  const stop = (fn) => (e) => {
    e.stopPropagation()
    fn()
  }

  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            onOpen()
          }
        }}
        className="flex cursor-pointer overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100 transition active:scale-[0.99] active:bg-slate-50"
      >
        {/* 效期狀態色條 */}
        <div className={`w-1.5 shrink-0 ${status.bar}`} aria-hidden="true" />

        <div className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ${bg}`}>
            <span aria-label={item.category}>{icon}</span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate font-semibold text-slate-800">{item.name}</h3>
              {item.note && (
                <span className="shrink-0 text-xs" title="有備註" aria-label="有備註">
                  📝
                </span>
              )}
            </div>

            <div className="mt-0.5 flex items-center gap-1.5 text-xs">
              <span className={`shrink-0 rounded-md px-1.5 py-0.5 font-medium ring-1 ${STORAGE_STYLES[item.storage] ?? ''}`}>
                {item.storage}
              </span>
              {showOwner && (
                <span
                  className="max-w-[5.5rem] truncate rounded-md bg-violet-50 px-1.5 py-0.5 font-medium text-violet-600 ring-1 ring-violet-200"
                  title={`放入者：${owner}`}
                >
                  👤 {owner}
                </span>
              )}
              <span className="shrink-0 text-slate-400">{displayDate(item.expiryDate)}</span>
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className={`text-sm font-bold ${status.text}`}>{status.label}</span>

              <div className="flex items-center rounded-full bg-slate-100">
                <button
                  type="button"
                  onClick={stop(() => onChangeQuantity(-1))}
                  aria-label="數量減一"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-lg leading-none text-slate-600 active:bg-slate-200"
                >
                  −
                </button>
                <span className="min-w-6 text-center text-sm font-semibold text-slate-700">{item.quantity}</span>
                <button
                  type="button"
                  onClick={stop(() => onChangeQuantity(1))}
                  aria-label="數量加一"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-lg leading-none text-slate-600 active:bg-slate-200"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 刪除／已吃完 */}
        <button
          type="button"
          onClick={stop(onRemove)}
          aria-label={`${item.name} 已吃完，刪除`}
          className="m-2 ml-3 flex w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-rose-50 text-rose-500 ring-1 ring-rose-100 active:bg-rose-100"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            <path d="M10 11v6M14 11v6" />
          </svg>
          <span className="text-[11px] font-semibold">已吃完</span>
        </button>
      </div>
    </li>
  )
}
