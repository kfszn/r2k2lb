import type { Metadata } from 'next'

// Updated July 2026: multi-platform leaderboards (Roobet + LuxDrop + Kick), R2Koins, 50/50, raffle, shop, games
const baseUrl = 'https://r2k2.gg'
const brandName = 'R2K2'

export const defaultMetadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: `${brandName} — Leaderboards, Rewards & Exclusive Perks`,
    template: `%s | ${brandName}`,
  },
  description:
    'R2K2 is a multi-platform rewards community. Compete on Roobet, LuxDrop, and Kick leaderboards, earn R2Koins from wagers, play 50/50 draws, enter raffles, and redeem points in the shop.',
  keywords: [
    'R2K2',
    'leaderboards',
    'rewards',
    'Roobet',
    'LuxDrop',
    'Kick leaderboard',
    'wager rewards',
    'R2Koins',
    'tournaments',
    'raffle',
    'rewards shop',
    'fifty fifty',
    'gambling affiliate',
    'code R2K2',
    'monthly prizes',
    'provably fair games',
  ],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: baseUrl,
    siteName: brandName,
    title: `${brandName} — Leaderboards, Rewards & Exclusive Perks`,
    description:
      'Compete on Roobet, LuxDrop, and Kick leaderboards, earn R2Koins, play 50/50 draws, enter raffles, and redeem points. Use code R2K2.',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@r2ktwo',
    creator: '@r2ktwo',
    title: `${brandName} — Leaderboards, Rewards & Exclusive Perks`,
    description:
      'Compete on Roobet, LuxDrop & Kick leaderboards. Earn R2Koins, play 50/50, enter raffles, redeem points. Code R2K2.',
  },
  icons: {
    icon: '/assets/logo.png',
    apple: '/assets/logo.png',
  },
  robots: {
    index: true,
    follow: true,
    'max-image-preview': 'large',
    'max-snippet': -1,
    'max-video-preview': -1,
  },
}

