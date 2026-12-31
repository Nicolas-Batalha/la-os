/** The laço mark: two circles that meet, each keeping its colour, with a third in common. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size * 1.55} height={size} viewBox="0 0 62 40" aria-hidden focusable="false">
      <circle cx="20" cy="20" r="18" fill="#F0616D" />
      <circle cx="42" cy="20" r="18" fill="#8B7BE8" />
      <path d="M31 4.9a18 18 0 0 1 0 30.2 18 18 0 0 1 0-30.2z" fill="#C9384A" />
    </svg>
  )
}

/** Mark + wordmark; the visible text is the name screen readers hear. */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size} />
      <span style={{ fontFamily: 'var(--f-display)', fontWeight: 900, fontSize: size * 0.95, letterSpacing: '-0.02em', color: 'var(--c-text)' }}>
        laço
      </span>
    </span>
  )
}
