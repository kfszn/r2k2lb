import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/seo-metadata'
import { JsonLd, leaderboardStructuredData } from '@/lib/structured-data'

// LuxDrop sponsor leaderboard — $1,500 monthly prize pool
export const metadata: Metadata = generatePageMetadata('luxdrop')

export default function LuxdropLeaderboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <JsonLd
        data={leaderboardStructuredData({
          name: 'LuxDrop Leaderboard',
          path: '/leaderboard/luxdrop',
          description: 'Monthly LuxDrop wager leaderboard with a $1,500 prize pool. Play with code R2K2.',
        })}
      />
      {children}
    </>
  )
}
