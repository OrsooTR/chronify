import type { AppSettings } from '@shared/types'
import { api } from '../lib/api'
import { Card, SectionTitle, Segmented, Button } from '../components/ui'
import { useStore } from '../store/useStore'

const ACCENTS = ['#8b7bff', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#ef4444']

function Row({
  title,
  desc,
  children
}: {
  title: string
  desc?: string
  children: React.ReactNode
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-border py-4 last:border-0">
      <div>
        <div className="text-sm font-medium">{title}</div>
        {desc && <div className="text-xs text-muted">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }): JSX.Element {
  return (
    <button
      onClick={() => onChange(!on)}
      className="relative h-6 w-11 rounded-full transition"
      style={{ background: on ? 'var(--pt-accent)' : 'var(--pt-surface-2)' }}
    >
      <span
        className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all"
        style={{ left: on ? '22px' : '2px' }}
      />
    </button>
  )
}

function NumberField({
  value,
  onChange,
  suffix
}: {
  value: number
  onChange: (v: number) => void
  suffix: string
}): JSX.Element {
  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        value={value}
        min={0}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
        className="w-20 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm tabular-nums outline-none focus:border-accent"
      />
      <span className="text-xs text-muted">{suffix}</span>
    </div>
  )
}

export function Settings(): JSX.Element {
  const settings = useStore((s) => s.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  if (!settings) return <div />

  const set = (patch: Partial<AppSettings>): void => void updateSettings(patch)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Impostazioni</h1>
        <p className="text-sm text-muted">Configura tracking, aspetto e soglie.</p>
      </header>

      <Card>
        <SectionTitle>Aspetto</SectionTitle>
        <Row title="Tema" desc="Chiaro, scuro o automatico di sistema.">
          <Segmented<AppSettings['theme']>
            value={settings.theme}
            onChange={(theme) => set({ theme })}
            options={[
              { value: 'dark', label: 'Scuro' },
              { value: 'light', label: 'Chiaro' },
              { value: 'system', label: 'Sistema' }
            ]}
          />
        </Row>
        <Row title="Colore d'accento" desc="Personalizza il colore principale dell'interfaccia.">
          <div className="flex items-center gap-2">
            {ACCENTS.map((c) => (
              <button
                key={c}
                onClick={() => set({ accent: c })}
                className="h-6 w-6 rounded-full border-2 transition"
                style={{
                  background: c,
                  borderColor: settings.accent.toLowerCase() === c ? 'var(--pt-fg)' : 'transparent'
                }}
                aria-label={c}
              />
            ))}
          </div>
        </Row>
      </Card>

      <Card>
        <SectionTitle>Tracking</SectionTitle>
        <Row title="Tracking attivo" desc="Registra automaticamente app e sessioni.">
          <Toggle on={settings.trackingEnabled} onChange={(v) => void api.setTracking(v).then(() => set({ trackingEnabled: v }))} />
        </Row>
        <Row title="Soglia di inattività" desc="Dopo quanto tempo senza input consideri il tempo come idle.">
          <NumberField value={settings.idleThresholdSec} onChange={(v) => set({ idleThresholdSec: v })} suffix="sec" />
        </Row>
        <Row title="Sessione minima" desc="Sessioni più brevi vengono scartate come rumore.">
          <NumberField value={settings.minSessionSec} onChange={(v) => set({ minSessionSec: v })} suffix="sec" />
        </Row>
        <Row title="Unione sessioni" desc="Sessioni della stessa app entro questo intervallo vengono unite.">
          <NumberField value={settings.mergeGapSec} onChange={(v) => set({ mergeGapSec: v })} suffix="sec" />
        </Row>
      </Card>

      <Card>
        <SectionTitle>Avvisi</SectionTitle>
        <Row title="Notifiche intelligenti" desc="Avvisi nativi: soglia superata, sopra media, sessioni lunghe, streak.">
          <Toggle on={settings.notificationsEnabled} onChange={(v) => set({ notificationsEnabled: v })} />
        </Row>
        <Row title="Soglia giornaliera" desc="Avvisa quando superi questo tempo in un giorno (0 = off).">
          <NumberField value={settings.dailyThresholdMin} onChange={(v) => set({ dailyThresholdMin: v })} suffix="min" />
        </Row>
      </Card>

      <Card>
        <SectionTitle>Sistema</SectionTitle>
        <Row title="Avvio automatico" desc="Avvia Chronify al login di Windows (in background).">
          <Toggle on={settings.launchOnStartup} onChange={(v) => set({ launchOnStartup: v })} />
        </Row>
        <Row title="Aggiornamenti automatici" desc="Scarica e installa gli aggiornamenti dell'app automaticamente.">
          <Toggle on={settings.autoUpdate} onChange={(v) => set({ autoUpdate: v })} />
        </Row>
      </Card>

      <Card>
        <SectionTitle>Dati</SectionTitle>
        <Row title="Esporta" desc="Scarica i tuoi dati in CSV o JSON.">
          <Button onClick={() => useStore.getState().navigate({ name: 'export' })}>Vai a Export</Button>
        </Row>
        <Row title="Privacy" desc="Tutti i dati restano in locale sul tuo PC. Nessun invio in cloud.">
          <span className="text-xs text-muted">🔒 100% locale</span>
        </Row>
      </Card>
    </div>
  )
}
