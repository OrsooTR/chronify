import { app, shell, BrowserWindow, ipcMain, Tray, Menu, nativeImage } from 'electron'
import path from 'node:path'
import { createStore, type Store } from './data'
import { TrackingEngine } from './tracking/TrackingEngine'
import { getSystemIdleSeconds } from './tracking/IdleWatcher'
import { registerIpc } from './ipc/registerIpc'
import { Queries } from './services/Queries'
import { IconService } from './services/IconService'
import { Recap } from './services/Recap'
import { NotificationService } from './services/NotificationService'
import { setupUpdater } from './services/Updater'
import { appIcon } from './branding/icon'
import { IPC } from '@shared/ipc-contract'
import type { AppSettings } from '@shared/types'

app.setName('Chronify')

const isDev = !app.isPackaged
let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false

async function bootstrap(): Promise<void> {
  const now = (): number => Date.now()
  const dbPath = path.join(app.getPath('userData'), 'chronify.db')
  const store = await createStore(dbPath, now())

  let settings: AppSettings = store.catalog.getSettings()
  applyLoginItem(settings.launchOnStartup)

  const engine = new TrackingEngine(store, {
    now,
    idleSeconds: getSystemIdleSeconds,
    getSettings: () => settings,
    onUpdate: pushTick
  })
  const queries = new Queries(store, engine, now)
  const icons = new IconService(store, now)
  const recap = new Recap(store, now)
  const notifications = new NotificationService(store, now, () => settings)

  function pushTick(): void {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      mainWindow.webContents.send(IPC.tick, queries.dashboard())
    }
  }

  function setTracking(enabled: boolean): void {
    settings = store.catalog.setSettings({ trackingEnabled: enabled })
    engine.setEnabled(enabled)
    store.db.persist()
    refreshTray()
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC.tick, queries.dashboard())
    }
  }

  registerIpc({
    store,
    engine,
    now,
    onSettingsChanged: (s) => {
      const prevAutostart = settings.launchOnStartup
      settings = s
      if (s.launchOnStartup !== prevAutostart) applyLoginItem(s.launchOnStartup)
      refreshTray()
    }
  })

  engine.start()
  icons.start()
  notifications.start()
  setupUpdater(settings.autoUpdate)

  // Generate + persist recaps on startup and periodically.
  setTimeout(() => recap.refreshAll(), 5000)
  const recapTimer = setInterval(() => recap.refreshAll(), 30 * 60_000)
  const persistTimer = setInterval(() => store.db.persist(), 15000)

  app.on('before-quit', () => {
    isQuitting = true
    clearInterval(persistTimer)
    clearInterval(recapTimer)
    notifications.stop()
    icons.stop()
    engine.stop()
  })

  createTray(store, setTracking, () => settings.trackingEnabled)
  createWindow()
}

function applyLoginItem(open: boolean): void {
  if (process.platform === 'win32' || process.platform === 'darwin') {
    app.setLoginItemSettings({ openAtLogin: open })
  }
}

function refreshTray(): void {
  tray?.setContextMenu(buildTrayMenu())
}

let trayState: { tracking: () => boolean; setTracking: (v: boolean) => void } | null = null

function buildTrayMenu(): Menu {
  const tracking = trayState?.tracking() ?? true
  return Menu.buildFromTemplate([
    { label: 'Apri Chronify', click: () => showWindow() },
    { type: 'separator' },
    {
      label: tracking ? '⏸  Pausa tracking' : '▶  Riprendi tracking',
      click: () => trayState?.setTracking(!tracking)
    },
    { type: 'separator' },
    {
      label: 'Esci',
      click: () => {
        isQuitting = true
        app.quit()
      }
    }
  ])
}

function createTray(
  _store: Store,
  setTracking: (v: boolean) => void,
  tracking: () => boolean
): void {
  trayState = { tracking, setTracking }
  const img = appIcon()
  tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 }))
  tray.setToolTip('Chronify — tracking attivo')
  tray.setContextMenu(buildTrayMenu())
  tray.on('click', () => showWindow())
  tray.on('double-click', () => showWindow())
}

function showWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 980,
    minHeight: 660,
    show: false,
    backgroundColor: '#0c0c10',
    titleBarStyle: 'hiddenInset',
    autoHideMenuBar: true,
    icon: appIcon(),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Close → hide to tray (keep tracking in background). Quit only via tray/menu.
  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault()
      mainWindow?.hide()
    }
  })

  // Optional initial screen (for automated screenshots): CHRONIFY_ROUTE=apps
  const route = process.env['CHRONIFY_ROUTE']
  const hash = route ? { hash: route } : undefined
  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'] + (route ? `#${route}` : ''))
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'), hash)
  }
}

app.whenReady().then(() => {
  if (!app.requestSingleInstanceLock()) {
    app.quit()
    return
  }
  app.on('second-instance', () => showWindow())
  bootstrap().catch((e) => console.error('Chronify bootstrap failed:', e))
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Do NOT quit when the window is closed — Chronify keeps tracking in the tray.
app.on('window-all-closed', () => {
  /* intentionally empty: background tracking continues; quit via tray "Esci" */
})

ipcMain.setMaxListeners(50)
