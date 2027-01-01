import { bytesToFloats, hmac, toHex } from './hash'

// Ported from Roobet's published verifier code (codesandbox sandboxes linked on roobet.com/fair).

export async function roobetFinalHash(serverSeed: string, clientSeed: string, nonce: number) {
  return toHex(await hmac('SHA-512', serverSeed, `${clientSeed} - ${nonce}`))
}

const ZERO = BigInt(0)
const ONE = BigInt(1)
const TWO = BigInt(2)
const TEN = BigInt(10)

function pow10(n: number) {
  let r = ONE
  for (let i = 0; i < n; i++) r *= TEN
  return r
}

const TWO_POW_64 = BigInt('18446744073709551616')

type Decimal = { coef: bigint; exp: number }

// Rounds num/den to `digits` significant decimal digits (half-up), matching Roobet's decimal library.
function toSignificant(num: bigint, den: bigint, digits = 20): Decimal {
  if (num === ZERO) return { coef: ZERO, exp: 0 }
  const lower = pow10(digits - 1)
  const upper = pow10(digits)
  const scaled = (shift: number): [bigint, bigint] => (shift >= 0 ? [num * pow10(shift), den] : [num, den * pow10(-shift)])
  const value = (shift: number) => {
    const [a, b] = scaled(shift)
    return a / b
  }
  let shift = 0
  while (value(shift) < lower) shift += 1
  while (value(shift) >= upper) shift -= 1
  const [a, b] = scaled(shift)
  let rounded = (TWO * a + b) / (TWO * b)
  if (rounded === upper) {
    rounded = lower
    shift -= 1
  }
  return { coef: rounded, exp: -shift }
}

function truncateToDecimals({ coef, exp }: Decimal, decimals: number) {
  return exp + decimals >= 0 ? coef * pow10(exp + decimals) : coef / pow10(-(exp + decimals))
}

async function roobetEntropyFloat(serverSeed: string, clientSeed: string, nonce: number) {
  const finalHash = await roobetFinalHash(serverSeed, clientSeed, nonce)
  const entropy = toHex(await hmac('SHA-512', finalHash, '0'))
  const int = BigInt(`0x${entropy.slice(0, 16)}`)
  return toSignificant(int, TWO_POW_64)
}

export async function roobetDice(serverSeed: string, clientSeed: string, nonce: number) {
  const decimal = await roobetEntropyFloat(serverSeed, clientSeed, nonce)
  return Number(truncateToDecimals(decimal, 4)) / 100
}

const LIMBO_MIN = BigInt(100)
const LIMBO_MAX = BigInt(100000000)

// multiplier = 0.98 / (1 - float), truncated to 2 decimals, clamped to 1x..1,000,000x.
export async function roobetLimbo(serverSeed: string, clientSeed: string, nonce: number) {
  const float = await roobetEntropyFloat(serverSeed, clientSeed, nonce)
  const remainder: Decimal = float.coef === ZERO ? { coef: ONE, exp: 0 } : { coef: pow10(-float.exp) - float.coef, exp: float.exp }
  let cents: bigint
  if (remainder.coef <= ZERO) cents = LIMBO_MAX
  else {
    const normalized = toSignificant(remainder.coef, ONE)
    const shift = normalized.exp + remainder.exp
    const quotient = toSignificant(BigInt(98), normalized.coef)
    cents = truncateToDecimals({ coef: quotient.coef, exp: quotient.exp - 2 - shift }, 2)
  }
  if (cents < LIMBO_MIN) cents = LIMBO_MIN
  if (cents > LIMBO_MAX) cents = LIMBO_MAX
  return Number(cents) / 100
}

async function roobetShuffle(size: number, finalHash: string) {
  let floats: number[] = []
  let round = 0
  while (floats.length < size) {
    const bytes = await hmac('SHA-256', String(round), finalHash)
    floats = floats.concat(bytesToFloats(bytes, 8))
    round += 1
  }
  floats = floats.slice(0, size)
  const order = Array.from({ length: size }, (_, i) => i)
  let cursor = 0
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(floats[cursor] * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
    cursor += 1
  }
  return order
}

export async function roobetMines(serverSeed: string, clientSeed: string, nonce: number, mineCount: number) {
  const finalHash = await roobetFinalHash(serverSeed, clientSeed, nonce)
  const order = await roobetShuffle(25, finalHash)
  return order.slice(0, mineCount).sort((a, b) => a - b)
}

export async function roobetKeno(serverSeed: string, clientSeed: string, nonce: number) {
  const finalHash = await roobetFinalHash(serverSeed, clientSeed, nonce)
  const order = await roobetShuffle(40, finalHash)
  return order.slice(0, 10).map((n) => n + 1)
}
