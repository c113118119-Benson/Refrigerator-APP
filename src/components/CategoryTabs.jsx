import { FILTERS } from '../utils/constants.js'

export default function CategoryTabs({ value, onChange, counts }) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3" role="tablist">
      {FILTERS.map((name) => {
        const active = value === name
        return (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(name)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-200'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 active:bg-slate-100'
            }`}
          >
            {name}
            <span
              className={`rounded-full px-1.5 text-xs ${active ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}
            >
              {counts[name] ?? 0}
            </span>
          </button>
        )
      })}
    </div>
  )
}
