import type { HeatmapDay } from '@shared/types'
import { formatDuration } from '@shared/format'

const LEVEL_OPACITY = [0, 0.25, 0.45, 0.7, 1]
const WEEKDAYS = ['Lun', '', 'Mer', '', 'Ven', '', 'Dom']

export function Heatmap({ days }: { days: HeatmapDay[] }): JSX.Element {
  if (!days.length) return <div className="text-sm text-muted">Nessun dato.</div>

  // Pad so the first column starts on Monday.
  const first = new Date(days[0].day + 'T00:00:00')
  const offset = (first.getDay() + 6) % 7 // Mon = 0
  const cells: Array<HeatmapDay | null> = [...Array(offset).fill(null), ...days]

  return (
    <div className="flex gap-3">
      <div className="grid grid-rows-7 gap-[3px] pt-[2px] text-[10px] text-muted">
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="h-[13px] leading-[13px]">
            {d}
          </div>
        ))}
      </div>
      <div
        className="grid grid-flow-col gap-[3px]"
        style={{ gridTemplateRows: 'repeat(7, 13px)' }}
      >
        {cells.map((cell, i) =>
          cell ? (
            <div
              key={i}
              title={`${cell.day}: ${formatDuration(cell.total_sec)}`}
              className="h-[13px] w-[13px] rounded-[3px]"
              style={{
                background:
                  cell.level === 0
                    ? 'var(--pt-surface-2)'
                    : `color-mix(in srgb, var(--pt-accent) ${LEVEL_OPACITY[cell.level] * 100}%, transparent)`
              }}
            />
          ) : (
            <div key={i} className="h-[13px] w-[13px]" />
          )
        )}
      </div>
    </div>
  )
}

export function HeatmapLegend(): JSX.Element {
  return (
    <div className="flex items-center gap-1.5 text-[10px] text-muted">
      <span>Meno</span>
      {LEVEL_OPACITY.map((o, i) => (
        <div
          key={i}
          className="h-[11px] w-[11px] rounded-[3px]"
          style={{
            background:
              i === 0
                ? 'var(--pt-surface-2)'
                : `color-mix(in srgb, var(--pt-accent) ${o * 100}%, transparent)`
          }}
        />
      ))}
      <span>Più</span>
    </div>
  )
}
