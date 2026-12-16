import { randomBytes } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/staff-auth'
import { SPOTIFY_SCOPES, getSpotifyCredentials, getSpotifyRedirectUri } from '@/lib/spotify/client'

export const dynamic = 'force-dynamic'

const SPOTIFY_STATE_COOKIE = 'spotify_oauth_state'

export async function GET(request: NextRequest) {
  const adminUrl = new URL('/admin', request.url)
  if (getAdminSession(request)?.role !== 'owner') {
    adminUrl.searchParams.set('spotify_error', 'not_admin')
    return NextResponse.redirect(adminUrl)
  }
  const creds = getSpotifyCredentials()
  if (!creds) {
    adminUrl.searchParams.set('spotify_error', 'not_configured')
    return NextResponse.redirect(adminUrl)
  }

  const state = randomBytes(24).toString('base64url')
  const authorizeUrl = new URL('https://accounts.spotify.com/authorize')
  authorizeUrl.search = new URLSearchParams({
    client_id: creds.clientId,
    response_type: 'code',
    redirect_uri: getSpotifyRedirectUri(),
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: 'true',
  }).toString()

  const response = NextResponse.redirect(authorizeUrl)
  response.cookies.set(SPOTIFY_STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/api/spotify',
    maxAge: 600,
  })
  return response
}
