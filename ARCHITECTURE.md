# PlayTrace — Architettura

## Principio
La UI non conosce il dominio: parla solo con un'API IPC **tipizzata**
(`src/shared/ipc-contract.ts`). Il tracking vive nel main process; i dati passano
da un **Data Layer a repository** dietro l'interfaccia `Db`. Ogni livello è
sostituibile in isolamento — chiave per il futuro multi-device / cloud sync.

```
RENDERER (React)  ──window.playtrace──►  PRELOAD  ──ipc──►  MAIN
                                                              ├─ Tracking Engine
                                                              ├─ Services (Queries/Insights/Recap/Export)
                                                              └─ Data Layer (repository su SQLite/WASM)
```

## Modello dati (SQLite)
Timestamp in epoch ms (UTC), durate in secondi. `id` / `created_at` /
`updated_at`, e `deleted_at` (soft delete) dove sensato.

| Entità | Ruolo |
|---|---|
| `device` | identità del PC (multi-device ready) |
| `application` | app/gioco normalizzato per `exe_name`, categoria, flag gioco |
| `session` | unità centrale: start/end, duration/active/idle, switches, titolo |
| `activity_event` | focus/blur/title_change/idle_start/idle_end |
| `idle_period` | periodi di inattività |
| `category` | gaming/work/study/browsing/social/creative/idle/other |
| `tag`, `session_tag`, `note` | annotazioni manuali |
| `recap`, `insight`, `export_job` | output generati |
| `setting` | preferenze utente |

Le **statistiche non sono una tabella**: query aggregate su `session` con indici
`(application_id, started_at)` e `started_at`. Metrica primaria = `active_sec`.

## Tracking engine (`src/main/tracking/`)
- **ForegroundWatcher** — processo PowerShell long-lived che emette una riga JSON
  per poll con `{exe,name,path,pid,title}`. Niente moduli nativi da compilare.
- **IdleWatcher** — `powerMonitor.getSystemIdleTime()`.
- **TrackingEngine** — heartbeat 1s che riconcilia (app foreground, idle) in
  sessioni persistite: accumulo durata/active/idle, switch app → finalize+open,
  merge entro `mergeGap`, split a mezzanotte (bucket giornalieri esatti),
  scarto sessioni < `minSession`, recupero sessioni lasciate aperte da un crash.

## Services (`src/main/services/`)
- **Queries** — assembla i DTO (dashboard, dettaglio app, timeline, heatmap…).
- **Insights** — picchi orari, notturno, trend settimanale, streak, app
  abbandonate, sopra-media, sessione record.
- **Recap** — payload daily/weekly/monthly/yearly + **memory cards**.
- **Exporter** — CSV/JSON con dialog nativo.

## Scelte tecniche
| Scelta | Motivo |
|---|---|
| Electron + electron-vite | accesso OS per il tracking, HMR, bundling pulito |
| TypeScript end-to-end | contratto IPC tipizzato, meno bug |
| React + Zustand | UI a componenti, store minimale |
| **sql.js (WASM)** | SQLite senza compilazione nativa; dietro interfaccia `Db` |
| PowerShell foreground watcher | rilevamento finestra senza moduli nativi |
| `powerMonitor` idle | idle preciso, zero dipendenze |
| Recharts + SVG | grafici e heatmap GitHub-style |
| Tailwind | estetica pulita, dark mode |

## Roadmap
- **Fase 1 (MVP, fatto)**: tracking, dashboard, timeline, dettagli app, heatmap,
  grafici, recap+cards, insight, export, settings.
- **Fase 2**: recap persistiti/storici, confronti A/B avanzati, tag/note in UI,
  notifiche di sistema, soglie attive.
- **Fase 3**: insight AI, wrapped annuale condivisibile come immagine, analisi
  predittiva, cloud sync multi-device.

## Estendere
- **Nuova metrica/stat** → metodo in `StatsRepo` + campo nel DTO in `shared/types`.
- **Nuovo storage backend** → implementa `Db` (es. SQLite nativo o remoto).
- **Nuovo insight** → aggiungi un blocco in `services/Insights.ts`.
- **Nuova schermata** → screen in `renderer/screens` + voce nella `Sidebar`.
