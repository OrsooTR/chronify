import { motion } from 'framer-motion'
import { useStore, type Route } from '../../store/useStore'
import { cn } from '../ui'
import { ChronifyLogo } from '../Logo'

const NAV: Array<{ icon: string; label: string; route: Route['name'] }> = [
  { icon: '◉', label: 'Dashboard', route: 'dashboard' },
  { icon: '≣', label: 'Timeline', route: 'timeline' },
  { icon: '▦', label: 'App & Giochi', route: 'apps' },
  { icon: '▤', label: 'Heatmap', route: 'heatmap' },
  { icon: '✦', label: 'Recap', route: 'recap' },
  { icon: '⤓', label: 'Export', route: 'export' },
  { icon: '⚙', label: 'Impostazioni', route: 'settings' }
]

export function Sidebar(): JSX.Element {
  const route = useStore((s) => s.route)
  const navigate = useStore((s) => s.navigate)
  const tracking = useStore((s) => s.settings?.trackingEnabled ?? true)

  return (
    <aside className="flex w-[230px] shrink-0 flex-col border-r border-border bg-surface/60">
      <div className="titlebar-drag flex h-14 items-center px-5">
        <ChronifyLogo size={26} />
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3 py-3">
        {NAV.map((item) => {
          const active =
            route.name === item.route || (item.route === 'apps' && route.name === 'app')
          return (
            <button
              key={item.route}
              onClick={() => navigate({ name: item.route } as Route)}
              className={cn(
                'no-drag relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                active ? 'text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg'
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 -z-0 rounded-xl bg-accent-soft"
                  transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                />
              )}
              <span className="z-10 w-4 text-center text-base leading-none">{item.icon}</span>
              <span className="z-10">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="px-5 py-4 text-[11px] text-muted">
        <div className="flex items-center gap-2">
          <span
            className={cn('h-2 w-2 rounded-full', tracking ? 'live-dot bg-positive' : 'bg-muted')}
          />
          {tracking ? 'Tracking attivo' : 'Tracking in pausa'}
        </div>
        <div className="mt-1 opacity-70">v0.2.0 · locale</div>
      </div>
    </aside>
  )
}
