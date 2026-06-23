import { useState } from 'react'
import type { ExportFormat } from '@shared/types'
import { api } from '../lib/api'
import { Card, SectionTitle, Button, Segmented } from '../components/ui'

type RangeKind = 'all' | '30' | '365'

function rangeFor(kind: RangeKind): { start: number; end: number } | undefined {
  if (kind === 'all') return undefined
  const end = Date.now()
  const days = kind === '30' ? 30 : 365
  return { start: end - days * 86_400_000, end }
}

export function ExportScreen(): JSX.Element {
  const [range, setRange] = useState<RangeKind>('all')
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(format: ExportFormat): Promise<void> {
    setBusy(true)
    setStatus(null)
    const res = await api.exportData(format, rangeFor(range))
    setBusy(false)
    if (res.ok) setStatus(`✅ Esportato in ${res.filePath}`)
    else if (res.canceled) setStatus('Operazione annullata.')
    else setStatus(`❌ Errore: ${res.error}`)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Export & Backup</h1>
        <p className="text-sm text-muted">Esporta sessioni e app. I dati restano comunque sul tuo PC.</p>
      </header>

      <Card>
        <SectionTitle>Intervallo</SectionTitle>
        <Segmented<RangeKind>
          value={range}
          onChange={setRange}
          options={[
            { value: 'all', label: 'Tutto' },
            { value: '365', label: 'Ultimo anno' },
            { value: '30', label: 'Ultimi 30g' }
          ]}
        />
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <div className="text-lg font-semibold">CSV</div>
          <p className="mt-1 text-sm text-muted">
            Una riga per sessione. Ideale per Excel / Google Sheets.
          </p>
          <Button variant="primary" className="mt-4" disabled={busy} onClick={() => run('csv')}>
            Esporta CSV
          </Button>
        </Card>
        <Card>
          <div className="text-lg font-semibold">JSON</div>
          <p className="mt-1 text-sm text-muted">
            App + sessioni complete. Ideale per backup o reimport futuro.
          </p>
          <Button variant="primary" className="mt-4" disabled={busy} onClick={() => run('json')}>
            Esporta JSON
          </Button>
        </Card>
      </div>

      {status && (
        <Card>
          <div className="break-all text-sm">{status}</div>
        </Card>
      )}
    </div>
  )
}
