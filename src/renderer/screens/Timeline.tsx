import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import type { TimelineBlock } from '@shared/types'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatClock, formatDuration } from '@shared/format'
import { Card, Button, Spinner, EmptyState, AppIcon, Badge } from '../components/ui'
import { SessionModal } from '../components/SessionModal'
import { useStore } from '../store/useStore'

function localDayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const DAY_START_HOUR = 0
const HOURS = 24

export function Timeline(): JSX.Element {
  const [offset, setOffset] = useState(0) // days back from today
  const [openSession, setOpenSession] = useState<number | null>(null)
  const categories = useStore((s) => s.categories)
  const date = new Date()
  date.setDate(date.getDate() - offset)
  const dayKey = localDayKey(date)

  const { data, loading } = useAsync<TimelineBlock[]>(() => api.getTimeline(dayKey), [dayKey])

  const dayStart = new Date(date)
  dayStart.setHours(DAY_START_HOUR, 0, 0, 0)
  const dayStartMs = dayStart.getTime()
  const total = (data ?? []).reduce((a, b) => a + b.active_sec, 0)

  const label = date.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  })

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <AnimatePresence>
        {openSession != null && (
          <SessionModal sessionId={openSession} onClose={() => setOpenSession(null)} />
        )}
      </AnimatePresence>
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold capitalize tracking-tight">{label}</h1>
          <p className="text-sm text-muted">
            {formatDuration(total)} di utilizzo · {(data ?? []).length} blocchi
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setOffset(offset + 1)}>← Prec</Button>
          <Button onClick={() => setOffset(0)} disabled={offset === 0}>
            Oggi
          </Button>
          <Button onClick={() => setOffset(Math.max(0, offset - 1))} disabled={offset === 0}>
            Succ →
          </Button>
        </div>
      </header>

      {loading ? (
        <Spinner />
      ) : !data || data.length === 0 ? (
        <Card>
          <EmptyState icon="🗓️" title="Nessuna attività in questo giorno" />
        </Card>
      ) : (
        <>
          <Card>
            <div className="relative h-10 w-full overflow-hidden rounded-lg bg-surface-2">
              {data.map((b) => {
                const left = ((b.started_at - dayStartMs) / (HOURS * 3600_000)) * 100
                const width = (b.duration_sec / (HOURS * 3600)) * 100
                const cat = categories.find((c) => c.id === b.category_id)
                return (
                  <div
                    key={b.session_id}
                    title={`${b.app.display_name} · ${formatClock(b.started_at)}–${formatClock(b.ended_at)}`}
                    className="absolute top-0 h-full"
                    style={{
                      left: `${Math.max(0, left)}%`,
                      width: `${Math.max(0.4, width)}%`,
                      background: cat?.color ?? 'var(--pt-accent)',
                      opacity: 0.85
                    }}
                  />
                )
              })}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-muted">
              {[0, 6, 12, 18, 24].map((h) => (
                <span key={h}>{String(h).padStart(2, '0')}:00</span>
              ))}
            </div>
          </Card>

          <div className="space-y-2">
            {data.map((b) => {
              const cat = categories.find((c) => c.id === b.category_id)
              return (
                <Card
                  key={b.session_id}
                  onClick={() => setOpenSession(b.session_id)}
                  className="flex items-center gap-4 py-3"
                >
                  <div className="w-24 shrink-0 text-right">
                    <div className="text-sm font-medium tabular-nums">
                      {formatClock(b.started_at)}
                    </div>
                    <div className="text-[11px] text-muted">{formatClock(b.ended_at)}</div>
                  </div>
                  <AppIcon name={b.app.display_name} isGame={!!b.app.is_game} icon={b.app.icon} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{b.app.display_name}</span>
                      {cat && <Badge color={cat.color}>{cat.label}</Badge>}
                    </div>
                    {b.title && <div className="truncate text-xs text-muted">{b.title}</div>}
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums">
                      {formatDuration(b.active_sec)}
                    </div>
                    {b.idle_sec > 0 && (
                      <div className="text-[11px] text-muted">{formatDuration(b.idle_sec)} idle</div>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
