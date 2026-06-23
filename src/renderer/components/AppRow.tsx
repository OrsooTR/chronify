import type { AppUsage, Category } from '@shared/types'
import { formatDuration, relativeTime } from '@shared/format'
import { AppIcon, Badge } from './ui'
import { useStore } from '../store/useStore'

export function AppRow({
  usage,
  max,
  now
}: {
  usage: AppUsage
  max: number
  now: number
}): JSX.Element {
  const navigate = useStore((s) => s.navigate)
  const categories = useStore((s) => s.categories)
  const cat: Category | undefined = categories.find((c) => c.id === usage.app.category_id)
  const pct = max > 0 ? Math.round((usage.total_sec / max) * 100) : 0

  return (
    <button
      onClick={() => navigate({ name: 'app', appId: usage.app.id })}
      className="group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-surface-2"
    >
      <AppIcon name={usage.app.display_name} isGame={!!usage.app.is_game} icon={usage.app.icon} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{usage.app.display_name}</span>
          {cat && <Badge color={cat.color}>{cat.label}</Badge>}
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${Math.max(pct, 2)}%` }}
          />
        </div>
      </div>
      <div className="flex w-28 shrink-0 flex-col items-end">
        <span className="text-sm font-semibold tabular-nums">{formatDuration(usage.total_sec)}</span>
        <span className="text-[11px] text-muted">
          {usage.sessions} sess · {relativeTime(usage.last_used, now)}
        </span>
      </div>
    </button>
  )
}
