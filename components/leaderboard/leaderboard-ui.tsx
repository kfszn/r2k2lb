'use client'

import { useState, type ReactNode } from 'react'
import { Crown, Medal, Trophy } from 'lucide-react'
import { MovementBadge, type Movement } from './live'

// ---------------------------------------------------------------------------
// Animated futuristic backdrop — fixed, non-interactive
// ---------------------------------------------------------------------------
export function LeaderboardBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* base wash */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-background" />
      {/* perspective grid */}
      <div className="lb-grid absolute inset-x-0 top-0 h-[70vh]" />
      {/* aurora orbs */}
      <div className="lb-orb absolute -top-24 -left-24 h-96 w-96 rounded-full bg-primary/25" />
      <div
        className="lb-orb absolute top-1/3 -right-32 h-[28rem] w-[28rem] rounded-full bg-accent/20"
        style={{ animationDelay: '2s' }}
      />
      <div
        className="lb-orb absolute bottom-0 left-1/4 h-80 w-80 rounded-full bg-primary/15"
        style={{ animationDelay: '4s' }}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Rank medallion
// ---------------------------------------------------------------------------
const TIER = {
  1: {
    label: '1st',
    text: 'text-yellow-300',
    ring: 'ring-yellow-400/60',
    glow: 'shadow-[0_0_50px_-6px_rgba(250,204,21,0.55)]',
    chip: 'bg-yellow-400/10 border-yellow-400/30 text-yellow-300',
    grad: 'from-yellow-300 to-amber-500',
    Icon: Crown,
  },
  2: {
    label: '2nd',
    text: 'text-slate-200',
    ring: 'ring-slate-300/50',
    glow: 'shadow-[0_0_40px_-10px_rgba(203,213,225,0.4)]',
    chip: 'bg-slate-300/10 border-slate-300/25 text-slate-200',
    grad: 'from-slate-200 to-slate-400',
    Icon: Medal,
  },
  3: {
    label: '3rd',
    text: 'text-amber-400',
    ring: 'ring-amber-600/50',
    glow: 'shadow-[0_0_40px_-10px_rgba(217,119,6,0.4)]',
    chip: 'bg-amber-600/10 border-amber-600/25 text-amber-400',
    grad: 'from-amber-400 to-amber-700',
    Icon: Medal,
  },
} as const

export function RankBadge({ rank }: { rank: number }) {
  const tier = TIER[rank as 1 | 2 | 3]
  if (tier) {
    return (
      <span
        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${tier.grad} text-sm font-black text-background shadow-lg`}
      >
        {rank}
      </span>
    )
  }
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border/60 bg-muted/40 font-mono text-sm font-bold text-muted-foreground">
      {rank}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Stat card
// ---------------------------------------------------------------------------
export function StatCard({
  label,
  value,
  icon,
  tone = 'primary',
  className = '',
}: {
  label: string
  value: ReactNode
  icon: ReactNode
  tone?: 'primary' | 'accent' | 'destructive'
  className?: string
}) {
  const toneMap = {
    primary: { border: 'border-primary/25', text: 'text-primary', icon: 'text-primary/50', bar: 'bg-primary' },
    accent: { border: 'border-accent/30', text: 'text-accent', icon: 'text-accent/50', bar: 'bg-accent' },
    destructive: { border: 'border-destructive/30', text: 'text-destructive', icon: 'text-destructive/50', bar: 'bg-destructive' },
  }[tone]

  return (
    <div className={`lb-card group relative overflow-hidden rounded-xl border ${toneMap.border} ${className}`}>
      <div className={`absolute left-0 top-0 h-full w-0.5 ${toneMap.bar} opacity-70`} />
      <div className="flex items-center justify-between gap-2 px-4 py-3.5">
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
          <p className={`truncate font-mono text-xl font-bold tabular-nums ${toneMap.text}`}>{value}</p>
        </div>
        <span className={`flex-shrink-0 transition-transform duration-300 group-hover:scale-110 ${toneMap.icon}`}>{icon}</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Deterministic initials avatar — used whenever a player has no real rank
// badge to show (e.g. Roobet's own API has no icon art for level-0/unranked
// players), so every player still gets a distinct, identity-linked badge
// instead of every unranked player collapsing into the same generic icon.
// ---------------------------------------------------------------------------
const INITIALS_GRADIENTS = [
  'from-primary/70 to-accent/70',
  'from-amber-400/70 to-orange-600/70',
  'from-sky-400/70 to-blue-600/70',
  'from-fuchsia-400/70 to-purple-600/70',
  'from-emerald-400/70 to-teal-600/70',
  'from-rose-400/70 to-red-600/70',
]

function hashSeed(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

function getInitialsGradient(seed: string): string {
  return INITIALS_GRADIENTS[hashSeed(seed) % INITIALS_GRADIENTS.length]
}

function getInitials(name: string): string {
  const clean = name.replace(/\*/g, '').trim()
  return clean.slice(0, 2).toUpperCase() || '?'
}

function InitialsAvatar({ name, className = '' }: { name: string; className?: string }) {
  return (
    <div
      className={`absolute inset-0 flex items-center justify-center bg-gradient-to-br font-black text-background ${getInitialsGradient(name)} ${className}`}
    >
      {getInitials(name)}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Weighted / raw wager popover (hover, keyboard focus, or tap)
// ---------------------------------------------------------------------------
function WagerBreakdown({
  wagered,
  rawWagered,
  side = 'top',
}: {
  wagered: string
  rawWagered: string
  side?: 'top' | 'left'
}) {
  const position =
    side === 'left'
      ? 'right-full top-1/2 mr-3 -translate-y-1/2'
      : 'bottom-full left-1/2 mb-2 -translate-x-1/2'
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute z-30 flex w-max flex-col gap-1 rounded-lg border border-border/60 bg-popover/95 px-3 py-2 text-left text-xs text-popover-foreground opacity-0 shadow-xl backdrop-blur-xl transition-opacity duration-150 group-hover/wager:opacity-100 group-focus/wager:opacity-100 ${position}`}
    >
      <span className="flex items-center justify-between gap-6">
        <span className="text-muted-foreground">Weighted</span>
        <span className="font-mono font-semibold tabular-nums">{wagered}</span>
      </span>
      <span className="flex items-center justify-between gap-6">
        <span className="text-muted-foreground">Raw</span>
        <span className="font-sans italic tabular-nums">{rawWagered}</span>
      </span>
    </span>
  )
}

