'use client'

import { cn } from '@/lib/utils'

type TileGridProps = {
  count: number
  columns: number
  labelOffset?: number
  picked?: number[]
  highlighted?: number[]
  onToggle?: (tile: number) => void
  maxPicks?: number
  ariaLabel: string
  highlightTone?: 'danger' | 'success'
}

export function TileGrid({
  count,
  columns,
  labelOffset = 0,
  picked = [],
  highlighted = [],
  onToggle,
  maxPicks,
  ariaLabel,
  highlightTone = 'danger',
}: TileGridProps) {
  const interactive = Boolean(onToggle)
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: count }, (_, i) => {
        const tile = i + labelOffset
        const isPicked = picked.includes(tile)
        const isHighlighted = highlighted.includes(tile)
        const atLimit = maxPicks !== undefined && picked.length >= maxPicks && !isPicked
        const both = isPicked && isHighlighted
        const className = cn(
          'aspect-square rounded-md border text-xs font-mono font-semibold flex items-center justify-center transition-colors',
          'border-border/50 bg-secondary/40 text-muted-foreground',
          isHighlighted && highlightTone === 'danger' && 'border-destructive-foreground/60 bg-destructive/40 text-foreground',
          isHighlighted && highlightTone === 'success' && 'border-emerald-400/60 bg-emerald-500/25 text-foreground',
          isPicked && !isHighlighted && 'border-sky-400/70 bg-sky-500/20 text-foreground',
          both && 'ring-2 ring-sky-400 ring-offset-1 ring-offset-background',
          interactive && !atLimit && 'hover:border-sky-400/60 cursor-pointer',
          atLimit && 'opacity-40',
        )
        const label = labelOffset === 0 ? '' : String(tile)
        if (!interactive) {
          return (
            <div key={tile} className={className} aria-label={`Tile ${tile}${isHighlighted ? ', marked' : ''}${isPicked ? ', picked' : ''}`}>
              {label}
            </div>
          )
        }
        return (
          <button
            key={tile}
            type="button"
            aria-pressed={isPicked}
            aria-label={`Tile ${tile}`}
            disabled={atLimit}
            onClick={() => onToggle?.(tile)}
            className={className}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
