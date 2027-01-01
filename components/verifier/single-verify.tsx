'use client'

import { useState } from 'react'
import { CheckCircle2, XCircle, MinusCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { computeOutcome } from '@/lib/verifier/registry'
import { sha256Hex } from '@/lib/verifier/hash'
import type { GameId, GameParams, Outcome, Seeds, SiteId } from '@/lib/verifier/types'
import { OutcomeView } from './outcome-view'

type HashCheck = 'match' | 'mismatch' | 'skipped'

export function SingleVerify({ site, game, seeds, params }: { site: SiteId; game: GameId; seeds: Seeds; params: GameParams }) {
  const [nonce, setNonce] = useState('0')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ outcome: Outcome; hashCheck: HashCheck; computedHash: string; params: GameParams; nonce: number } | null>(null)

  const nonceNum = Number(nonce)
  const valid = seeds.serverSeed.trim() && seeds.clientSeed.trim() && Number.isInteger(nonceNum) && nonceNum >= 0

  async function run() {
    if (!valid) return
    setRunning(true)
    setError(null)
    try {
      const serverSeed = seeds.serverSeed.trim()
      const computedHash = await sha256Hex(serverSeed)
      const expected = seeds.hashedServerSeed.trim().toLowerCase()
      const hashCheck: HashCheck = !expected ? 'skipped' : expected === computedHash ? 'match' : 'mismatch'
      const outcome = await computeOutcome(site, game, serverSeed, seeds.clientSeed.trim(), nonceNum, params)
      setResult({ outcome, hashCheck, computedHash, params, nonce: nonceNum })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
        <div className="flex flex-col gap-1.5 sm:w-48">
          <Label htmlFor="single-nonce" className="text-xs uppercase tracking-wider text-muted-foreground">
            Nonce
          </Label>
          <Input id="single-nonce" type="number" min={0} step={1} value={nonce} onChange={(e) => setNonce(e.target.value)} className="font-mono" />
        </div>
        <Button onClick={run} disabled={!valid || running} className="sm:w-48">
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify bet'}
        </Button>
      </div>

      {error && <p className="text-sm text-destructive-foreground">{error}</p>}

      {result && (
        <div className="flex flex-col gap-6 border-t border-border/40 pt-6">
          <HashBadge check={result.hashCheck} computedHash={result.computedHash} />
          <div className="rounded-xl border border-border/40 bg-secondary/20 p-4 md:p-6">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">Result for nonce {result.nonce}</p>
            <OutcomeView outcome={result.outcome} params={result.params} />
          </div>
        </div>
      )}
    </div>
  )
}

function HashBadge({ check, computedHash }: { check: HashCheck; computedHash: string }) {
  const config = {
    match: { icon: CheckCircle2, tone: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10', text: 'Server seed matches the hashed server seed. It was not changed after you played.' },
    mismatch: { icon: XCircle, tone: 'text-destructive-foreground border-destructive/60 bg-destructive/20', text: "Server seed does NOT match the hashed server seed. Check the seeds you entered." },
    skipped: { icon: MinusCircle, tone: 'text-muted-foreground border-border/50 bg-secondary/30', text: 'No hashed server seed entered, so the hash check was skipped.' },
  }[check]
  const Icon = config.icon
  return (
    <div className={`flex gap-3 rounded-lg border p-4 ${config.tone}`}>
      <Icon className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex flex-col gap-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{config.text}</p>
        <p className="text-xs text-muted-foreground break-all font-mono">SHA-256(server seed) = {computedHash}</p>
      </div>
    </div>
  )
}
