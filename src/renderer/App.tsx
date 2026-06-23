import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from './store/useStore'
import { Sidebar } from './components/layout/Sidebar'
import { Spinner } from './components/ui'
import { Dashboard } from './screens/Dashboard'
import { Timeline } from './screens/Timeline'
import { Apps } from './screens/Apps'
import { AppDetail } from './screens/AppDetail'
import { HeatmapScreen } from './screens/HeatmapScreen'
import { RecapScreen } from './screens/RecapScreen'
import { Settings } from './screens/Settings'
import { ExportScreen } from './screens/ExportScreen'

export function App(): JSX.Element {
  const ready = useStore((s) => s.ready)
  const route = useStore((s) => s.route)
  const init = useStore((s) => s.init)

  useEffect(() => {
    init()
  }, [init])

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="titlebar-drag h-3 w-full" />
        {!ready ? (
          <Spinner />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={JSON.stringify(route)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="px-8 pb-12 pt-2"
            >
              {route.name === 'dashboard' && <Dashboard />}
              {route.name === 'timeline' && <Timeline />}
              {route.name === 'apps' && <Apps />}
              {route.name === 'app' && <AppDetail appId={route.appId} />}
              {route.name === 'heatmap' && <HeatmapScreen />}
              {route.name === 'recap' && <RecapScreen />}
              {route.name === 'export' && <ExportScreen />}
              {route.name === 'settings' && <Settings />}
            </motion.div>
          </AnimatePresence>
        )}
      </main>
    </div>
  )
}
