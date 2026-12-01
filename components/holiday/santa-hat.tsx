import { cn } from '@/lib/utils'

import type { CSSProperties } from 'react'

export function SantaHat({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 64 50"
      aria-hidden="true"
      className={cn('pointer-events-none', className)}
      style={style}
    >
      <path
        d="M7 40 C 12 20, 28 5, 45 8 C 54 10, 59 17, 58 26 C 53 20, 47 19, 42 23 C 46 29, 52 35, 57 40 Z"
        fill="var(--color-holiday-red)"
      />
      <path
        d="M42 23 C 46 29, 52 35, 57 40 L 49 40 C 46 34, 43 28, 42 23 Z"
        fill="var(--color-holiday-red-dark)"
      />
      <rect x="2" y="36" width="60" height="12" rx="6" fill="var(--color-snow)" />
      <circle cx="58" cy="26" r="6" fill="var(--color-snow)" />
    </svg>
  )
}
