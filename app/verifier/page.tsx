import type { Metadata } from 'next'
import { Header } from '@/components/header'
import { GiveawayCounter } from '@/components/giveaway-counter'
import { VerifierClient } from './verifier-client'

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://r2k2.gg'

export const metadata: Metadata = {
  title: 'House Games Verifier: Roobet and Stake Provably Fair Checker | R2K2',
  description:
    'Verify Roobet and Stake house game bets (Dice, Limbo, Mines, Keno, Plinko, Blackjack) with your server and client seeds, or batch test a strategy across thousands of past nonces.',
  alternates: { canonical: `${baseUrl}/verifier` },
}

export default function VerifierPage() {
  return (
    <div className="min-h-screen bg-background">
      <GiveawayCounter />
      <Header />
      <main className="container mx-auto px-4 py-10 md:py-14">
        <div className="max-w-5xl mx-auto">
          <VerifierClient />
        </div>
      </main>
    </div>
  )
}
