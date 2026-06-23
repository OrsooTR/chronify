import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { formatDuration } from '@shared/format'

const ACCENT = 'var(--pt-accent)'
const GRID = 'var(--pt-border)'
const MUTED = 'var(--pt-muted)'

function makeTooltip(format: (v: number) => string) {
  return function DurationTooltip({
    active,
    payload,
    label
  }: {
    active?: boolean
    payload?: Array<{ value: number }>
    label?: string
  }): JSX.Element | null {
    if (!active || !payload?.length) return null
    return (
      <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-card">
        <div className="font-medium">{label}</div>
        <div className="text-muted">{format(payload[0].value)}</div>
      </div>
    )
  }
}

export function UsageBarChart({
  data,
  height = 220,
  highlightLast,
  format = formatDuration
}: {
  data: Array<{ label: string; value: number }>
  height?: number
  highlightLast?: boolean
  format?: (v: number) => string
}): JSX.Element {
  const TooltipContent = makeTooltip(format)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: MUTED }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fontSize: 11, fill: MUTED }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => format(v)}
          width={56}
        />
        <Tooltip content={<TooltipContent />} cursor={{ fill: 'var(--pt-surface-2)' }} />
        <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={48}>
          {data.map((_, i) => (
            <Cell
              key={i}
              fill={highlightLast && i === data.length - 1 ? ACCENT : 'var(--pt-accent-soft)'}
              stroke={highlightLast && i === data.length - 1 ? ACCENT : 'transparent'}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function HourlyChart({ buckets }: { buckets: number[] }): JSX.Element {
  const data = buckets.map((value, h) => ({
    label: `${String(h).padStart(2, '0')}`,
    value
  }))
  const peak = Math.max(...buckets)
  const TooltipContent = makeTooltip(formatDuration)
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
        <XAxis
          dataKey="label"
          tick={{ fontSize: 10, fill: MUTED }}
          axisLine={false}
          tickLine={false}
          interval={2}
        />
        <YAxis hide />
        <Tooltip content={<TooltipContent />} cursor={{ fill: 'var(--pt-surface-2)' }} />
        <Bar dataKey="value" radius={[3, 3, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.value === peak && peak > 0 ? ACCENT : 'var(--pt-accent-soft)'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function Sparkline({ values }: { values: number[] }): JSX.Element {
  const data = values.map((value, i) => ({ i, value }))
  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
        <Line type="monotone" dataKey="value" stroke={ACCENT} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
