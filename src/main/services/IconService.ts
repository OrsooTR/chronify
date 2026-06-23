// Extracts real application icons from their executables (Windows, via a small
// PowerShell helper) and caches them as base64 PNG data URLs on the app row.
// Runs on a slow interval so it never competes with tracking.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import scriptSource from '../scripts/extract-icon.ps1?raw'
import type { Store } from '../data'

export class IconService {
  private scriptPath: string
  private timer: NodeJS.Timeout | null = null
  private busy = false

  constructor(
    private store: Store,
    private now: () => number
  ) {
    this.scriptPath = path.join(os.tmpdir(), 'chronify-extract-icon.ps1')
  }

  start(): void {
    fs.writeFileSync(this.scriptPath, scriptSource, 'utf8')
    // Initial pass shortly after boot, then periodically for new apps.
    this.timer = setInterval(() => void this.pass(), 12_000)
    setTimeout(() => void this.pass(), 3000)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  private async pass(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const apps = this.store.apps.needingIcon(6)
      for (const app of apps) {
        if (!app.exe_path) continue
        const b64 = await this.extract(app.exe_path)
        if (b64 && b64.length > 0) {
          this.store.apps.setIcon(app.id, `data:image/png;base64,${b64}`, this.now())
        } else {
          // Mark as attempted with empty string so we don't retry forever.
          this.store.apps.setIcon(app.id, '', this.now())
        }
      }
      if (apps.length) this.store.db.persist()
    } finally {
      this.busy = false
    }
  }

  private extract(exePath: string): Promise<string> {
    return new Promise((resolve) => {
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', this.scriptPath, exePath],
        { windowsHide: true }
      )
      let out = ''
      child.stdout.on('data', (d) => (out += d.toString()))
      child.on('error', () => resolve(''))
      child.on('exit', () => resolve(out.trim()))
    })
  }
}
