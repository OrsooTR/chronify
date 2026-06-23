import type { AppDetail as AppDetailDTO } from '@shared/types'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDuration, formatDate, relativeTime } from '@shared/format'
import { Card, Spinner, EmptyState, AppIcon, Stat, Trend, Button } from '../components/ui'
import { UsageBarChart, HourlyChart } from '../components/charts'
import { useStore } from '../store/useStore'

export function AppDetail({ appId }: { appId: number }): JSX.Element {
  const { data, loading, reload } = useAsync<AppDetailDTO>(() => api.getAppDetail(appId), [appId])
  const categories = useStore((s) => s.categories)
  const navigate = useStore((s) => s.navigate)
  const now = Date.now()

  if (loading && !data) return <Spinner />
  if (!data) return <EmptyState title="App non trovata" />

  const dailyData = data.daily
    .slice(-30)
    .map((d) => ({ label: d.day.slice(5).replace('-', '/'), value: d.total_sec }))

  async function setCategory(catId: number): Promise<void> {
    await api.updateApp(appId, { category_id: catId })
    reload()
  }
  async function toggleGame(): Promise<void> {
    await api.updateApp(appId, { is_game: data!.app.is_game ? 0 : 1 })
    reload()
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <button onClick={() => navigate({ name: 'apps' })} className="text-sm text-muted hover:text-fg">
        ← App & Giochi
      </button>

      <header className="flex items-center gap-4">
        <AppIcon name={data.app.display_name} isGame={!!data.app.is_game} icon={data.app.icon} size={56} />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{data.app.display_name}</h1>
          <p className="text-sm text-muted">
            {data.app.exe_name} · prima volta {formatDate(data.first_seen)}
          </p>
        </div>
        <Button onClick={toggleGame} variant={data.app.is_game ? 'primary' : 'default'}>
          {data.app.is_game ? '🎮 Gioco' : 'Segna come gioco'}
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-wide text-muted">Categoria</span>
        {categories
          .filter((c) => c.key !== 'idle')
          .map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className="rounded-full px-3 py-1 text-xs font-medium transition"
              style={{
                background: data.category?.id === c.id ? c.color : 'var(--pt-surface-2)',
                color: data.category?.id === c.id ? '#fff' : 'var(--pt-muted)'
              }}
            >
              {c.label}
            </button>
          ))}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <Stat label="Ore totali" value={formatDuration(data.total_sec)} accent />
        </Card>
        <Card>
          <Stat label="Sessioni" value={String(data.sessions)} />
        </Card>
        <Card>
          <Stat label="Durata media" value={formatDuration(data.avg_sec)} />
        </Card>
        <Card>
          <Stat label="Sessione più lunga" value={formatDuration(data.longest_sec)} />
        </Card>
        <Card>
          <Stat label="Giorni attivi" value={String(data.active_days)} />
        </Card>
        <Card>
          <Stat label="Ultimo utilizzo" value={relativeTime(data.last_used, now)} />
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase tracking-wide text-muted">Trend 7g</div>
          <div className="mt-1 flex items-end gap-2">
            <span className="text-xl font-semibold">{formatDuration(data.trend7.current)}</span>
            <Trend delta={data.trend7.delta} />
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase tracking-wide text-muted">Trend 30g</div>
          <div className="mt-1 flex items-end gap-2">
            <span className="text-xl font-semibold">{formatDuration(data.trend30.current)}</span>
            <Trend delta={data.trend30.delta} />
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
          Ultimi 30 giorni
        </div>
        <UsageBarChart data={dailyData} highlightLast />
      </Card>

      <Card>
        <div className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
          Orari preferiti
        </div>
        <HourlyChart buckets={data.hourly} />
      </Card>
    </div>
  )
}