// Page-specific metadata
export const pageMetadata = {
  home: {
    title: 'R2K2 — Leaderboards, R2Koins, Raffles & Exclusive Perks',
    description:
      'R2K2 is your hub for multi-platform leaderboard competitions on Roobet, LuxDrop, and Kick. Earn R2Koins from wagers, play 50/50 draws, enter raffles, redeem points, and compete in tournaments. Use code R2K2.',
    keywords: [
      'R2K2',
      'leaderboard',
      'Roobet leaderboard',
      'LuxDrop leaderboard',
      'Kick leaderboard',
      'R2Koins',
      'fifty fifty',
      'raffle',
      'rewards shop',
      'exclusive code R2K2',
      'gambling rewards',
      'wager competition',
    ],
    canonical: baseUrl,
  },
  luxdrop: {
    title: 'LuxDrop Leaderboard — $1,500 Monthly Prize Pool with Code R2K2',
    description:
      'Compete on the R2K2 LuxDrop leaderboard for a $1,500 monthly prize pool. Use code R2K2 on LuxDrop and every wager counts toward your placement and R2Koins balance.',
    keywords: [
      'LuxDrop leaderboard',
      'LuxDrop R2K2',
      'LuxDrop code R2K2',
      'LuxDrop monthly prizes',
      'LuxDrop rewards',
      'LuxDrop wager competition',
      'R2Koins LuxDrop',
    ],
    canonical: `${baseUrl}/leaderboard/luxdrop`,
  },
  roobet: {
    title: 'Roobet Leaderboard — Monthly $20,000 Prize Pool with Code R2K2',
    description:
      'Compete on the R2K2 Roobet monthly leaderboard for a $20,000 prize pool across the top 15. Use code R2K2 on Roobet — every wager counts toward your placement, resetting every 30 days.',
    keywords: [
      'Roobet leaderboard',
      'Roobet R2K2',
      'Roobet code R2K2',
      'Roobet monthly leaderboard',
      'Roobet $20000 prize pool',
      'Roobet rewards',
      'Roobet wager competition',
      'R2Koins Roobet',
    ],
    canonical: `${baseUrl}/leaderboard/roobet`,
  },
  kick: {
    title: 'Kick Leaderboard — Top Chatters & Subscribers',
    description:
      'See the top Kick chatters and subscribers on the R2K2 Kick leaderboard. Earn points by watching and chatting live, then redeem them in the rewards shop.',
    keywords: [
      'Kick leaderboard',
      'R2K2 Kick',
      'Kick chatters',
      'Kick subscribers',
      'Kick stream rewards',
      'R2K2 Kick points',
    ],
    canonical: `${baseUrl}/leaderboard/kick`,
  },
  tournament: {
    title: 'Live Slot Bracket Tournaments',
    description:
      'Join live slot bracket tournaments on R2K2. Real-time bracket battles, a winners circle, and exclusive cash prizes. Sign up and compete now.',
    keywords: [
      'slot tournament',
      'bracket tournament',
      'live slot competition',
      'R2K2 tournament',
      'slot bracket',
      'live prizes',
    ],
    canonical: `${baseUrl}/tournament`,
  },
  wagerRaces: {
    title: 'Wager Races — Milestone Rewards',
    description:
      'Compete in R2K2 wager races on Roobet. Hit milestones to unlock exclusive cash rewards. Check active and upcoming races.',
    keywords: [
      'wager races',
      'milestone rewards',
      'Roobet wager race',
      'R2K2 races',
      'wager milestones',
    ],
    canonical: `${baseUrl}/wager-races`,
  },
  raffle: {
    title: 'Raffle — Earn Tickets & Win Prizes',
    description:
      'Enter the R2K2 raffle using your points. Spin the wheel for a chance to win exclusive prizes. View past winners and upcoming draws.',
    keywords: [
      'R2K2 raffle',
      'raffle giveaway',
      'win prizes',
      'points raffle',
      'R2K2 giveaway',
      'raffle wheel',
    ],
    canonical: `${baseUrl}/raffle`,
  },
  shop: {
    title: 'Rewards Shop — Redeem R2K2 Points',
    description:
      'Spend your R2K2 points in the rewards shop. Redeem for cash, gift cards, and exclusive prizes. Earn points by watching streams and chatting.',
    keywords: [
      'R2K2 rewards shop',
      'redeem points',
      'points shop',
      'R2K2 points',
      'loyalty rewards',
    ],
    canonical: `${baseUrl}/shop`,
  },
  howItWorks: {
    title: 'How It Works — Earn & Spend R2K2 Points',
    description:
      'Learn how R2K2 Points work. Create an account, link your Kick username, earn points by watching streams, and redeem them in the rewards shop or enter raffles.',
    keywords: [
      'how R2K2 works',
      'earn points',
      'R2K2 points system',
      'Kick rewards',
      'stream points',
      'redeem rewards',
    ],
    canonical: `${baseUrl}/how-it-works`,
  },
  perksRoobetWagerRewards: {
    title: 'Roobet Wager Rewards — Weighted Wager Tier Bonuses',
    description:
      'Earn tier-based rewards on Roobet with code R2K2 — $50 per $10,000 weighted wagered. The more you wager, the bigger your reward. Claim your bonus.',
    keywords: [
      'Roobet wager rewards',
      'Roobet tier rewards',
      'weighted wager bonus',
      'wager bonus Roobet',
      'R2K2 Roobet rewards',
    ],
    canonical: `${baseUrl}/perks/roobet/wager-rewards`,
  },
  account: {
    title: 'My Account Dashboard',
    description:
      'Manage your R2K2 account. View your points balance, linked Kick username, redemption history, and leaderboard rankings.',
    keywords: [
      'R2K2 account',
      'R2K2 dashboard',
      'points balance',
      'linked Kick',
      'redemption history',
    ],
    canonical: `${baseUrl}/account`,
  },
  login: {
    title: 'Login',
    description:
      'Log in to your R2K2 account to check your points, enter raffles, and manage your profile.',
    keywords: ['R2K2 login', 'sign in R2K2', 'R2K2 account'],
    canonical: `${baseUrl}/auth/login`,
  },
  signup: {
    title: 'Sign Up — Join R2K2 and Start Earning Points',
    description:
      'Create your free R2K2 account. Link your Kick username, earn points watching streams, and redeem them for cash prizes and rewards.',
    keywords: [
      'R2K2 sign up',
      'create R2K2 account',
      'join R2K2',
      'earn stream points',
      'R2K2 rewards',
    ],
    canonical: `${baseUrl}/auth/signup`,
  },
  fiftyFifty: {
    title: '50/50 Draw — Buy Tickets & Win',
    description:
      'Enter the R2K2 50/50 draw using your points. Buy tickets for a chance to win half the pot. A new draw runs every round — the more tickets you hold, the better your odds.',
    keywords: [
      'R2K2 fifty fifty',
      '50/50 draw',
      'R2K2 raffle draw',
      'win half the pot',
      'points draw',
      'R2K2 50 50',
    ],
    canonical: `${baseUrl}/fifty-fifty`,
  },
  wagerBonus: {
    title: 'Wager Bonus Info — Rewards Program',
    description:
      'Understand the R2K2 wager bonus program on Roobet. Learn how wager-based rewards are earned and claimed.',
    keywords: [
      'wager bonus',
      'R2K2 wager rewards',
      'Roobet bonus',
      'betting rewards program',
    ],
    canonical: `${baseUrl}/wagerbonus`,
  },
  perksLuxdropFirstDeposit: {
    title: 'LuxDrop First Deposit Bonus — 20% Flat with Code R2K2',
    description:
      'Claim a flat 20% first deposit bonus on LuxDrop with code R2K2. No maximum cap. Learn the 2x playthrough requirement and how to claim.',
    keywords: [
      'LuxDrop first deposit bonus',
      'LuxDrop welcome bonus',
      'LuxDrop code R2K2',
      'LuxDrop deposit match',
      'first deposit bonus',
    ],
    canonical: `${baseUrl}/perks/luxdrop/first-deposit`,
  },
  perksLuxdropLossBack: {
    title: 'LuxDrop Loss Back — 10% Exclusive Cashback',
    description:
      'Get a flat 10% loss back on LuxDrop with code R2K2. No maximum cap. Recover a percentage of your monthly losses via ticket.',
    keywords: [
      'LuxDrop loss back',
      'LuxDrop cashback',
      'LuxDrop R2K2 bonus',
      'gambling cashback',
      'loss recovery',
    ],
    canonical: `${baseUrl}/perks/luxdrop/loss-back`,
  },
  perksLuxdropWagerMilestones: {
    title: 'LuxDrop Wager Milestones',
    description:
      'Earn tiered LuxDrop wager milestone rewards with code R2K2. Hit a milestone based on your total wager volume and claim your bonus.',
    keywords: [
      'LuxDrop wager milestones',
      'LuxDrop wager rewards',
      'LuxDrop bonus',
      'R2K2 LuxDrop rewards',
    ],
    canonical: `${baseUrl}/perks/luxdrop/wager-milestones`,
  },
  perksRoobetChallenges: {
    title: 'Roobet Challenges — Win Prizes with Code R2K2',
    description:
      'Complete Roobet challenges and win prizes. Hit specific multipliers, land big wins, and claim your reward through Discord.',
    keywords: [
      'Roobet challenges',
      'Roobet R2K2 challenges',
      'Roobet bonus',
      'R2K2 Roobet rewards',
    ],
    canonical: `${baseUrl}/perks/roobet/challenges`,
  },
  raffleLuxdrop: {
    title: 'LuxDrop Raffle — Enter & Win Prizes',
    description:
      'Enter the R2K2 LuxDrop raffle for a chance to win exclusive prizes. View past winners and upcoming draws.',
    keywords: [
      'LuxDrop raffle',
      'LuxDrop giveaway',
      'R2K2 raffle',
      'LuxDrop R2K2',
    ],
    canonical: `${baseUrl}/raffle/luxdrop`,
  },
  gamesLimbo: {
    title: 'Limbo — Provably Fair',
    description:
      'Play provably fair Limbo using R2K2 points. Pick your target multiplier, place your bet, and verify the results.',
    keywords: [
      'R2K2 limbo',
      'provably fair limbo',
      'play limbo points',
      'R2K2 games',
    ],
    canonical: `${baseUrl}/games/limbo`,
  },
  games: {
    title: 'Provably Fair Games — Play with R2K2 Points',
    description:
      'Play provably fair games on R2K2 using your points balance. Blackjack, Keno, Plinko and more. All results are verifiable on-chain.',
    keywords: [
      'R2K2 games',
      'provably fair',
      'play with points',
      'blackjack',
      'keno',
      'plinko',
      'R2K2 casino',
    ],
    canonical: `${baseUrl}/games`,
  },
  gamesBlackjack: {
    title: 'Blackjack — Provably Fair',
    description:
      'Play provably fair Blackjack using R2K2 points. Fully verifiable results, instant payouts, and real-time gameplay.',
    keywords: [
      'R2K2 blackjack',
      'provably fair blackjack',
      'play blackjack points',
      'R2K2 games',
    ],
    canonical: `${baseUrl}/games/blackjack`,
  },
  gamesKeno: {
    title: 'Keno — Provably Fair',
    description:
      'Play provably fair Keno using your R2K2 points. Pick your numbers, place your bet, and verify the results on-chain.',
    keywords: [
      'R2K2 keno',
      'provably fair keno',
      'play keno points',
      'R2K2 games',
    ],
    canonical: `${baseUrl}/games/keno`,
  },
  gamesPlinko: {
    title: 'Plinko — Provably Fair',
    description:
      'Play provably fair Plinko using R2K2 points. Drop the ball and watch it bounce to your payout. Fully verifiable results.',
    keywords: [
      'R2K2 plinko',
      'provably fair plinko',
      'play plinko points',
      'R2K2 games',
    ],
    canonical: `${baseUrl}/games/plinko`,
  },
  gamesFairness: {
    title: 'Provably Fair Verification',
    description:
      'Verify the fairness of every R2K2 game result. Learn how our provably fair system works using server seeds, client seeds, and cryptographic hashing.',
    keywords: [
      'provably fair',
      'verify game results',
      'R2K2 fairness',
      'cryptographic fairness',
      'game verification',
    ],
    canonical: `${baseUrl}/games/fairness`,
  },
}

