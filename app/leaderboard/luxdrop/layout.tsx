import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/seo-metadata'

// LuxDrop sponsor leaderboard — $1,500 monthly prize pool
export const metadata: Metadata = generatePageMetadata('luxdrop')

export default function LuxdropLeaderboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
