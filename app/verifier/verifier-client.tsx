'use client'

import { useState } from 'react'
import { ShieldCheck, Lock } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { GAMES, SITES, isSupported } from '@/lib/verifier/registry'
import type { GameId, GameParams, PlinkoRisk, Seeds, SiteId } from '@/lib/verifier/types'
import { SingleVerify } from '@/components/verifier/single-verify'
import { BatchTester } from '@/components/verifier/batch-tester'

export function VerifierClient() {
  const [site, setSite] = useState<SiteId>('roobet')
  const [game, setGame] = useState<GameId>('dice')
  const [seeds, setSeeds] = useState<Seeds>({ hashedServerSeed: '', serverSeed: '', clientSeed: '' })
  const [params, setParams] = useState<GameParams>({ mines: 3, plinkoRows: 16, plinkoRisk: 'medium' })

  const siteInfo = SITES.find((s) => s.id === site)!
  const supported = isSupported(site, game)
  const updateSeed = (key: keyof Seeds) => (e: React.ChangeEvent<HTMLInputElement>) => setSeeds((s) => ({ ...s, [key]: e.target.value }))

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sky-300">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Provably fair
        </p>
        <h1 className="text-3xl md:text-5xl font-black text-balance">House Games Verifier</h1>
        <p className="max-w-2xl text-muted-foreground leading-relaxed text-pretty">
          Check any bet you&apos;ve played with your revealed seeds, or run a strategy across thousands of old nonces to see what would have hit. Everything runs in your browser and your seeds are never sent to us.
        </p>
      </header>

      <section aria-labelledby="site-heading" className="flex flex-col gap-3">
        <h2 id="site-heading" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          1. Website
        </h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Website">
          {SITES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={site === s.id}
              onClick={() => setSite(s.id)}
              className={cn(
                'rounded-lg border px-5 py-2.5 text-sm font-semibold transition-colors',
                site === s.id ? 'border-sky-400 bg-sky-500/15 text-foreground' : 'border-border/50 text-muted-foreground hover:border-sky-400/50 hover:text-foreground',
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground font-mono">{siteInfo.scheme}</p>
      </section>

      <section aria-labelledby="game-heading" className="flex flex-col gap-3">
        <h2 id="game-heading" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          2. Game
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="radiogroup" aria-label="Game">
          {GAMES.map((g) => {
            const available = isSupported(site, g.id)
            return (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={game === g.id}
                onClick={() => setGame(g.id)}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors',
                  game === g.id ? 'border-sky-400 bg-sky-500/15 text-foreground' : 'border-border/50 text-muted-foreground hover:border-sky-400/50 hover:text-foreground',
                  !available && 'opacity-60',
                )}
              >
                {!available && <Lock className="h-3.5 w-3.5" aria-label="Not available on this site" />}
                {g.name}
              </button>
            )
          })}
        </div>
      </section>

      {!supported ? (
        <div className="rounded-xl border border-border/50 bg-secondary/20 p-6 flex flex-col gap-2">
          <p className="font-semibold">
            {GAMES.find((g) => g.id === game)?.name} isn&apos;t available for {siteInfo.name} yet
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">{siteInfo.unsupportedNote}</p>
        </div>
      ) : (
        <>
          <section aria-labelledby="seeds-heading" className="flex flex-col gap-4">
            <h2 id="seeds-heading" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              3. Seeds
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <SeedField id="hashed" label="Hashed server seed" hint="Shown before you played" value={seeds.hashedServerSeed} onChange={updateSeed('hashedServerSeed')} />
              <SeedField id="server" label="Server seed" hint="Revealed after you rotate seeds" value={seeds.serverSeed} onChange={updateSeed('serverSeed')} />
              <SeedField id="client" label="Client seed" hint="Your seed" value={seeds.clientSeed} onChange={updateSeed('clientSeed')} />
            </div>

            {(game === 'mines' || game === 'plinko') && (
              <div className="flex flex-wrap gap-4">
                {game === 'mines' && (
                  <div className="flex flex-col gap-1.5 w-40">
                    <Label htmlFor="mine-count" className="text-xs uppercase tracking-wider text-muted-foreground">
                      Mines
                    </Label>
                    <Input
                      id="mine-count"
                      type="number"
                      min={1}
                      max={24}
                      value={params.mines}
                      onChange={(e) => setParams((p) => ({ ...p, mines: Math.min(24, Math.max(1, Math.floor(Number(e.target.value) || 1))) }))}
                      className="font-mono"
                    />
                  </div>
                )}
                {game === 'plinko' && (
                  <>
                    <div className="flex flex-col gap-1.5 w-40">
                      <Label htmlFor="plinko-rows" className="text-xs uppercase tracking-wider text-muted-foreground">
                        Rows
                      </Label>
                      <Select value={String(params.plinkoRows)} onValueChange={(v) => setParams((p) => ({ ...p, plinkoRows: Number(v) }))}>
                        <SelectTrigger id="plinko-rows">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[8, 9, 10, 11, 12, 13, 14, 15, 16].map((r) => (
                            <SelectItem key={r} value={String(r)}>
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5 w-40">
                      <Label htmlFor="plinko-risk" className="text-xs uppercase tracking-wider text-muted-foreground">
                        Risk
                      </Label>
                      <Select value={params.plinkoRisk} onValueChange={(v) => setParams((p) => ({ ...p, plinkoRisk: v as PlinkoRisk }))}>
                        <SelectTrigger id="plinko-risk">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="mode-heading" className="flex flex-col gap-4">
            <h2 id="mode-heading" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              4. Mode
            </h2>
            <Tabs defaultValue="single" className="flex flex-col gap-6">
              <TabsList className="self-start">
                <TabsTrigger value="single">Verify a bet</TabsTrigger>
                <TabsTrigger value="batch">Batch test</TabsTrigger>
              </TabsList>
              <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur p-4 md:p-6">
                <TabsContent value="single" className="mt-0">
                  <SingleVerify key={`${site}-${game}`} site={site} game={game} seeds={seeds} params={params} />
                </TabsContent>
                <TabsContent value="batch" className="mt-0">
                  <BatchTester key={`${site}-${game}`} site={site} game={game} seeds={seeds} params={params} />
                </TabsContent>
              </div>
            </Tabs>
          </section>
        </>
      )}

      <p className="text-xs text-muted-foreground leading-relaxed border-t border-border/40 pt-6">
        Passing a check shows the result wasn&apos;t changed after you bet. It doesn&apos;t change the house edge. Simulations replay past seeds and can&apos;t predict future bets. Payouts in the batch tester are estimates unless you enter your own multiplier. 18+. Gamble responsibly.
      </p>
    </div>
  )
}

function SeedField({ id, label, hint, value, onChange }: { id: string; label: string; hint: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      <Input id={id} value={value} onChange={onChange} placeholder={hint} spellCheck={false} autoComplete="off" className="font-mono text-xs" />
    </div>
  )
}
