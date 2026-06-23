import type { HeatmapDay, SessionLengthBucket } from '@shared/types'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDuration } from '@shared/format'
import { Card, SectionTitle, Spinner, EmptyState } from '../components/ui'
import { Heatmap, HeatmapLegend } from '../components/charts/Heatmap'
import { UsageBarChart, HourlyChart } from '../components/charts'

function weekdayBreakdown(days: HeatmapDay[]): { weekday: number; weekend: number } {
  let weekday = 0
  let weekend = 0
  for (const d of days) {
    const dow = new Date(d.day + 'T00:00:00').getDay()
    if (dow === 0 || dow === 6) weekend += d.total_sec
    else weekday += d.total_sec
  }
  return { weekday, weekend }
}

export function HeatmapScreen(): JSX.Element {
  const heat = useAsync<HeatmapDay[]>(() => api.getHeatmap(365), [])
  const lengths = useAsync<SessionLengthBucket[]>(() => api.getSessionLengths(), [])
  const hourly = useAsync<number[]>(() => api.getHourly('all'), [])

  if (heat.loading && !heat.data) return <Spinner />
  const days = heat.data ?? []
  const total = days.reduce((a, b) => a + b.total_sec, 0)
  const activeDays = days.filter((d) => d.total_sec > 0).length
  const { weekday, weekend } = weekdayBreakdown(days)
  const lenData = (lengths.data ?? []).map((b) => ({ label: b.label, value: b.count }))

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Heatmap & Calendario</h1>
        <p className="text-sm text-muted">
          {activeDays} giorni attivi · {formatDuration(total)} nell'ultimo anno
        </p>
      </header>

      <Card>
        <SectionTitle action={<HeatmapLegend />}>Ultimo anno</SectionTitle>
        {total === 0 ? (
          <EmptyState icon="▤" title="Ancora nessun dato da mostrare" />
        ) : (
          <div className="overflow-x-auto pb-2">
            <Heatmap days={days} />
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <Stat2 label="Feriali" value={formatDuration(weekday)} />
        </Card>
        <Card>
          <Stat2 label="Weekend" value={formatDuration(weekend)} />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle>Durata delle sessioni</SectionTitle>
          {lenData.every((d) => d.value === 0) ? (
            <EmptyState title="Nessuna sessione" />
          ) : (
            <UsageBarChartCount data={lenData} />
          )}
        </Card>
        <Card>
          <SectionTitle>Distribuzione oraria · sempre</SectionTitle>
          <HourlyChart buckets={hourly.data ?? new Array(24).fill(0)} />
        </Card>
      </div>
    </div>
  )
}

function Stat2({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  )
}

// Session length uses raw counts (not durations).
function UsageBarChartCount({ data }: { data: Array<{ label: string; value: number }> }): JSX.Element {
  return <UsageBarChart data={data} height={200} format={(v) => `${v} sess`} />
}
