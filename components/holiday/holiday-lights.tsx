import { HOLIDAY_THEME } from '@/lib/holiday'

const COLORS = [
  'var(--color-holiday-red)',
  'var(--color-holiday-green)',
  'var(--color-holiday-gold)',
  'var(--color-holiday-blue)',
]

const BULBS = Array.from({ length: 40 }, (_, i) => i)

export function HolidayLights() {
  if (!HOLIDAY_THEME) return null

  return (
    <div
      aria-hidden="true"
      className="holiday-wire pointer-events-none absolute inset-x-0 bottom-0 flex h-3 translate-y-full justify-between overflow-hidden px-2"
    >
      {BULBS.map((i) => (
        <span
          key={i}
          className={`holiday-bulb mt-0.5 h-2 w-1.5 shrink-0 rounded-full ${i >= 20 ? 'hidden md:block' : ''}`}
          style={{
            background: COLORS[i % COLORS.length],
            color: COLORS[i % COLORS.length],
            animationDelay: `${(i % 4) * 0.4}s`,
          }}
        />
      ))}
    </div>
  )
}
