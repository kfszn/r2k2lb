import { roobetDice, roobetKeno, roobetLimbo, roobetMines } from './roobet'
import { stakeBlackjack, stakeDice, stakeKeno, stakeLimbo, stakeMines, stakePlinko } from './stake'
import type { Card, GameId, GameParams, Outcome, PlinkoRisk, SiteId } from './types'

export const GAMES: { id: GameId; name: string }[] = [
  { id: 'dice', name: 'Dice' },
  { id: 'limbo', name: 'Limbo' },
  { id: 'mines', name: 'Mines' },
  { id: 'keno', name: 'Keno' },
  { id: 'plinko', name: 'Plinko' },
  { id: 'blackjack', name: 'Blackjack' },
]

export const SITES: {
  id: SiteId
  name: string
  scheme: string
  games: GameId[]
  unsupportedNote: string
}[] = [
  {
    id: 'roobet',
    name: 'Roobet',
    scheme: 'HMAC-SHA512(serverSeed, "clientSeed - nonce")',
    games: ['dice', 'limbo', 'mines', 'keno'],
    unsupportedNote:
      "Roobet hasn't published reproducible code for this game, so we don't guess at it. Use Roobet's own fairness page for these bets.",
  },
  {
    id: 'stake',
    name: 'Stake',
    scheme: 'HMAC-SHA256(serverSeed, "clientSeed:nonce:cursor")',
    games: ['dice', 'limbo', 'mines', 'keno', 'plinko', 'blackjack'],
    unsupportedNote: '',
  },
]

export function isSupported(site: SiteId, game: GameId) {
  return SITES.find((s) => s.id === site)?.games.includes(game) ?? false
}

export const STAKE_PLINKO: Record<PlinkoRisk, Record<number, number[]>> = {
  low: {
    8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    9: [5.6, 2, 1.6, 1, 0.7, 0.7, 1, 1.6, 2, 5.6],
    10: [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
    11: [8.4, 3, 1.9, 1.3, 1, 0.7, 0.7, 1, 1.3, 1.9, 3, 8.4],
    12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    13: [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7, 0.7, 0.9, 1.2, 1.9, 3, 4, 8.1],
    14: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
    15: [15, 8, 3, 2, 1.5, 1.1, 1, 0.7, 0.7, 1, 1.1, 1.5, 2, 3, 8, 15],
    16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
  },
  medium: {
    8: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    9: [18, 4, 1.7, 0.9, 0.5, 0.5, 0.9, 1.7, 4, 18],
    10: [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
    11: [24, 6, 3, 1.8, 0.7, 0.5, 0.5, 0.7, 1.8, 3, 6, 24],
    12: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    13: [43, 13, 6, 3, 1.3, 0.7, 0.4, 0.4, 0.7, 1.3, 3, 6, 13, 43],
    14: [58, 15, 7, 4, 1.9, 1, 0.5, 0.2, 0.5, 1, 1.9, 4, 7, 15, 58],
    15: [88, 18, 11, 5, 3, 1.3, 0.5, 0.3, 0.3, 0.5, 1.3, 3, 5, 11, 18, 88],
    16: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
  },
  high: {
    8: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
    9: [43, 7, 2, 0.6, 0.2, 0.2, 0.6, 2, 7, 43],
    10: [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76],
    11: [120, 14, 5.2, 1.4, 0.4, 0.2, 0.2, 0.4, 1.4, 5.2, 14, 120],
    12: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
    13: [260, 37, 11, 4, 1, 0.2, 0.2, 0.2, 0.2, 1, 4, 11, 37, 260],
    14: [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 5, 18, 56, 420],
    15: [620, 83, 27, 8, 3, 0.5, 0.2, 0.2, 0.2, 0.2, 0.5, 3, 8, 27, 83, 620],
    16: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
  },
}

export async function computeOutcome(
  site: SiteId,
  game: GameId,
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  params: GameParams,
): Promise<Outcome> {
  if (!isSupported(site, game)) throw new Error('This game is not supported for the selected site.')
  if (site === 'roobet') {
    if (game === 'dice') return { game, roll: await roobetDice(serverSeed, clientSeed, nonce) }
    if (game === 'limbo') return { game, multiplier: await roobetLimbo(serverSeed, clientSeed, nonce) }
    if (game === 'mines') return { game, mines: await roobetMines(serverSeed, clientSeed, nonce, params.mines) }
    return { game: 'keno', drawn: await roobetKeno(serverSeed, clientSeed, nonce) }
  }
  switch (game) {
    case 'dice':
      return { game, roll: await stakeDice(serverSeed, clientSeed, nonce) }
    case 'limbo':
      return { game, multiplier: await stakeLimbo(serverSeed, clientSeed, nonce) }
    case 'mines':
      return { game, mines: await stakeMines(serverSeed, clientSeed, nonce, params.mines) }
    case 'keno':
      return { game, drawn: await stakeKeno(serverSeed, clientSeed, nonce) }
    case 'plinko': {
      const { path, bucket } = await stakePlinko(serverSeed, clientSeed, nonce, params.plinkoRows)
      return { game, path, bucket, multiplier: STAKE_PLINKO[params.plinkoRisk][params.plinkoRows][bucket] }
    }
    case 'blackjack':
      return { game, cards: await stakeBlackjack(serverSeed, clientSeed, nonce) }
  }
}

export function cardValue(card: Card) {
  if (card.rank === 'A') return 11
  if (['J', 'Q', 'K'].includes(card.rank)) return 10
  return Number(card.rank)
}

export function isNatural(a: Card, b: Card) {
  return cardValue(a) + cardValue(b) === 21
}

function choose(n: number, k: number) {
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return r
}

export function minesMultiplier(mines: number, picks: number, rtp = 0.99) {
  if (picks === 0) return 1
  return Math.floor(rtp * (choose(25, picks) / choose(25 - mines, picks)) * 100) / 100
}

export function diceMultiplier(chance: number, rtp = 0.99) {
  if (chance <= 0) return 0
  return Math.floor(((rtp * 100) / chance) * 10000) / 10000
}
