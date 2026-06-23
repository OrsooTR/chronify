// Chronify logo — recreated as crisp SVG (clock + motion lines) so it renders
// sharp at any size and follows the theme. The mark echoes the sent logo: a
// speedometer-style clock with speed streaks, in the brand purple gradient.

export function ChronifyMark({ size = 28 }: { size?: number }): JSX.Element {
  const id = 'cm-' + size
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={id} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c77dff" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      {/* speed streaks */}
      <rect x="0" y="26" width="11" height="3.4" rx="1.7" fill={`url(#${id})`} opacity="0.55" />
      <rect x="2" y="33" width="8" height="3.4" rx="1.7" fill={`url(#${id})`} opacity="0.4" />
      {/* open clock ring forming a C */}
      <path
        d="M44 13 A24 24 0 1 0 44 51"
        stroke={`url(#${id})`}
        strokeWidth="7"
        strokeLinecap="round"
      />
      {/* clock face */}
      <circle cx="32" cy="32" r="14" fill="var(--pt-surface)" stroke={`url(#${id})`} strokeWidth="2.5" />
      {/* hand */}
      <path d="M32 32 L41 26" stroke="var(--pt-fg)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="32" r="2.4" fill="var(--pt-fg)" />
    </svg>
  )
}

// If the user drops their own logo at src/renderer/assets/logo.{png,svg,...}
// it is used verbatim; otherwise we fall back to the crisp SVG recreation.
const userLogos = import.meta.glob('../assets/logo.{png,jpg,jpeg,webp,svg}', {
  eager: true,
  query: '?url',
  import: 'default'
})
const userLogoUrl = Object.values(userLogos)[0] as string | undefined

export function ChronifyLogo({ size = 28 }: { size?: number }): JSX.Element {
  if (userLogoUrl) {
    return <img src={userLogoUrl} alt="Chronify" style={{ height: size + 6 }} className="w-auto" />
  }
  return (
    <div className="flex items-center gap-2.5">
      <ChronifyMark size={size} />
      <span
        className="text-[17px] font-bold tracking-tight"
        style={{
          background: 'linear-gradient(120deg, var(--pt-fg), var(--pt-accent))',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}
      >
        Chronify
      </span>
    </div>
  )
}
