// In-app auto-updates via electron-updater (GitHub Releases provider).
// Only active in a packaged build; in dev it's a no-op. Downloads in the
// background and installs on quit, notifying the user when ready.
import { app, Notification } from 'electron'
import pkg from 'electron-updater'

const { autoUpdater } = pkg

export function setupUpdater(enabled: boolean): void {
  if (!app.isPackaged || !enabled) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('update-downloaded', (info) => {
    if (Notification.isSupported()) {
      new Notification({
        title: 'Chronify — aggiornamento pronto',
        body: `La versione ${info.version} verrà installata alla chiusura dell'app.`
      }).show()
    }
  })

  autoUpdater.on('error', (err) => {
    console.error('Updater error:', err?.message ?? err)
  })

  autoUpdater.checkForUpdatesAndNotify().catch(() => {
    /* offline / no release yet — ignore */
  })
}

export function checkForUpdates(): void {
  if (!app.isPackaged) return
  autoUpdater.checkForUpdates().catch(() => {})
}
