import { HOLIDAY_THEME } from '@/lib/holiday'

const FLAKE_COUNT = 36

// Deterministic pseudo-random values so server and client markup match.
const flakes = Array.from({ length: FLAKE_COUNT }, (_, i) => {
  const seed = (i * 9301 + 49297) % 233280
  const r = seed / 233280
  return {
    left: (i * 137.5) % 100,
    size: 2 + Math.round(r * 4),
    duration: 9 + Math.round(r * 10),
    delay: -Math.round(((i * 7) % 19) + r * 5),
    opacity: 0.35 + r * 0.5,
    hideOnMobile: i % 2 === 1,
  }
})

export default function Snowfall() {
  if (!HOLIDAY_THEME) return null

  return (
    <div aria-hidden="true" className="snowfall pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className={`snowflake ${f.hideOnMobile ? 'hidden sm:block' : 'block'}`}
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s, ${f.duration / 3}s`,
            animationDelay: `${f.delay}s, ${f.delay}s`,
          }}
        />
      ))}
    </div>
  )
}
