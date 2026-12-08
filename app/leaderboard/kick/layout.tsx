import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/seo-metadata'
import { JsonLd, leaderboardStructuredData } from '@/lib/structured-data'

export const metadata: Metadata = generatePageMetadata('kick')

export default function KickLeaderboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={leaderboardStructuredData({
          name: 'Kick Leaderboard',
          path: '/leaderboard/kick',
          description: 'Kick chat activity leaderboard for the R2Ktwo stream community.',
        })}
      />
      {children}
    </>
  )
}