export function generatePageMetadata(pageKey: keyof typeof pageMetadata): Metadata {
  const pageMeta = pageMetadata[pageKey]
  // Set the full title explicitly: the root template is not reliably applied to pages
  // nested under a layout that also defines a title. The home title already leads with the brand.
  const isHome = pageKey === 'home'
  const fullTitle = isHome ? pageMeta.title : `${pageMeta.title} | ${brandName}`

  return {
    title: { absolute: fullTitle },
    description: pageMeta.description,
    keywords: pageMeta.keywords,
    alternates: {
      canonical: pageMeta.canonical,
    },
    openGraph: {
      title: fullTitle,
      description: pageMeta.description,
      url: pageMeta.canonical,
      siteName: brandName,
      type: 'website',
      locale: 'en_US',
      images: [shareImage],
    },
    twitter: {
      card: 'summary_large_image',
      site: '@r2ktwo',
      creator: '@r2ktwo',
      title: fullTitle,
      description: pageMeta.description,
      images: [shareImage],
    },
  }
}

// A page-level openGraph object replaces the root one, so nested pages would
// otherwise lose the image generated by app/opengraph-image.tsx.
const shareImage = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'R2K2 — Roobet $20,000 monthly and LuxDrop $1,500 monthly leaderboards. Use code R2K2.',
}
