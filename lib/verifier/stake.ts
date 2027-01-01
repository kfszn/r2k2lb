import { bytesToFloats, hmac } from './hash'
import type { Card } from './types'

// Stake's published scheme: HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`), 4 bytes per float.
async function stakeFloats(serverSeed: string, clientSeed: string, nonce: number, count: number) {
  let floats: number[] = []
  let cursor = 0
  while (floats.length < count) {
    const bytes = await hmac('SHA-256', serverSeed, `${clientSeed}:${nonce}:${cursor}`)
    floats = floats.concat(bytesToFloats(bytes, 8))
    cursor += 1
  }
  return floats.slice(0, count)
}

function drawWithoutReplacement(floats: number[], poolSize: number) {
  const pool = Array.from({ length: poolSize }, (_, i) => i)
  return floats.map((f, i) => pool.splice(Math.floor(f * (poolSize - i)), 1)[0])
}

export async function stakeDice(serverSeed: string, clientSeed: string, nonce: number) {
  const [f] = await stakeFloats(serverSeed, clientSeed, nonce, 1)
  return Math.floor(f * 10001) / 100
}

export async function stakeLimbo(serverSeed: string, clientSeed: string, nonce: number) {
  const [f] = await stakeFloats(serverSeed, clientSeed, nonce, 1)
  const point = (1e8 / (f * 1e8)) * 0.99
  return Math.min(1e6, Math.max(1, Math.floor(point * 100) / 100))
}

export async function stakeMines(serverSeed: string, clientSeed: string, nonce: number, mineCount: number) {
  const floats = await stakeFloats(serverSeed, clientSeed, nonce, 24)
  return drawWithoutReplacement(floats, 25)
    .slice(0, mineCount)
    .sort((a, b) => a - b)
}

export async function stakeKeno(serverSeed: string, clientSeed: string, nonce: number) {
  const floats = await stakeFloats(serverSeed, clientSeed, nonce, 10)
  return drawWithoutReplacement(floats, 40).map((n) => n + 1)
}

export async function stakePlinko(serverSeed: string, clientSeed: string, nonce: number, rows: number) {
  const floats = await stakeFloats(serverSeed, clientSeed, nonce, rows)
  const path = floats.map((f) => Math.floor(f * 2))
  return { path, bucket: path.reduce((a, b) => a + b, 0) }
}

const SUITS = ['♦', '♥', '♠', '♣'] as const
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const

export async function stakeBlackjack(serverSeed: string, clientSeed: string, nonce: number, count = 12): Promise<Card[]> {
  const floats = await stakeFloats(serverSeed, clientSeed, nonce, count)
  return floats.map((f) => {
    const index = Math.floor(f * 52)
    return { rank: RANKS[Math.floor(index / 4)], suit: SUITS[index % 4] }
  })
}
