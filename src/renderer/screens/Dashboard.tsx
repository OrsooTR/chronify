import { useEffect, useState } from 'react'
import type { DashboardData } from '@shared/types'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDuration, formatHoursMinutes, relativeTime } from '@shared/format'
import { Card, SectionTitle, Spinner, Trend, EmptyState, AppIcon, Badge } from '../components/ui'
import { AppRow } from '../components/AppRow'
import { HourlyChart } from '../components/charts'
import { useStore } from '../store/useStore'
import { useCountUp } from '../lib/useCountUp'

function trendDelta(cur: number, prev: number): number | null {
  return prev > 0 ? (cur - prev) / prev : null
}

function BigStat({
  label,
  sec,
  prevSec,
  primary
}: {
  label: string
  sec: number
  prevSec?: number
  primary?: boolean
}): JSX.Element {
  const animated = useCountUp(sec)
  return (
    <Card className={primary ? 'bg-accent-soft' : undefined}>
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 flex items-end gap-2">
        <span className="text-3xl font-semibold tabular-nums">{formatHoursMinutes(animated)}</span>
        {prevSec !== undefined && <Trend delta={trendDelta(sec, prevSec)} />}
      </div>
      <div className="mt-0.5 text-xs text-muted">{formatDuration(sec)}</div>
    </Card>
  )
}

function CurrentSession({ data }: { data: DashboardData }): JSX.Element | null {
  const c = data.current
  const categories = useStore((s) => s.categories)
  if (!c) return null
  const cat = categories.find((cat) => cat.id === c.app.category_id)
  return (
    <Card className="flex items-center gap-4 border-accent/40">
      <AppIcon name={c.app.display_name} isGame={!!c.app.is_game} icon={c.app.icon} size={48} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="live-dot h-2 w-2 rounded-full bg-positive" />
          <span className="text-xs font-medium uppercase tracking-wide text-muted">
            {c.is_idle ? 'Inattivo' : 'Sessione in corso'}
          </span>
          {cat && <Badge color={cat.color}>{cat.label}</Badge>}
        </div>
        <div className="mt-0.5 truncate text-lg font-semibold">{c.app.display_name}</div>
        {c.title && <div className="truncate text-xs text-muted">{c.title}</div>}
      </div>
      <div className="text-right">
        <div className="text-2xl font-semibold tabular-nums">{formatDuration(c.active_sec)}</div>
        <div className="text-xs text-muted">attivo · {formatDuration(c.idle_sec)} idle</div>
      </div>
    </Card>
  )
}

export function Dashboard(): JSX.Element {
  const { data: initial, loading } = useAsync<DashboardData>(() => api.getDashboard(), [])
  const [live, setLive] = useState<DashboardData | null>(null)
  const now = Date.now()

  useEffect(() => {
    const off = api.onTick((d) => setLive(d))
    return off
  }, [])

  const data = live ?? initial
  if (loading && !data) return <Spinner />
  if (!data) return <EmptyState title="Nessun dato ancora" />

  const t = data.totals
  const empty = t.allTime === 0 && !data.current
  const topMax = Math.max(1, ...data.topAppsWeek.map((a) => a.total_sec))
  const recentMax = Math.max(1, ...data.recentApps.map((a) => a.total_sec))

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Ciao 👋</h1>
          <p className="text-sm text-muted">Ecco il tuo tempo al PC in tempo reale.</p>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wide text-muted">Totale di sempre</div>
          <div className="text-xl font-semibold tabular-nums">{formatDuration(t.allTime)}</div>
        </div>
      </header>

      {empty ? (
        <Card>
          <EmptyState
            icon="🟢"
            title="Tracking avviato"
            body="Chronify sta già registrando. Usa il PC come al solito: tra poco vedrai qui le tue statistiche, la timeline e i recap."
          />
        </Card>
      ) : (
        <>
          {data.current && <CurrentSession data={data} />}

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <BigStat label="Oggi" sec={t.today} prevSec={t.yesterday} primary />
            <BigStat label="Ieri" sec={t.yesterday} />
            <BigStat label="Settimana" sec={t.week} prevSec={t.lastWeek} />
            <BigStat label="Mese" sec={t.month} prevSec={t.lastMonth} />
            <BigStat label="Anno" sec={t.year} prevSec={t.lastYear} />
            <BigStat label="Totale" sec={t.allTime} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <SectionTitle>Top app · questa settimana</SectionTitle>
              {data.topAppsWeek.length === 0 ? (
                <EmptyState title="Niente questa settimana" />
              ) : (
                <div className="space-y-1">
                  {data.topAppsWeek.map((u) => (
                    <AppRow key={u.app.id} usage={u} max={topMax} now={now} />
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <SectionTitle>Usate di recente</SectionTitle>
              {data.recentApps.length === 0 ? (
                <EmptyState title="Nessuna app ancora" />
              ) : (
                <div className="space-y-1">
                  {data.recentApps.map((u) => (
                    <AppRow key={u.app.id} usage={u} max={recentMax} now={now} />
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card>
            <SectionTitle>Distribuzione oraria · oggi</SectionTitle>
            <HourlyChart buckets={data.hourlyToday} />
          </Card>
        </>
      )}
    </div>
  )
}
