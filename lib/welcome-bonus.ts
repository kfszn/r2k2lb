import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchPlatformWagerRangeTotal } from '@/lib/r2koins/platforms'
export const WELCOME_BONUS_PLATFORM = 'roobet' as const
export const WELCOME_BONUS_WAGER_REQUIRED = 1000
export const WELCOME_BONUS_AMOUNT = 20

export interface WelcomeBonusStatus {
  platform: typeof WELCOME_BONUS_PLATFORM
  periodLabel: string
  wagerRequired: number
  amount: number
  /** Weighted wager this cycle, or null when the live wager lookup failed. */
  wagered: number | null
  wagerError: boolean
  remaining: number
  claimed: boolean
  claimStatus: 'pending' | 'approved' | 'paid' | null
  canRedeem: boolean
}

/**
 * The bonus follows the real calendar month in UTC, not the Roobet 4-week rewards cycle: those
 * cycles are 28 days long, so a new one can start mid-month and would re-open the bonus.
 */
export function getWelcomeBonusMonth(now: Date = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  const monthName = start.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
  return {
    startISO: start.toISOString(),
    endISO: end.toISOString(),
    label: `${monthName} ${start.getUTCFullYear()} Welcome Bonus`,
  }
}

/** Shared by the status read and the redeem write so both apply the same rules. */
export async function getWelcomeBonusStatus(
  admin: SupabaseClient,
  username: string
): Promise<WelcomeBonusStatus> {
  const month = getWelcomeBonusMonth()
  const periodLabel = month.label
  const result = await fetchPlatformWagerRangeTotal(WELCOME_BONUS_PLATFORM, username, month.startISO, month.endISO)
  const wagered = result === 'not_found' ? 0 : result
  const wagerError = result === null

  // Match by redemption date as well as label so claims made this month under the old
  // rewards-cycle labels still count as this month's one claim.
  const { data: existing } = await admin
    .from('reward_claims')
    .select('status')
    .eq('platform', WELCOME_BONUS_PLATFORM)
    .eq('category', 'welcome_bonus')
    .ilike('username', username)
    .or(`period_label.eq."${periodLabel}",and(created_at.gte.${month.startISO},created_at.lt.${month.endISO})`)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const claimed = Boolean(existing)
  const remaining = wagered === null ? WELCOME_BONUS_WAGER_REQUIRED : Math.max(0, WELCOME_BONUS_WAGER_REQUIRED - wagered)

  return {
    platform: WELCOME_BONUS_PLATFORM,
    periodLabel,
    wagerRequired: WELCOME_BONUS_WAGER_REQUIRED,
    amount: WELCOME_BONUS_AMOUNT,
    wagered,
    wagerError,
    remaining,
    claimed,
    claimStatus: (existing?.status as WelcomeBonusStatus['claimStatus']) ?? null,
    canRedeem: !claimed && wagered !== null && wagered >= WELCOME_BONUS_WAGER_REQUIRED,
  }
}
