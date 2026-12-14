import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/staff-auth'
import { exchangeSpotifyCode, getSupabaseAdmin } from '@/lib/spotify/client'

export const dynamic = 'force-dynamic'

const STATE_COOKIE = 'spotify_oauth_state'

function sameState(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

export async function GET(request: NextRequest) {
  const adminUrl = new URL('/admin', request.url)
  const fail = (code: string) => {
    adminUrl.searchParams.set('spotify_error', code)
    const res = NextResponse.redirect(adminUrl)
    res.cookies.delete({ name: STATE_COOKIE, path: '/api/spotify' })
    return res
  }

  if (getAdminSession(request)?.role !== 'owner') return fail('not_admin')

  const code = request.nextUrl.searchParams.get('code')
  const state = request.nextUrl.searchParams.get('state')
  const expected = request.cookies.get(STATE_COOKIE)?.value
  if (request.nextUrl.searchParams.get('error')) return fail('denied')
  if (!code || !state) return fail('missing_params')
  if (!expected || !sameState(state, expected)) return fail('invalid_state')

  let tokens
  try {
    tokens = await exchangeSpotifyCode(code)
  } catch {
    return fail('token_exchange_failed')
  }
  if (!tokens.refresh_token) return fail('no_refresh_token')

  let accountName: string | null = null
  try {
    const me = await fetch('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: 'no-store',
    })
    if (me.ok) {
      const profile = await me.json()
      accountName = profile.display_name || profile.id || null
    }
  } catch {
    // The profile is only shown in the admin card; the connection still works without it.
  }

  const { error } = await getSupabaseAdmin()
    .from('spotify_auth')
    .upsert({
      id: 1,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      account_name: accountName,
      updated_at: new Date().toISOString(),
    })
  if (error) return fail('db_error')

  adminUrl.searchParams.set('spotify', 'success')
  const res = NextResponse.redirect(adminUrl)
  res.cookies.delete({ name: STATE_COOKIE, path: '/api/spotify' })
  return res
}
