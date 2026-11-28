export default function AlertBanner({ expiredCount, urgentCount }) {
  if (expiredCount === 0 && urgentCount === 0) return null

  const hasExpired = expiredCount > 0

  return (
    <div
      role="alert"
      className={`mx-4 mt-3 flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${
        hasExpired ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-orange-50 text-orange-700 ring-orange-200'
      }`}
    >
      <span className="text-2xl" aria-hidden="true">
        {hasExpired ? '🚨' : '⏰'}
      </span>
      <div className="text-sm leading-snug">
        <p className="font-bold">效期提醒</p>
        <p>
          {hasExpired && (
            <>
              <span className="font-bold text-red-600">{expiredCount}</span> 項已過期
            </>
          )}
          {hasExpired && urgentCount > 0 && '、'}
          {urgentCount > 0 && (
            <>
              <span className="font-bold text-orange-600">{urgentCount}</span> 項 3 天內到期
            </>
          )}
          ，請盡快處理！
        </p>
      </div>
    </div>
  )
}
