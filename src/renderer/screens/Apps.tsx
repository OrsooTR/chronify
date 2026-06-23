import { useState } from 'react'
import type { AppUsage } from '@shared/types'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDuration } from '@shared/format'
import { Card, Segmented, Spinner, EmptyState } from '../components/ui'
import { AppRow } from '../components/AppRow'

type Sort = 'total' | 'recent' | 'sessions'

export function Apps(): JSX.Element {
  const [sort, setSort] = useState<Sort>('total')
  const { data, loading } = useAsync<AppUsage[]>(() => api.getApps(sort), [sort])
  const now = Date.now()

  const list = data ?? []
  const max = Math.max(1, ...list.map((a) => a.total_sec))
  const totalSec = list.reduce((a, b) => a + b.total_sec, 0)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">App & Giochi</h1>
          <p className="text-sm text-muted">
            {list.length} app · {formatDuration(totalSec)} totali
          </p>
        </div>
        <Segmented<Sort>
          value={sort}
          onChange={setSort}
          options={[
            { value: 'total', label: 'Ore' },
            { value: 'recent', label: 'Recenti' },
            { value: 'sessions', label: 'Sessioni' }
          ]}
        />
      </header>

      {loading && !data ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon="▦"
            title="Nessuna app registrata"
            body="Apri qualche applicazione: appariranno qui con ore, sessioni e trend."
          />
        </Card>
      ) : (
        <Card>
          <div className="space-y-1">
            {list.map((u) => (
              <AppRow key={u.app.id} usage={u} max={max} now={now} />
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
