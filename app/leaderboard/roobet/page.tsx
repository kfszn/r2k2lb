import type { Metadata } from 'next'
import RoobetLeaderboardClient from './roobet-leaderboard-client'
import { getCurrentRoobetPeriod } from '@/lib/roobet/period'
import { generatePageMetadata } from '@/lib/seo-metadata'
import { JsonLd, leaderboardStructuredData } from '@/lib/structured-data'

export const metadata: Metadata = generatePageMetadata('roobet')

// Compute the period once on the server and pass the serialized value into the
// client component. Computing it independently at module scope on both sides
// can cross a 6pm ET boundary between SSR and hydration and produce different
// text, which causes React hydration to fail.
export const dynamic = 'force-dynamic'

export default function RoobetLeaderboardPage() {
  return (
    <>
      <JsonLd
        data={leaderboardStructuredData({
          name: 'Roobet Leaderboard',
          path: '/leaderboard/roobet',
          description: 'Monthly Roobet wager leaderboard with a $20,000 prize pool. Play with code R2K2.',
        })}
      />
      <RoobetLeaderboardClient initialPeriod={getCurrentRoobetPeriod()} />
    </>
  )
}