// ---------------------------------------------------------------------------
// Podium card (top 3)
// ---------------------------------------------------------------------------
export function PodiumCard({
  rank,
  name,
  avatar,
  wagered,
  rawWagered,
  prize,
  fallback,
  size = 'md',
  movement,
  bumped = false,
  gap,
}: {
  rank: 1 | 2 | 3
  name: string
  avatar: string
  wagered: string
  rawWagered?: string
  prize: ReactNode
  fallback: string
  size?: 'sm' | 'md' | 'lg'
  movement?: Movement
  bumped?: boolean
  share?: number
  gap?: string
}) {
  const [imgError, setImgError] = useState(false)
  const tier = TIER[rank]
  const isFirst = rank === 1
  const hasRealAvatar = Boolean(avatar) && !imgError

  const avatarSize = size === 'lg' ? 'h-24 w-24' : size === 'sm' ? 'h-14 w-14' : 'h-16 w-16'
  const pad = size === 'lg' ? 'p-6 pt-8' : size === 'sm' ? 'p-4 pt-6' : 'p-5 pt-7'

  return (
    <div
      className={`relative rounded-2xl ${isFirst ? 'lb-ring lb-shimmer' : ''} ${tier.glow} transition-transform duration-300 hover:-translate-y-1.5`}
    >
      <div className={`relative flex flex-col items-center gap-3 rounded-2xl border ${isFirst ? 'border-transparent' : 'border-border/50'} bg-card/70 text-center backdrop-blur-xl ${pad}`}>
        {/* floating rank numeral */}
        <span
          className={`pointer-events-none absolute right-3 top-2 select-none font-mono text-5xl font-black leading-none ${tier.text} opacity-10`}
        >
          {rank}
        </span>

        <div className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] ${tier.text}`}>
          <tier.Icon className={`${size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5'}`} />
          {tier.label} Place
        </div>

        <div className={`relative ${avatarSize}`}>
          {hasRealAvatar ? (
            <img
              src={avatar}
              alt={name}
              className="absolute inset-0 h-full w-full object-contain drop-shadow-lg"
              crossOrigin="anonymous"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="absolute inset-0 overflow-hidden [clip-path:polygon(25%_2%,75%_2%,100%_50%,75%_98%,25%_98%,0%_50%)]">
              <InitialsAvatar name={name} className={size === 'lg' ? 'text-xl' : 'text-sm'} />
            </div>
          )}
        </div>

        <div className="flex w-full min-w-0 items-center justify-center gap-2">
          <p className={`truncate font-bold text-foreground ${size === 'lg' ? 'text-xl' : 'text-sm'}`}>{name}</p>
          <MovementBadge movement={movement} />
        </div>

        <div className="w-full space-y-1.5">
          <div
            tabIndex={rawWagered ? 0 : undefined}
            aria-label={rawWagered ? `Wagered ${wagered} weighted, ${rawWagered} raw` : undefined}
            className={`group/wager relative flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${rawWagered ? 'cursor-help hover:bg-muted/60' : ''} ${bumped ? 'lb-bump' : ''}`}
          >
            <span className="text-muted-foreground">Wagered</span>
            <span className="font-mono font-semibold tabular-nums text-foreground">{wagered}</span>
            {rawWagered && <WagerBreakdown wagered={wagered} rawWagered={rawWagered} />}
          </div>
          <div className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${tier.chip}`}>
            <span className="opacity-80">Prize</span>
            <span className={`font-bold ${size === 'lg' ? 'text-base' : ''}`}>{prize}</span>
          </div>
          {gap && (
            <p className={`pt-0.5 font-mono text-[11px] ${isFirst ? 'text-primary' : 'text-muted-foreground'}`}>{gap}</p>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Player row (rank 4+)
// ---------------------------------------------------------------------------
export function PlayerRow({
  rank,
  name,
  avatar,
  wagered,
  rawWagered,
  prize,
  fallback,
  movement,
  bumped = false,
  share,
  gap,
}: {
  rank: number
  name: string
  avatar: string
  wagered: string
  rawWagered?: string
  prize: ReactNode
  fallback: string
  movement?: Movement
  bumped?: boolean
  share?: number
  gap?: string
}) {
  const [imgError, setImgError] = useState(false)
  const hasRealAvatar = Boolean(avatar) && !imgError
  return (
    <div
      className={`group relative grid grid-cols-[56px_1fr_130px_100px] items-center px-4 py-3 transition-colors hover:bg-primary/5 ${bumped ? 'lb-bump' : ''}`}
    >
      {share !== undefined && (
        <div
          aria-hidden
          className="lb-share pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-primary/15 to-primary/0 transition-[width] duration-1000 ease-out"
          style={{ width: `${Math.max(2, Math.min(100, share * 100))}%` }}
        />
      )}
      {/* hover accent line */}
      <div className="absolute left-0 top-0 h-full w-0.5 origin-top scale-y-0 bg-primary transition-transform duration-200 group-hover:scale-y-100" />
      <div className="flex items-center">
        <RankBadge rank={rank} />
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative h-9 w-9 flex-shrink-0">
          {hasRealAvatar ? (
            <img
              src={avatar}
              alt={name}
              className="absolute inset-0 h-full w-full object-contain"
              crossOrigin="anonymous"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="absolute inset-0 overflow-hidden [clip-path:polygon(25%_2%,75%_2%,100%_50%,75%_98%,25%_98%,0%_50%)]">
              <InitialsAvatar name={name} className="text-xs" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-sm font-semibold">{name}</p>
            <MovementBadge movement={movement} />
          </div>
          {gap && <p className="truncate font-mono text-[11px] text-muted-foreground">{gap}</p>}
        </div>
      </div>
      <div className="flex justify-end">
        <div
          tabIndex={rawWagered ? 0 : undefined}
          aria-label={rawWagered ? `Wagered ${wagered} weighted, ${rawWagered} raw` : undefined}
          className={`group/wager relative rounded-md px-1.5 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${rawWagered ? 'cursor-help hover:bg-muted/50' : ''}`}
        >
          <p className="font-mono text-sm font-semibold tabular-nums text-foreground">{wagered}</p>
          {rawWagered && <WagerBreakdown wagered={wagered} rawWagered={rawWagered} side="left" />}
        </div>
      </div>
      <p className="text-right font-mono text-sm font-bold tabular-nums text-accent">{prize}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Table header (matches PlayerRow grid)
// ---------------------------------------------------------------------------
export function TableHeader() {
  return (
    <div className="grid grid-cols-[56px_1fr_130px_100px] border-b border-border/50 bg-muted/30 px-4 py-3">
      <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Rank</span>
      <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Player</span>
      <span className="text-right text-[11px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Wagered</span>
      <span className="text-right text-[11px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Prize</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Prize badge (hero total)
// ---------------------------------------------------------------------------
export function PrizePool({ total }: { total: ReactNode }) {
  return (
    <div className="lb-ring inline-flex items-center gap-3 rounded-full border border-transparent bg-card/60 px-7 py-3 backdrop-blur-xl">
      <Trophy className="h-6 w-6 text-primary" />
      <span className="neon-text font-mono text-3xl font-black tabular-nums text-primary">{total}</span>
    </div>
  )
}
