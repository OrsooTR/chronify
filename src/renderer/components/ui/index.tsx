import React from 'react'
import { motion } from 'framer-motion'

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function Card({
  children,
  className,
  onClick
}: {
  children: React.ReactNode
  className?: string
  onClick?: () => void
}): JSX.Element {
  return (
    <motion.div
      onClick={onClick}
      whileHover={onClick ? { y: -2 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className={cn(
        'rounded-2xl border border-border bg-surface p-5 shadow-card',
        onClick && 'cursor-pointer hover:border-accent/50',
        className
      )}
    >
      {children}
    </motion.div>
  )
}

export function SectionTitle({
  children,
  action
}: {
  children: React.ReactNode
  action?: React.ReactNode
}): JSX.Element {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{children}</h2>
      {action}
    </div>
  )
}

export function Stat({
  label,
  value,
  sub,
  accent
}: {
  label: string
  value: string
  sub?: React.ReactNode
  accent?: boolean
}): JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
      <span className={cn('text-2xl font-semibold tabular-nums', accent && 'text-accent')}>
        {value}
      </span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  )
}

export function Trend({ delta }: { delta: number | null }): JSX.Element {
  if (delta === null) return <span className="text-xs text-muted">—</span>
  const pct = Math.round(delta * 100)
  const up = pct >= 0
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-xs font-medium',
        up ? 'text-negative' : 'text-positive'
      )}
      title="rispetto al periodo precedente"
    >
      {up ? '▲' : '▼'} {Math.abs(pct)}%
    </span>
  )
}

export function Badge({
  children,
  color
}: {
  children: React.ReactNode
  color?: string
}): JSX.Element {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
      style={{
        background: color ? `${color}22` : 'var(--pt-surface-2)',
        color: color ?? 'var(--pt-muted)'
      }}
    >
      {color && <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />}
      {children}
    </span>
  )
}

export function Button({
  children,
  onClick,
  variant = 'default',
  className,
  disabled
}: {
  children: React.ReactNode
  onClick?: () => void
  variant?: 'default' | 'primary' | 'ghost'
  className?: string
  disabled?: boolean
}): JSX.Element {
  const styles = {
    default: 'border border-border bg-surface hover:bg-surface-2',
    primary: 'bg-accent text-white hover:opacity-90',
    ghost: 'hover:bg-surface-2'
  }[variant]
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.96 }}
      whileHover={disabled ? undefined : { scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={cn(
        'no-drag inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        styles,
        className
      )}
    >
      {children}
    </motion.button>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (v: T) => void
}): JSX.Element {
  return (
    <div className="no-drag inline-flex rounded-xl border border-border bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-sm font-medium transition',
            value === o.value ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Spinner(): JSX.Element {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
    </div>
  )
}

export function EmptyState({
  icon = '✨',
  title,
  body
}: {
  icon?: string
  title: string
  body?: string
}): JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <div className="text-3xl">{icon}</div>
      <div className="text-sm font-medium">{title}</div>
      {body && <div className="max-w-sm text-sm text-muted">{body}</div>}
    </div>
  )
}

export function AppIcon({
  name,
  isGame,
  icon,
  size = 36
}: {
  name: string
  isGame?: boolean
  icon?: string | null
  size?: number
}): JSX.Element {
  // Real extracted app icon (base64 data URL) when available.
  if (icon) {
    return (
      <img
        src={icon}
        alt={name}
        width={size}
        height={size}
        className="shrink-0 rounded-lg object-contain"
        style={{ width: size, height: size }}
      />
    )
  }
  const letter = (name || '?').trim().charAt(0).toUpperCase()
  // Deterministic hue from the name so each app gets a stable color.
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  const hue = hash % 360
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-xl font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(135deg, hsl(${hue} 60% 52%), hsl(${(hue + 40) % 360} 64% 44%))`
      }}
    >
      {isGame ? '🎮' : letter}
    </div>
  )
}
