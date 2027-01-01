'use client'

import { useMemo, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { computeOutcome, diceMultiplier, isNatural, minesMultiplier } from '@/lib/verifier/registry'
import type { GameId, GameParams, Outcome, Seeds, SiteId } from '@/lib/verifier/types'
import { TileGrid } from './tile-grid'
import { PlayingCard } from './outcome-view'

export const MAX_BATCH = 10000
const TABLE_ROWS = 200
const LIMBO_BUCKETS = [
  { label: 'under 2x', below: 2 },
  { label: '2x to 10x', below: 10 },
  { label: '10x to 100x', below: 100 },
  { label: '100x to 1,000x', below: 1000 },
  { label: '1,000x and up', below: Infinity },
]

type Row = { nonce: number; summary: React.ReactNode; hit: boolean | null; multiplier: number | null }

type BatchResult = {
  rows: Row[]
  total: number
  hits: number
  wagered: number
  returned: number
  longestLoss: number
  bestMultiplier: number
  distribution?: { label: string; count: number }[]
  note?: string
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

export function BatchTester({ site, game, seeds, params }: { site: SiteId; game: GameId; seeds: Seeds; params: GameParams }) {
  const [startNonce, setStartNonce] = useState('0')
  const [count, setCount] = useState('1000')
  const [bet, setBet] = useState('1')
  const [diceTarget, setDiceTarget] = useState('50.5')
  const [diceDirection, setDiceDirection] = useState<'over' | 'under'>('over')
  const [limboTarget, setLimboTarget] = useState('2')
  const [picks, setPicks] = useState<number[]>([])
  const [kenoMinHits, setKenoMinHits] = useState('3')
  const [customMultiplier, setCustomMultiplier] = useState('')
  const [progress, setProgress] = useState(0)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<BatchResult | null>(null)
  const [onlyHits, setOnlyHits] = useState(false)
  const cancelRef = useRef(false)

  const target = Number(diceTarget)
  const chance = diceDirection === 'over' ? 100 - target : target
  const limboTargetNum = Number(limboTarget)
  const limboChance = limboTargetNum > 0 ? (site === 'roobet' ? 98 : 99) / limboTargetNum : 0
  const minePicks = picks.filter((p) => p < 25)
  const kenoPicks = picks.filter((p) => p >= 1 && p <= 40)

  const suggestedMultiplier = useMemo(() => {
    if (game === 'dice') return diceMultiplier(chance)
    if (game === 'mines') return minesMultiplier(params.mines, minePicks.length)
    return null
  }, [game, chance, params.mines, minePicks.length])

  const multiplier = customMultiplier ? Number(customMultiplier) : (suggestedMultiplier ?? 0)

  const startNum = Number(startNonce)
  const countNum = Number(count)
  const betNum = Number(bet)
  const strategyReady =
    (game === 'dice' && target > 0 && target < 100) ||
    (game === 'limbo' && limboTargetNum >= 1.01 && limboTargetNum <= 1000000) ||
    (game === 'mines' && minePicks.length > 0) ||
    (game === 'keno' && kenoPicks.length > 0) ||
    game === 'plinko' ||
    game === 'blackjack'
  const valid =
    seeds.serverSeed.trim() &&
    seeds.clientSeed.trim() &&
    Number.isInteger(startNum) &&
    startNum >= 0 &&
    Number.isInteger(countNum) &&
    countNum >= 1 &&
    countNum <= MAX_BATCH &&
    betNum >= 0 &&
    strategyReady

  function togglePick(tile: number) {
    setPicks((prev) => (prev.includes(tile) ? prev.filter((p) => p !== tile) : [...prev, tile]))
  }

  function evaluate(outcome: Outcome): Omit<Row, 'nonce'> {
    switch (outcome.game) {
      case 'dice': {
        const hit = diceDirection === 'over' ? outcome.roll > target : outcome.roll < target
        return { summary: <span className="font-mono">{outcome.roll.toFixed(2)}</span>, hit, multiplier: hit ? multiplier : 0 }
      }
      case 'limbo': {
        const hit = outcome.multiplier >= limboTargetNum
        return { summary: <span className="font-mono">{outcome.multiplier.toFixed(2)}x</span>, hit, multiplier: hit ? limboTargetNum : 0 }
      }
      case 'mines': {
        const hit = !minePicks.some((p) => outcome.mines.includes(p))
        return { summary: <span className="font-mono">mines {outcome.mines.map((m) => m + 1).join(', ')}</span>, hit, multiplier: hit ? multiplier : 0 }
      }
      case 'keno': {
        const matched = kenoPicks.filter((p) => outcome.drawn.includes(p)).length
        const hit = matched >= Number(kenoMinHits)
        return { summary: <span className="font-mono">{matched} / {kenoPicks.length} matched</span>, hit, multiplier: customMultiplier ? (hit ? multiplier : 0) : null }
      }
      case 'plinko':
        return { summary: <span className="font-mono">bucket {outcome.bucket} · {outcome.multiplier}x</span>, hit: outcome.multiplier >= 1, multiplier: outcome.multiplier }
      case 'blackjack': {
        const [p1, d1, p2, d2] = outcome.cards
        const playerBJ = isNatural(p1, p2)
        const dealerBJ = isNatural(d1, d2)
        return {
          summary: (
            <span className="flex items-center gap-1">
              <PlayingCard card={p1} small />
              <PlayingCard card={p2} small />
              <span className="px-1 text-muted-foreground text-xs">vs</span>
              <PlayingCard card={d1} small />
              <PlayingCard card={d2} small />
            </span>
          ),
          hit: playerBJ && !dealerBJ,
          multiplier: playerBJ ? (dealerBJ ? 1 : 2.5) : null,
        }
      }
    }
  }

  async function run() {
    if (!valid) return
    cancelRef.current = false
    setRunning(true)
    setError(null)
    setResult(null)
    setProgress(0)
    const serverSeed = seeds.serverSeed.trim()
    const clientSeed = seeds.clientSeed.trim()
    const rows: Row[] = []
    let hits = 0
    let wagered = 0
    let returned = 0
    let lossStreak = 0
    let longestLoss = 0
    let bestMultiplier = 0
    const dist = new Map<string, number>()
    let dealerNaturals = 0
    try {
      for (let i = 0; i < countNum; i++) {
        if (cancelRef.current) break
        const nonce = startNum + i
        const outcome = await computeOutcome(site, game, serverSeed, clientSeed, nonce, params)
        const row = { nonce, ...evaluate(outcome) }
        if (row.hit) hits += 1
        if (row.multiplier !== null) {
          wagered += betNum
          returned += betNum * row.multiplier
          bestMultiplier = Math.max(bestMultiplier, row.multiplier)
        }
        if (row.hit) lossStreak = 0
        else {
          lossStreak += 1
          longestLoss = Math.max(longestLoss, lossStreak)
        }
        if (outcome.game === 'keno') {
          const m = kenoPicks.filter((p) => outcome.drawn.includes(p)).length
          dist.set(`${m} hits`, (dist.get(`${m} hits`) ?? 0) + 1)
        }
        if (outcome.game === 'limbo') {
          const bucket = LIMBO_BUCKETS.find((b) => outcome.multiplier < b.below)?.label ?? LIMBO_BUCKETS[LIMBO_BUCKETS.length - 1].label
          dist.set(bucket, (dist.get(bucket) ?? 0) + 1)
        }
        if (outcome.game === 'plinko') dist.set(`${outcome.multiplier}x`, (dist.get(`${outcome.multiplier}x`) ?? 0) + 1)
        if (outcome.game === 'blackjack' && isNatural(outcome.cards[1], outcome.cards[3])) dealerNaturals += 1
        rows.push(row)
        if (i % 100 === 99) {
          setProgress(i + 1)
          await new Promise((r) => setTimeout(r, 0))
        }
      }
      let distribution: BatchResult['distribution']
      if (game === 'limbo') {
        distribution = LIMBO_BUCKETS.map((b) => ({ label: b.label, count: dist.get(b.label) ?? 0 }))
      } else if (game === 'keno') {
        distribution = Array.from({ length: kenoPicks.length + 1 }, (_, m) => ({ label: `${m} hits`, count: dist.get(`${m} hits`) ?? 0 }))
      } else if (game === 'plinko') {
        distribution = [...dist.entries()].map(([label, c]) => ({ label, count: c })).sort((a, b) => parseFloat(b.label) - parseFloat(a.label))
      } else if (game === 'blackjack') {
        distribution = [
          { label: 'Player blackjacks', count: rows.filter((r) => r.multiplier !== null).length },
          { label: 'Dealer blackjacks', count: dealerNaturals },
        ]
      }
      setResult({
        rows,
        total: rows.length,
        hits,
        wagered,
        returned,
        longestLoss,
        bestMultiplier,
        distribution,
        note:
          game === 'blackjack'
            ? 'Only opening hands are simulated (deal order: player, dealer, player, dealer). Profit counts blackjacks only, because every other hand depends on how you play it.'
            : game === 'keno' && !customMultiplier
              ? 'Enter a payout multiplier to simulate profit. Keno payouts depend on the site and on how many numbers you pick.'
              : undefined,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Simulation failed.')
    } finally {
      setRunning(false)
    }
  }

  const visibleRows = result ? (onlyHits ? result.rows.filter((r) => r.hit) : result.rows).slice(0, TABLE_ROWS) : []
  const profit = result ? result.returned - result.wagered : 0

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field id="batch-start" label="Starting nonce">
          <Input id="batch-start" type="number" min={0} value={startNonce} onChange={(e) => setStartNonce(e.target.value)} className="font-mono" />
        </Field>
        <Field id="batch-count" label={`Bets to simulate (max ${MAX_BATCH.toLocaleString()})`}>
          <Input id="batch-count" type="number" min={1} max={MAX_BATCH} value={count} onChange={(e) => setCount(e.target.value)} className="font-mono" />
        </Field>
        <Field id="batch-bet" label="Bet size">
          <Input id="batch-bet" type="number" min={0} step="any" value={bet} onChange={(e) => setBet(e.target.value)} className="font-mono" />
        </Field>
      </div>

      <div className="rounded-xl border border-border/40 bg-secondary/20 p-4 flex flex-col gap-4">
        <p className="text-sm font-semibold">Strategy</p>
        {game === 'dice' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="dice-dir" label="Roll">
              <Select value={diceDirection} onValueChange={(v) => setDiceDirection(v as 'over' | 'under')}>
                <SelectTrigger id="dice-dir">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="over">Over</SelectItem>
                  <SelectItem value="under">Under</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field id="dice-target" label="Target">
              <Input id="dice-target" type="number" min={0.01} max={99.99} step={0.01} value={diceTarget} onChange={(e) => setDiceTarget(e.target.value)} className="font-mono" />
            </Field>
            <Field id="dice-mult" label={`Payout (win chance ${chance > 0 && chance < 100 ? chance.toFixed(2) : '-'}%)`}>
              <Input id="dice-mult" type="number" min={1} step="any" placeholder={String(suggestedMultiplier)} value={customMultiplier} onChange={(e) => setCustomMultiplier(e.target.value)} className="font-mono" />
            </Field>
          </div>
        )}

        {game === 'limbo' && (
          <div className="flex flex-col gap-3">
            <Field id="limbo-target" label={`Target multiplier (win chance ${limboChance > 0 && limboChance <= 100 ? limboChance.toFixed(4) : '-'}%)`}>
              <Input id="limbo-target" type="number" min={1.01} max={1000000} step={0.01} value={limboTarget} onChange={(e) => setLimboTarget(e.target.value)} className="font-mono sm:w-48" />
            </Field>
            <p className="text-sm text-muted-foreground leading-relaxed">A bet hits when the result is at or above your target, and pays the target.</p>
          </div>
        )}

        {game === 'mines' && (
          <div className="flex flex-col md:flex-row gap-6">
            <div className="w-full max-w-xs">
              <TileGrid count={25} columns={5} picked={minePicks} onToggle={togglePick} maxPicks={25 - params.mines} ariaLabel="Tiles to reveal" />
            </div>
            <div className="flex flex-col gap-3 text-sm text-muted-foreground leading-relaxed">
              <p>Pick the tiles you would reveal. A bet hits if none of them hide a mine.</p>
              <p>
                {minePicks.length} tile{minePicks.length === 1 ? '' : 's'} picked with {params.mines} mine{params.mines === 1 ? '' : 's'}.
              </p>
              <Field id="mines-mult" label="Cashout multiplier">
                <Input id="mines-mult" type="number" min={1} step="any" placeholder={String(suggestedMultiplier)} value={customMultiplier} onChange={(e) => setCustomMultiplier(e.target.value)} className="font-mono w-40" />
              </Field>
              {minePicks.length > 0 && (
                <Button variant="ghost" size="sm" className="self-start" onClick={() => setPicks([])}>
                  Clear picks
                </Button>
              )}
            </div>
          </div>
        )}

        {game === 'keno' && (
          <div className="flex flex-col md:flex-row gap-6">
            <div className="w-full max-w-md">
              <TileGrid count={40} columns={8} labelOffset={1} picked={kenoPicks} onToggle={togglePick} maxPicks={10} ariaLabel="Keno numbers" />
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground leading-relaxed">Pick up to 10 numbers.</p>
              <Field id="keno-min" label="Counts as a hit at">
                <Input id="keno-min" type="number" min={0} max={10} value={kenoMinHits} onChange={(e) => setKenoMinHits(e.target.value)} className="font-mono w-40" />
              </Field>
              <Field id="keno-mult" label="Payout multiplier (optional)">
                <Input id="keno-mult" type="number" min={0} step="any" value={customMultiplier} onChange={(e) => setCustomMultiplier(e.target.value)} className="font-mono w-40" />
              </Field>
              {kenoPicks.length > 0 && (
                <Button variant="ghost" size="sm" className="self-start" onClick={() => setPicks([])}>
                  Clear picks
                </Button>
              )}
            </div>
          </div>
        )}

        {game === 'plinko' && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every drop is paid from Stake&apos;s {params.plinkoRows}-row {params.plinkoRisk} risk table. A drop counts as a hit when it pays 1x or more.
          </p>
        )}

        {game === 'blackjack' && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            Deals the opening hand for each nonce and flags player blackjacks (paid 2.5x, a push if the dealer also has one).
          </p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Button onClick={run} disabled={!valid || running} className="sm:w-56">
          {running ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              {progress.toLocaleString()} / {countNum.toLocaleString()}
            </span>
          ) : (
            'Run simulation'
          )}
        </Button>
        {running && (
          <Button variant="outline" onClick={() => (cancelRef.current = true)} className="sm:w-32 bg-transparent">
            Stop
          </Button>
        )}
      </div>

      {error && <p className="text-sm text-destructive-foreground">{error}</p>}

      {result && (
        <div className="flex flex-col gap-6 border-t border-border/40 pt-6">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Hit rate" value={`${((result.hits / result.total) * 100).toFixed(2)}%`} sub={`${result.hits.toLocaleString()} of ${result.total.toLocaleString()}`} />
            <Stat
              label="Net profit"
              value={result.wagered ? `${profit >= 0 ? '+' : ''}${profit.toFixed(2)}` : '-'}
              sub={result.wagered ? `wagered ${result.wagered.toFixed(2)}` : 'no payout set'}
              tone={result.wagered ? (profit >= 0 ? 'up' : 'down') : undefined}
            />
            <Stat label="Longest losing streak" value={result.longestLoss.toLocaleString()} sub="bets in a row" />
            <Stat label="Best payout" value={result.bestMultiplier ? `${result.bestMultiplier}x` : '-'} sub={result.wagered ? `RTP ${((result.returned / result.wagered) * 100).toFixed(2)}%` : ''} />
          </dl>

          {result.note && <p className="text-xs text-muted-foreground leading-relaxed">{result.note}</p>}

          {result.distribution && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold">Breakdown</p>
              <div className="flex flex-col gap-1.5">
                {result.distribution.map((d) => (
                  <div key={d.label} className="flex items-center gap-3 text-xs">
                    <span className="w-32 shrink-0 font-mono text-muted-foreground">{d.label}</span>
                    <div className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
                      <div className="h-full bg-sky-400" style={{ width: `${(d.count / result.total) * 100}%` }} />
                    </div>
                    <span className="w-16 text-right font-mono tabular-nums">{d.count.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Bets</p>
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input type="checkbox" checked={onlyHits} onChange={(e) => setOnlyHits(e.target.checked)} className="accent-sky-400" />
                Only show hits
              </label>
            </div>
            <div className="max-h-[480px] overflow-auto rounded-lg border border-border/40">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="text-left px-3 py-2 font-medium">Nonce</th>
                    <th scope="col" className="text-left px-3 py-2 font-medium">Result</th>
                    <th scope="col" className="text-right px-3 py-2 font-medium">Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => (
                    <tr key={r.nonce} className="border-t border-border/30">
                      <td className="px-3 py-2 font-mono tabular-nums text-muted-foreground">{r.nonce}</td>
                      <td className="px-3 py-2">{r.summary}</td>
                      <td className={cn('px-3 py-2 text-right font-mono text-xs font-semibold', r.hit ? 'text-emerald-400' : 'text-muted-foreground')}>
                        {r.hit ? (r.multiplier ? `HIT ${r.multiplier}x` : 'HIT') : 'MISS'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(onlyHits ? result.hits : result.total) > TABLE_ROWS && (
              <p className="text-xs text-muted-foreground">Showing the first {TABLE_ROWS} rows. The stats above cover every bet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded-lg border border-border/40 bg-secondary/20 p-3 flex flex-col gap-1">
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className={cn('font-mono text-xl font-bold tabular-nums', tone === 'up' && 'text-emerald-400', tone === 'down' && 'text-destructive-foreground')}>{value}</dd>
      {sub && <dd className="text-xs text-muted-foreground">{sub}</dd>}
    </div>
  )
}
