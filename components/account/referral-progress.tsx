'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Loader2, Users2, Clock, Wallet, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

type Platform = 'roobet' | 'luxdrop'

interface ReferredRow {
  username: string
  rawEarnings: number
  contribution: number
  pendingContribution: number
  claimCount: number
}

interface PlatformReferrals {
  linked: boolean
  earned: number
  claimed: number
  available: number
  pending: number
  breakdown: ReferredRow[]
}

interface ReferralsData {
  periodLabel: string
  ratePercent: number
  capPerReferral: number
  referredCount: number
  lifetimeEarned: number
  platforms: Record<Platform, PlatformReferrals | null>
}

const PLATFORM_LABELS: Record<Platform, string> = { roobet: 'Roobet', luxdrop: 'LuxDrop' }

function formatMoney(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)
}

function ClaimRow({ platform, data, onClaimed }: { platform: Platform; data: PlatformReferrals; onClaimed: () => void }) {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const canClaim = data.available >= 0.01

  async function claim() {
    setState('loading')
    setError(null)
    const res = await fetch('/api/account/referrals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(json.error ?? 'Could not claim right now.')
      setState('idle')
      return
    }
    setState('done')
    onClaimed()
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-background/60 px-3 py-2.5">
        <div className="flex min-w-0 flex-col">
          <span className="text-xs font-medium text-muted-foreground">{PLATFORM_LABELS[platform]}</span>
          <span className={`text-lg font-bold tabular-nums ${canClaim ? 'text-emerald-400' : 'text-foreground'}`}>
            {formatMoney(data.available)}
          </span>
        </div>
        {state === 'done' ? (
          <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Claimed
          </span>
        ) : (
          <Button size="sm" onClick={claim} disabled={!canClaim || state === 'loading'} className="min-w-20">
            {state === 'loading' ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Claiming" /> : 'Claim'}
          </Button>
        )}
      </div>
      {error && <p className="px-1 text-xs text-destructive" role="alert">{error}</p>}
    </div>
  )
}

function ReferredPlayer({ row, cap }: { row: ReferredRow; cap: number }) {
  const earnedPct = Math.min(100, (row.contribution / cap) * 100)
  const pendingPct = Math.min(100 - earnedPct, (row.pendingContribution / cap) * 100)
  const maxed = row.contribution >= cap

  return (
    <li className="flex items-center gap-3 py-2.5">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold uppercase text-primary"
        aria-hidden="true"
      >
        {row.username.slice(0, 2)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-mono text-sm">{row.username}</span>
          <span className="shrink-0 text-xs tabular-nums">
            <span className="font-semibold text-emerald-400">{formatMoney(row.contribution)}</span>
            <span className="text-muted-foreground"> / {formatMoney(cap)}</span>
          </span>
        </div>
        <div
          className="flex h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={cap}
          aria-valuenow={row.contribution}
          aria-label={`${row.username} referral earnings toward monthly cap`}
        >
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${earnedPct}%` }} />
          <div className="h-full bg-emerald-500/35 transition-all" style={{ width: `${pendingPct}%` }} />
        </div>
        <p className="text-[11px] text-muted-foreground">
          {row.claimCount === 0
            ? 'No wager claims yet this month'
            : `${row.claimCount} wager claim${row.claimCount === 1 ? '' : 's'} · ${formatMoney(row.rawEarnings)} approved`}
          {row.pendingContribution > 0 && <span className="text-amber-400"> · +{formatMoney(row.pendingContribution)} pending</span>}
          {maxed && <span className="text-primary"> · Monthly cap reached</span>}
        </p>
      </div>
    </li>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-border/40 bg-background/40 px-3 py-2">
      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={`truncate text-base font-bold tabular-nums ${accent ? 'text-emerald-400' : 'text-foreground'}`}>{value}</span>
    </div>
  )
}

function HowItWorks({ rate, cap }: { rate: number; cap: number }) {
  const steps = [
    'An admin links a player to you as your referral.',
    `Every time they claim a wager reward, ${rate}% of it is added to your earnings.`,
    'Approved earnings become claimable here. Pending ones unlock when an admin approves the claim.',
  ]
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border/50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">How it works</p>
      <ol className="flex flex-col gap-1.5">
        {steps.map((step, i) => (
          <li key={step} className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-foreground">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <p className="text-[11px] text-muted-foreground">
        Capped at {formatMoney(cap)} per referral per platform each month. Unclaimed earnings reset at the start of each month.
      </p>
    </div>
  )
}

export function ReferralProgress() {
  const { data, isLoading, mutate } = useSWR<ReferralsData>('/api/account/referrals', fetcher)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading referrals...
      </div>
    )
  }

  if (!data || 'error' in data) {
    return <p className="py-4 text-sm text-muted-foreground">Couldn&apos;t load referrals right now.</p>
  }

  const rate = data.ratePercent ?? 10
  const cap = data.capPerReferral ?? 200

  if (data.referredCount === 0) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border/40 bg-background/40 px-4 py-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15">
            <Users2 className="h-5 w-5 text-primary" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold">Earn {rate}% of your referrals&apos; wager rewards</p>
          <p className="max-w-xs text-pretty text-xs leading-relaxed text-muted-foreground">
            You don&apos;t have any referrals linked yet. Ask an admin to link players you brought in.
          </p>
        </div>
        <HowItWorks rate={rate} cap={cap} />
      </div>
    )
  }

  const active = (['roobet', 'luxdrop'] as Platform[]).filter((p) => data.platforms[p])
  const totalAvailable = active.reduce((s, p) => s + (data.platforms[p]?.available ?? 0), 0)
  const totalPending = active.reduce((s, p) => s + (data.platforms[p]?.pending ?? 0), 0)
  const monthEarned = active.reduce((s, p) => s + (data.platforms[p]?.earned ?? 0), 0)

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-labelledby="referral-claimable"
        className="flex flex-col gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 id="referral-claimable" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Wallet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Claimable now
            </h3>
            <p className="text-3xl font-bold tabular-nums text-emerald-400">{formatMoney(totalAvailable)}</p>
          </div>
          {totalPending > 0 && (
            <span className="flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[11px] font-medium text-amber-400">
              <Clock className="h-3 w-3" aria-hidden="true" />+{formatMoney(totalPending)} pending
            </span>
          )}
        </div>

        {active.length === 0 ? (
          <p className="text-xs text-muted-foreground">Link your Roobet or LuxDrop account above to claim referral earnings.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {active.map((p) => (
              <ClaimRow key={p} platform={p} data={data.platforms[p]!} onClaimed={() => mutate()} />
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Referrals" value={String(data.referredCount)} />
        <Stat label={data.periodLabel} value={formatMoney(monthEarned)} accent />
        <Stat label="Lifetime claimed" value={formatMoney(data.lifetimeEarned)} />
      </div>

      {active.map((p) => {
        const platform = data.platforms[p]!
        return (
          <section key={p} aria-labelledby={`referrals-${p}`} className="flex flex-col">
            <div className="flex items-baseline justify-between gap-2 border-b border-border/30 pb-2">
              <h3 id={`referrals-${p}`} className="text-sm font-semibold">
                {PLATFORM_LABELS[p]} referrals
              </h3>
              <span className="text-[11px] text-muted-foreground">
                {rate}% · {formatMoney(platform.claimed)} claimed this month
              </span>
            </div>
            {platform.breakdown.length === 0 ? (
              <p className="py-3 text-xs text-muted-foreground">None of your referrals have a linked {PLATFORM_LABELS[p]} account yet.</p>
            ) : (
              <ul className="divide-y divide-border/30">
                {platform.breakdown.map((row) => (
                  <ReferredPlayer key={row.username} row={row} cap={cap} />
                ))}
              </ul>
            )}
          </section>
        )
      })}

      <HowItWorks rate={rate} cap={cap} />
    </div>
  )
}
