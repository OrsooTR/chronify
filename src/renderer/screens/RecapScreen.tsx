import { useState } from 'react'
import type { Insight, MemoryCard, RecapKind, RecapPayload } from '@shared/types'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDuration, formatDate } from '@shared/format'
import { Card, Segmented, Spinner, EmptyState, SectionTitle, Trend, AppIcon } from '../components/ui'

const KIND_LABEL: Record<RecapKind, string> = {
  daily: 'Giornaliero',
  weekly: 'Settimanale',
  monthly: 'Mensile',
  yearly: 'Annuale'
}

function CardTile({ card }: { card: MemoryCard }): JSX.Element {
  return (
    <div
      className="relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-2xl p-5 text-white"
      style={{
        background: `linear-gradient(150deg, ${card.accent ?? '#6d5cff'}, color-mix(in srgb, ${card.accent ?? '#6d5cff'} 55%, #000))`
      }}
    >
      <div className="text-3xl">{card.emoji}</div>
      <div>
        <div className="text-2xl font-bold leading-tight">{card.headline}</div>
        {card.sub && <div className="mt-1 text-sm opacity-85">{card.sub}</div>}
      </div>
      <div className="absolute right-3 top-3 text-[10px] font-semibold uppercase tracking-widest opacity-60">
        Chronify
      </div>
    </div>
  )
}

function InsightCard({ insight }: { insight: Insight }): JSX.Element {
  const color =
    insight.severity === 'positive'
      ? 'var(--pt-positive)'
      : insight.severity === 'warning'
        ? '#f59e0b'
        : 'var(--pt-accent)'
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
      <div>
        <div className="text-sm font-semibold">{insight.title}</div>
        <div className="text-sm text-muted">{insight.body}</div>
      </div>
    </div>
  )
}

export function RecapScreen(): JSX.Element {
  const [kind, setKind] = useState<RecapKind>('weekly')
  const [selected, setSelected] = useState<number | null>(null)
  const recap = useAsync<RecapPayload>(() => api.getRecap(kind), [kind])
  const history = useAsync(() => api.getRecapHistory(kind), [kind, recap.data?.total_sec])
  const insights = useAsync<Insight[]>(() => api.getInsights(), [])

  if (recap.loading && !recap.data) return <Spinner />
  const past = selected != null ? history.data?.find((h) => h.period_start === selected) : null
  const r = past?.payload ?? recap.data

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Recap</h1>
          {r && (
            <p className="text-sm text-muted">
              {formatDate(r.period_start)} — {formatDate(r.period_end - 1)}
            </p>
          )}
        </div>
        <Segmented<RecapKind>
          value={kind}
          onChange={(k) => {
            setKind(k)
            setSelected(null)
          }}
          options={(['daily', 'weekly', 'monthly', 'yearly'] as RecapKind[]).map((k) => ({
            value: k,
            label: KIND_LABEL[k]
          }))}
        />
      </header>

      {(history.data ?? []).length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-muted">Cronologia</span>
          <button
            onClick={() => setSelected(null)}
            className="rounded-full px-3 py-1 text-xs font-medium transition"
            style={{
              background: selected == null ? 'var(--pt-accent)' : 'var(--pt-surface-2)',
              color: selected == null ? '#fff' : 'var(--pt-muted)'
            }}
          >
            Attuale
          </button>
          {(history.data ?? []).slice(0, 8).map((h) => (
            <button
              key={h.period_start}
              onClick={() => setSelected(h.period_start)}
              className="rounded-full px-3 py-1 text-xs font-medium transition"
              style={{
                background: selected === h.period_start ? 'var(--pt-accent)' : 'var(--pt-surface-2)',
                color: selected === h.period_start ? '#fff' : 'var(--pt-muted)'
              }}
            >
              {formatDate(h.period_start)}
            </button>
          ))}
        </div>
      )}

      {!r || r.total_sec === 0 ? (
        <Card>
          <EmptyState
            icon="✦"
            title="Recap non ancora disponibile"
            body="Continua a usare il PC: il recap si genera automaticamente man mano che raccogliamo dati."
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Card className="bg-accent-soft">
              <div className="text-xs uppercase tracking-wide text-muted">Tempo totale</div>
              <div className="mt-1 flex items-end gap-2">
                <span className="text-3xl font-semibold">{formatDuration(r.total_sec)}</span>
                <Trend delta={r.prev_total_sec > 0 ? (r.total_sec - r.prev_total_sec) / r.prev_total_sec : null} />
              </div>
            </Card>
            <Card>
              <div className="text-xs uppercase tracking-wide text-muted">Sessioni</div>
              <div className="mt-1 text-3xl font-semibold">{r.session_count}</div>
              <div className="text-xs text-muted">{r.active_days} giorni attivi</div>
            </Card>
            <Card>
              <div className="text-xs uppercase tracking-wide text-muted">Giornata più intensa</div>
              <div className="mt-1 text-xl font-semibold">
                {r.busiestDay ? formatDuration(r.busiestDay.total_sec) : '—'}
              </div>
              <div className="text-xs text-muted">{r.busiestDay?.day ?? ''}</div>
            </Card>
          </div>

          <div>
            <SectionTitle>Memory cards</SectionTitle>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {r.cards.map((c) => (
                <CardTile key={c.id} card={c} />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <SectionTitle>Top app del periodo</SectionTitle>
              <div className="space-y-3">
                {r.topApps.map((u, i) => (
                  <div key={u.app.id} className="flex items-center gap-3">
                    <span className="w-4 text-sm font-bold text-muted">{i + 1}</span>
                    <AppIcon name={u.app.display_name} isGame={!!u.app.is_game} icon={u.app.icon} size={32} />
                    <span className="flex-1 truncate text-sm font-medium">
                      {u.app.display_name}
                    </span>
                    <span className="text-sm font-semibold tabular-nums">
                      {formatDuration(u.total_sec)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <SectionTitle>Insight</SectionTitle>
              {(insights.data ?? []).length === 0 ? (
                <EmptyState title="Nessun insight ancora" />
              ) : (
                <div className="space-y-2">
                  {(insights.data ?? []).map((i) => (
                    <InsightCard key={i.id} insight={i} />
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
