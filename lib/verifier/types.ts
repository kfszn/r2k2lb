export type SiteId = 'roobet' | 'stake'
export type GameId = 'dice' | 'limbo' | 'mines' | 'keno' | 'plinko' | 'blackjack'
export type PlinkoRisk = 'low' | 'medium' | 'high'

export type Card = { rank: string; suit: '♦' | '♥' | '♠' | '♣' }

export type Seeds = { hashedServerSeed: string; serverSeed: string; clientSeed: string }

export type GameParams = { mines: number; plinkoRows: number; plinkoRisk: PlinkoRisk }

export type Outcome =
  | { game: 'dice'; roll: number }
  | { game: 'limbo'; multiplier: number }
  | { game: 'mines'; mines: number[] }
  | { game: 'keno'; drawn: number[] }
  | { game: 'plinko'; bucket: number; path: number[]; multiplier: number }
  | { game: 'blackjack'; cards: Card[] }
