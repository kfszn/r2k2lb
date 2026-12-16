'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Sparkles } from 'lucide-react'

export type Movement = number | 'new'

/**
 * Calls `refresh` every `intervalMs` while the tab is visible, and once immediately
 * when the tab comes back into view, so background tabs don't hammer the APIs.
 */
export function useLivePoll(refresh: () => void | Promise<void>, intervalMs: number, enabled = true) {
  const refreshRef = useRef(refresh)
  refreshRef.current = refresh

  useEffect(() => {
    if (!enabled || intervalMs <= 0) return
    let inFlight = false
    const tick = async () => {
      if (inFlight || document.visibilityState !== 'visible') return
      inFlight = true
      try {
        await refreshRef.current()
      } finally {
        inFlight = false
      }
    }
    const interval = setInterval(tick, intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs, enabled])
}

interface RankedItem {
  id: string
  value: number
}

/**
 * Compares each refresh with the previous one to find who climbed, who dropped,
 * who just appeared, and whose wager went up. Movement sticks until the next change
 * so arrows don't vanish after a quiet refresh. `resetKey` (e.g. the period) clears it.
 */
export function useRankMovement(items: RankedItem[], resetKey: string) {
  const itemsRef = useRef(items)
  itemsRef.current = items
  const previous = useRef<{ key: string; ranks: Map<string, number>; values: Map<string, number> } | null>(null)
  const [movement, setMovement] = useState<Map<string, Movement>>(new Map())
  const [bumped, setBumped] = useState<Set<string>>(new Set())

  const signature = items.map((it) => `${it.id}:${it.value}`).join('|')

  useEffect(() => {
    const current = itemsRef.current
    if (current.length === 0) return
    const ranks = new Map(current.map((it, i) => [it.id, i]))
    const values = new Map(current.map((it) => [it.id, it.value]))
    const before = previous.current
    previous.current = { key: resetKey, ranks, values }

    if (!before || before.key !== resetKey) {
      setMovement(new Map())
      setBumped(new Set())
      return
    }

    const nextMovement = new Map<string, Movement>()
    const nextBumped = new Set<string>()
    for (const it of current) {
      const oldRank = before.ranks.get(it.id)
      const newRank = ranks.get(it.id)!
      if (oldRank === undefined) {
        nextMovement.set(it.id, 'new')
        nextBumped.add(it.id)
        continue
      }
      if (oldRank !== newRank) nextMovement.set(it.id, oldRank - newRank)
      if (it.value > (before.values.get(it.id) ?? 0)) nextBumped.add(it.id)
    }
    if (nextMovement.size > 0) setMovement(nextMovement)
    setBumped(nextBumped)
  }, [signature, resetKey])

  useEffect(() => {
    if (bumped.size === 0) return
    const timeout = setTimeout(() => setBumped(new Set()), 2400)
    return () => clearTimeout(timeout)
  }, [bumped])

  return { movement, bumped }
}

export function MovementBadge({ movement }: { movement?: Movement }) {
  if (movement === undefined || movement === 0) return null
  if (movement === 'new') {
    return (
      <span className="inline-flex flex-shrink-0 items-center gap-0.5 rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
        <Sparkles className="h-3 w-3" aria-hidden />
        New
      </span>
    )
  }
  const up = movement > 0
  return (
    <span
      className={`inline-flex flex-shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
        up ? 'bg-primary/15 text-primary' : 'bg-destructive/15 text-destructive'
      }`}
    >
      {up ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />}
      {Math.abs(movement)}
      <span className="sr-only">{up ? ' places up' : ' places down'}</span>
    </span>
  )
}

function formatAgo(seconds: number) {
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ago`
}

/** Pulsing LIVE pill with a ticking "updated Xs ago" readout. */
export function LiveStatus({
  updatedAt,
  refreshing = false,
  ended = false,
  intervalMs = 60_000,
}: {
  updatedAt: Date | null
  refreshing?: boolean
  ended?: boolean
  intervalMs?: number
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (ended) return
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [ended])

  if (ended) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Final Results
      </span>
    )
  }

  const seconds = updatedAt ? Math.max(0, Math.floor((now - updatedAt.getTime()) / 1000)) : null
  const elapsedMs = updatedAt ? Math.max(0, now - updatedAt.getTime()) : 0
  const progress = intervalMs > 0 ? Math.min(1, elapsedMs / intervalMs) : 0
  const nextIn = Math.max(0, Math.ceil((intervalMs - elapsedMs) / 1000))

  return (
    <span
      className="relative inline-flex items-center gap-2.5 overflow-hidden rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary shadow-[0_0_24px_-6px_var(--primary)]"
      aria-live="polite"
    >
      <span className="relative flex h-2.5 w-2.5" aria-hidden>
        <span className="lb-live-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
      </span>
      Live
      <span className="font-mono normal-case tracking-normal text-muted-foreground" suppressHydrationWarning>
        {refreshing
          ? 'updating…'
          : seconds === null
            ? 'connecting…'
            : `updated ${formatAgo(seconds)} · next in ${nextIn}s`}
      </span>
      {updatedAt && !refreshing && (
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-0.5 bg-primary transition-[width] duration-1000 ease-linear"
          style={{ width: `${(1 - progress) * 100}%` }}
        />
      )}
    </span>
  )
}

/** Eases a number toward its new value so totals visibly tick up on refresh. */
export function useCountUp(target: number, durationMs = 900) {
  const [display, setDisplay] = useState(target)
  const fromRef = useRef(target)

  useEffect(() => {
    const from = fromRef.current
    if (from === target) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fromRef.current = target
      setDisplay(target)
      return
    }
    const start = performance.now()
    let frame = 0
    const step = (t: number) => {
      const progress = Math.min(1, (t - start) / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      const value = from + (target - from) * eased
      fromRef.current = value
      setDisplay(value)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, durationMs])

  return display
}

/** Isolated so the per-frame tween only re-renders this text, not the whole board. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const display = useCountUp(value)
  return <span className="tabular-nums">{format(display)}</span>
}
