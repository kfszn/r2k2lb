'use client'

import { cn } from '@/lib/utils'
import { STAKE_PLINKO, cardValue, isNatural } from '@/lib/verifier/registry'
import type { Card, GameParams, Outcome } from '@/lib/verifier/types'
import { TileGrid } from './tile-grid'

export function PlayingCard({ card, small }: { card: Card; small?: boolean }) {
  const red = card.suit === '♥' || card.suit === '♦'
  return (
    <div
      className={cn(
        'rounded-md border border-border/60 bg-foreground font-mono font-bold flex flex-col items-center justify-center leading-none',
        small ? 'h-10 w-7 text-xs' : 'h-16 w-11 text-base',
        red ? 'text-red-600' : 'text-background',
      )}
      aria-label={`${card.rank} of ${card.suit}`}
    >
      <span>{card.rank}</span>
      <span aria-hidden="true">{card.suit}</span>
    </div>
  )
}

function handTotal(cards: Card[]) {
  let total = cards.reduce((sum, c) => sum + cardValue(c), 0)
  let aces = cards.filter((c) => c.rank === 'A').length
  while (total > 21 && aces > 0) {
    total -= 10
    aces -= 1
  }
  return total
}

export function OutcomeView({ outcome, params }: { outcome: Outcome; params: GameParams }) {
  switch (outcome.game) {
    case 'dice':
      return (
        <div className="flex flex-col items-center gap-2 py-4">
          <span className="text-xs uppercase tracking-widest text-muted-foreground">Roll</span>
          <span className="font-mono text-6xl font-black tabular-nums text-sky-300">{outcome.roll.toFixed(2)}</span>
          <div className="w-full max-w-md h-2 rounded-full bg-secondary relative mt-2" aria-hidden="true">
            <div className="absolute top-1/2 -translate-y-1/2 h-4 w-1 rounded bg-sky-300" style={{ left: `${outcome.roll}%` }} />
          </div>
          <div className="flex w-full max-w-md justify-between text-xs text-muted-foreground font-mono">
            <span>0</span>
            <span>50</span>
            <span>100</span>
          </div>
        </div>
      )
    case 'limbo':
      return (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <span className="text-xs uppercase tracking-widest text-muted-foreground">Multiplier</span>
          <span className="font-mono text-6xl font-black tabular-nums text-sky-300 break-all">
            {outcome.multiplier.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x
          </span>
          <p className="text-sm text-muted-foreground text-pretty">
            Any target up to <span className="font-mono text-foreground">{outcome.multiplier.toFixed(2)}x</span> would have won this bet.
          </p>
        </div>
      )
    case 'mines':
      return (
        <div className="flex flex-col gap-3 items-center">
          <div className="w-full max-w-xs">
            <TileGrid count={25} columns={5} highlighted={outcome.mines} ariaLabel="Mine positions" />
          </div>
          <p className="text-sm text-muted-foreground text-center">
            Mines on tiles <span className="font-mono text-foreground">{outcome.mines.map((m) => m + 1).join(', ')}</span>{' '}
            (numbered 1 to 25, left to right, top to bottom)
          </p>
        </div>
      )
    case 'keno':
      return (
        <div className="flex flex-col gap-3 items-center">
          <div className="w-full max-w-md">
            <TileGrid count={40} columns={8} labelOffset={1} highlighted={outcome.drawn} highlightTone="success" ariaLabel="Drawn numbers" />
          </div>
          <p className="text-sm text-muted-foreground text-center">
            Draw order: <span className="font-mono text-foreground">{outcome.drawn.join(', ')}</span>
          </p>
        </div>
      )
    case 'plinko': {
      const table = STAKE_PLINKO[params.plinkoRisk][params.plinkoRows]
      return (
        <div className="flex flex-col gap-4 items-center">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-5xl font-black text-sky-300">{outcome.multiplier}x</span>
            <span className="text-sm text-muted-foreground">bucket {outcome.bucket}</span>
          </div>
          <div className="flex w-full gap-1 overflow-x-auto pb-1">
            {table.map((m, i) => (
              <div
                key={i}
                className={cn(
                  'flex-1 min-w-9 rounded-md border px-1 py-2 text-center font-mono text-xs',
                  i === outcome.bucket ? 'border-sky-300 bg-sky-500/25 text-foreground font-bold' : 'border-border/40 text-muted-foreground',
                )}
              >
                {m}x
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground text-center">
            Path: <span className="font-mono text-foreground">{outcome.path.map((p) => (p ? 'R' : 'L')).join(' ')}</span>
          </p>
        </div>
      )
    }
    case 'blackjack': {
      const [p1, d1, p2, d2] = outcome.cards
      const player = [p1, p2]
      const dealer = [d1, d2]
      return (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Player {handTotal(player)}
                {isNatural(p1, p2) && ' · Blackjack'}
              </span>
              <div className="flex gap-2">
                {player.map((c, i) => (
                  <PlayingCard key={i} card={c} />
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Dealer {handTotal(dealer)}
                {isNatural(d1, d2) && ' · Blackjack'}
              </span>
              <div className="flex gap-2">
                {dealer.map((c, i) => (
                  <PlayingCard key={i} card={c} />
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Next cards in the shoe (hits, splits, doubles)</span>
            <div className="flex flex-wrap gap-1.5">
              {outcome.cards.slice(4).map((c, i) => (
                <PlayingCard key={i} card={c} small />
              ))}
            </div>
          </div>
        </div>
      )
    }
  }
}
