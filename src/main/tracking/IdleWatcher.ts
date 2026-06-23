// Idle detection via Electron's powerMonitor — no native dependency.
// Returns seconds since last user input (mouse/keyboard) system-wide.
import { powerMonitor } from 'electron'

export function getSystemIdleSeconds(): number {
  try {
    return powerMonitor.getSystemIdleTime()
  } catch {
    return 0
  }
}
