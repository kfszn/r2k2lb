// Single source of truth for the Roobet leaderboard's prize schedules.
// The archive cron (which posts leaderboard payouts to reward_claims), the
// public leaderboard page, and the account page's live stat card all read
// from here so the numbers shown while a period is live always match what
// players actually get paid once it's archived.
import { getCurrentRoobetPeriod, isRoobetMonthlyPeriod } from '@/lib/roobet/period'

export const ROOBET_WEEKLY_REWARDS: number[] = [2000, 1000, 600, 400, 300, 250, 200, 150, 75, 25]
export const ROOBET_MONTHLY_REWARDS: number[] = [
  9000, 4000, 2000, 1250, 1000, 700, 500, 400, 300, 250, 200, 150, 100, 75, 75,
]

export type RoobetCadence = 'weekly' | 'monthly'

export interface RoobetPrizeSchedule {
  cadence: RoobetCadence
  total: number
  rewards: number[]
}

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0)
}

/** Prize schedule for the period ending on `endDate` (ET calendar date). */
export function getRoobetPrizeSchedule(endDate: string): RoobetPrizeSchedule {
  const rewards = isRoobetMonthlyPeriod(endDate) ? ROOBET_MONTHLY_REWARDS : ROOBET_WEEKLY_REWARDS
  return {
    cadence: isRoobetMonthlyPeriod(endDate) ? 'monthly' : 'weekly',
    total: sum(rewards),
    rewards,
  }
}

/** Prize schedule for the period live right now. */
export function getCurrentRoobetPrizeSchedule(now: Date = new Date()): RoobetPrizeSchedule {
  return getRoobetPrizeSchedule(getCurrentRoobetPeriod(now).endDate)
}

/** Prize amount for a given 1-indexed rank, or 0 if outside paid positions. */
export function roobetPrizeForRank(rank: number, rewards: number[] = getCurrentRoobetPrizeSchedule().rewards): number {
  return rewards[rank - 1] ?? 0
}
