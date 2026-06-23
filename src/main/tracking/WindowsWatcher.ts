// Spawns the long-lived PowerShell windows watcher and parses its JSON
// snapshots (all open app windows + the foreground pid). The script is
// embedded (?raw) and written to a temp file at runtime.
import { EventEmitter } from 'node:events'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import readline from 'node:readline'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import scriptSource from '../scripts/windows-watch.ps1?raw'

export interface WindowInfo {
  exe: string
  name: string
  path: string | null
  pid: number
  fg: boolean
  title: string
}

export interface WindowsSnapshot {
  fgPid: number
  wins: WindowInfo[]
}

export declare interface WindowsWatcher {
  on(event: 'snapshot', cb: (s: WindowsSnapshot) => void): this
  on(event: 'error', cb: (e: Error) => void): this
}

export class WindowsWatcher extends EventEmitter {
  private child: ChildProcessWithoutNullStreams | null = null
  private scriptPath: string
  private stopped = false

  constructor(private intervalMs = 1000) {
    super()
    this.scriptPath = path.join(os.tmpdir(), 'chronify-windows-watch.ps1')
  }

  start(): void {
    this.stopped = false
    fs.writeFileSync(this.scriptPath, scriptSource, 'utf8')
    this.spawnChild()
  }

  private spawnChild(): void {
    if (this.stopped) return
    const child = spawn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        this.scriptPath,
        String(this.intervalMs)
      ],
      { windowsHide: true }
    )
    this.child = child

    const rl = readline.createInterface({ input: child.stdout })
    rl.on('line', (line) => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('{')) return
      try {
        const snap = JSON.parse(trimmed) as WindowsSnapshot
        if (Array.isArray(snap.wins)) this.emit('snapshot', snap)
      } catch {
        /* ignore malformed line */
      }
    })

    child.on('error', (e) => this.emit('error', e))
    child.on('exit', () => {
      rl.close()
      if (!this.stopped) setTimeout(() => this.spawnChild(), 1500)
    })
  }

  stop(): void {
    this.stopped = true
    if (this.child && !this.child.killed) this.child.kill()
    this.child = null
  }
}
