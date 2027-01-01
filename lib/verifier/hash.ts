type HashAlg = 'SHA-256' | 'SHA-512'

const encoder = new TextEncoder()
const keyCache = new Map<string, Promise<CryptoKey>>()

function getKey(alg: HashAlg, key: string) {
  const id = `${alg}|${key}`
  let cached = keyCache.get(id)
  if (!cached) {
    if (keyCache.size > 64) keyCache.clear()
    cached = crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: alg }, false, ['sign'])
    keyCache.set(id, cached)
  }
  return cached
}

export async function hmac(alg: HashAlg, key: string, message: string): Promise<Uint8Array> {
  const cryptoKey = await getKey(alg, key)
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message))
  return new Uint8Array(sig)
}

export function toHex(bytes: Uint8Array) {
  let out = ''
  for (const b of bytes) out += b.toString(16).padStart(2, '0')
  return out
}

export async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text))
  return toHex(new Uint8Array(digest))
}

export function bytesToFloats(bytes: Uint8Array, count: number) {
  const floats: number[] = []
  for (let i = 0; i + 4 <= bytes.length && floats.length < count; i += 4) {
    floats.push(bytes[i] / 256 + bytes[i + 1] / 256 ** 2 + bytes[i + 2] / 256 ** 3 + bytes[i + 3] / 256 ** 4)
  }
  return floats
}
