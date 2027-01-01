import type { SupabaseClient } from '@supabase/supabase-js'

export type Platform = 'roobet' | 'luxdrop'

const REFERRAL_RATE = 0.1
const REFERRAL_CAP_PER_REFERRAL = 200

/** Plain calendar month (UTC) — independent of Roobet's custom weekly-group cycle. */
export function getCurrentReferralPeriod(): { start: Date; end: Date; label: string } {
  const now = new Date()
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0))
  const label = start.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return { start, end: now, label }
}

export interface ReferralBreakdownRow {
  referredProfileId: string
  referredUsername: string
  rawEarnings: number
  cappedContribution: number
  /** Referred player's wager claims still awaiting admin approval. */
  pendingEarnings: number
  /** What pendingEarnings will add once approved, within the remaining cap. */
  pendingContribution: number
  claimCount: number
}

export const REFERRAL_RATE_PERCENT = REFERRAL_RATE * 100
export const REFERRAL_CAP = REFERRAL_CAP_PER_REFERRAL

export interface ReferralPayoutResult {
  breakdown: ReferralBreakdownRow[]
  totalPayout: number
  periodLabel: string
}

/** Escapes LIKE wildcards so a username only ever matches itself (case-insensitively). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

function usernameColumn(platform: Platform) {
  return platform === 'roobet' ? 'roobet_username' : 'luxdrop_username'
}

/**
 * Sums, per referred player, that single player's wager-milestone rewards
 * (approved/paid) this calendar month on `platform`, takes 10% of that,
 * applies the $200/mo cap PER REFERRED PLAYER, then sums the capped
 * contributions across every player the referrer has referred. The returned
 * totalPayout is NOT capped again at the referrer level — a referrer with 3
 * active referrals can earn up to $600/mo from a single platform.
 */
export async function computeReferralPayout(
  admin: SupabaseClient,
  referrerProfileId: string,
  platform: Platform
): Promise<ReferralPayoutResult> {
  const { start, label } = getCurrentReferralPeriod()

  const { data: links, error: linksError } = await admin
    .from('referrals')
    .select('referred_profile_id, profiles:referred_profile_id(id, roobet_username, luxdrop_username)')
    .eq('referrer_profile_id', referrerProfileId)

  if (linksError) throw new Error(linksError.message)

  const col = usernameColumn(platform)
  const breakdown: ReferralBreakdownRow[] = []

  for (const link of links ?? []) {
    const referredProfile = (link as unknown as { profiles: { id: string; roobet_username: string | null; luxdrop_username: string | null } | null }).profiles
    const referredUsername = referredProfile?.[col as 'roobet_username' | 'luxdrop_username'] ?? null
    if (!referredProfile || !referredUsername) continue

    const { data: claims, error: claimsError } = await admin
      .from('reward_claims')
      .select('amount, status')
      .eq('platform', platform)
      .eq('category', 'wager_milestone')
      .ilike('username', escapeLike(referredUsername))
      .in('status', ['pending', 'approved', 'paid'])
      .gte('created_at', start.toISOString())

    if (claimsError) throw new Error(claimsError.message)

    let rawEarnings = 0
    let pendingEarnings = 0
    for (const c of claims ?? []) {
      const amount = Number(c.amount) || 0
      if (c.status === 'pending') pendingEarnings += amount
      else rawEarnings += amount
    }
    const cappedContribution = Math.min(rawEarnings * REFERRAL_RATE, REFERRAL_CAP_PER_REFERRAL)
    const pendingContribution = Math.min(pendingEarnings * REFERRAL_RATE, REFERRAL_CAP_PER_REFERRAL - cappedContribution)

    breakdown.push({
      referredProfileId: referredProfile.id,
      referredUsername,
      rawEarnings,
      cappedContribution,
      pendingEarnings,
      pendingContribution,
      claimCount: (claims ?? []).length,
    })
  }

  const totalPayout = breakdown.reduce((sum, row) => sum + row.cappedContribution, 0)

  return { breakdown, totalPayout, periodLabel: label }
}

export interface ReferralAvailableResult extends ReferralPayoutResult {
  alreadyPosted: number
  available: number
  referrerProfileId: string
}

/**
 * Resolves a referrer by their platform username, computes this month's
 * payout (per-referred-player breakdown, each capped at $200), then
 * subtracts whatever has already been posted as a 'referral' claim for
 * that username/platform/period so re-running finalize tops up rather than
 * double-pays.
 */
export async function computeReferralAvailable(
  admin: SupabaseClient,
  referrerUsername: string,
  platform: Platform
): Promise<ReferralAvailableResult | null> {
  const col = usernameColumn(platform)
  const { data: referrerProfile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .ilike(col, escapeLike(referrerUsername))
    .maybeSingle()

  if (profileError) throw new Error(profileError.message)
  if (!referrerProfile) return null

  const payout = await computeReferralPayout(admin, referrerProfile.id, platform)

  const { data: postedClaims, error: postedError } = await admin
    .from('reward_claims')
    .select('amount')
    .eq('platform', platform)
    .eq('category', 'referral')
    .ilike('username', escapeLike(referrerUsername))
    .eq('period_label', payout.periodLabel)
    .in('status', ['pending', 'approved', 'paid'])

  if (postedError) throw new Error(postedError.message)

  const alreadyPosted = (postedClaims ?? []).reduce((sum, c) => sum + (Number(c.amount) || 0), 0)
  const available = Math.max(0, payout.totalPayout - alreadyPosted)

  return { ...payout, alreadyPosted, available, referrerProfileId: referrerProfile.id }
}
