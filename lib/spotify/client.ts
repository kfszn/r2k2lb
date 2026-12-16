import 'server-only'
import { createClient } from '@supabase/supabase-js'

export const SPOTIFY_SCOPES = [
  'user-modify-playback-state',
  'user-read-playback-state',
  'user-read-currently-playing',
].join(' ')

export interface SpotifyAuthRow {
  access_token: string | null
  refresh_token: string | null
  expires_at: string | null
  account_name: string | null
  requests_enabled: boolean
  updated_at: string
}

export interface SpotifyTrack {
  uri: string
  name: string
  artists: string
  albumArt: string | null
  durationMs: number
  explicit: boolean
  url: string
}

export function getSupabaseAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

export function getSpotifyCredentials() {
  const clientId = process.env.SPOTIFY_CLIENT_ID
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET
  return clientId && clientSecret ? { clientId, clientSecret } : null
}

export function getSpotifyRedirectUri() {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.r2k2.gg').replace(/\/+$/, '')
  return `${site}/api/spotify/callback`
}

function basicAuthHeader() {
  const creds = getSpotifyCredentials()
  if (!creds) throw new Error('Spotify is not configured')
  return `Basic ${Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64')}`
}

export async function loadSpotifyAuth(): Promise<SpotifyAuthRow | null> {
  const { data } = await getSupabaseAdmin()
    .from('spotify_auth')
    .select('access_token, refresh_token, expires_at, account_name, requests_enabled, updated_at')
    .eq('id', 1)
    .maybeSingle()
  return (data as SpotifyAuthRow | null) ?? null
}

export async function exchangeSpotifyCode(code: string) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: basicAuthHeader(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: getSpotifyRedirectUri() }),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`token exchange failed (${res.status})`)
  return (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number }
}

async function refreshAccessToken(refreshToken: string) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: basicAuthHeader(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`token refresh failed (${res.status})`)
  const body = (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number }

  await getSupabaseAdmin()
    .from('spotify_auth')
    .update({
      access_token: body.access_token,
      // Spotify only sometimes rotates the refresh token.
      refresh_token: body.refresh_token ?? refreshToken,
      expires_at: new Date(Date.now() + body.expires_in * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)

  return body.access_token
}

async function getAccessToken() {
  const row = await loadSpotifyAuth()
  if (!row?.refresh_token) return null
  const expiresAt = row.expires_at ? new Date(row.expires_at).getTime() : 0
  if (row.access_token && expiresAt - Date.now() > 60_000) return row.access_token
  return refreshAccessToken(row.refresh_token)
}

async function spotifyFetch(path: string, init?: RequestInit) {
  const token = await getAccessToken()
  if (!token) throw new SpotifyError('not_connected')
  return fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: { ...init?.headers, Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
}

export class SpotifyError extends Error {
  constructor(public code: 'not_connected' | 'no_device' | 'not_premium' | 'not_found' | 'api_error') {
    super(code)
  }
}

function toTrack(item: Record<string, any>): SpotifyTrack {
  return {
    uri: item.uri,
    name: item.name,
    artists: (item.artists ?? []).map((a: { name: string }) => a.name).join(', '),
    albumArt: item.album?.images?.at(-2)?.url ?? item.album?.images?.[0]?.url ?? null,
    durationMs: item.duration_ms,
    explicit: Boolean(item.explicit),
    url: item.external_urls?.spotify ?? '',
  }
}

const TRACK_ID_PATTERN = /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/|spotify:track:)([A-Za-z0-9]{22})/

/** Accepts a Spotify track link/URI or free-text search, returning the best match. */
export async function findTrack(query: string): Promise<SpotifyTrack | null> {
  const id = query.match(TRACK_ID_PATTERN)?.[1]
  const res = id
    ? await spotifyFetch(`/tracks/${id}`)
    : await spotifyFetch(`/search?${new URLSearchParams({ q: query, type: 'track', limit: '1' })}`)

  if (res.status === 404 || res.status === 400) return null
  if (!res.ok) throw new SpotifyError('api_error')
  const body = await res.json()
  const item = id ? body : body.tracks?.items?.[0]
  return item ? toTrack(item) : null
}

export async function addToQueue(uri: string) {
  const res = await spotifyFetch(`/me/player/queue?${new URLSearchParams({ uri })}`, { method: 'POST' })
  if (res.ok) return
  if (res.status === 404) throw new SpotifyError('no_device')
  if (res.status === 403) throw new SpotifyError('not_premium')
  throw new SpotifyError('api_error')
}

export async function playerControl(action: 'pause' | 'play' | 'next') {
  const res = await spotifyFetch(`/me/player/${action}`, { method: action === 'next' ? 'POST' : 'PUT' })
  if (res.ok) return
  if (res.status === 404) throw new SpotifyError('no_device')
  if (res.status === 403) throw new SpotifyError('not_premium')
  throw new SpotifyError('api_error')
}

export async function getNowPlaying(): Promise<(SpotifyTrack & { progressMs: number; isPlaying: boolean }) | null> {
  try {
    const res = await spotifyFetch('/me/player/currently-playing')
    if (res.status === 204 || !res.ok) return null
    const body = await res.json()
    if (!body?.item || body.currently_playing_type !== 'track') return null
    return { ...toTrack(body.item), progressMs: body.progress_ms ?? 0, isPlaying: Boolean(body.is_playing) }
  } catch {
    return null
  }
}
