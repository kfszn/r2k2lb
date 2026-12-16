import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/staff-auth'
import { getSpotifyCredentials, getSupabaseAdmin, loadSpotifyAuth } from '@/lib/spotify/client'

export const dynamic = 'force-dynamic'

function isOwner(request: NextRequest) {
  return getAdminSession(request)?.role === 'owner'
}

export async function GET(request: NextRequest) {
  if (!isOwner(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const row = await loadSpotifyAuth()
  const { data: recent } = await getSupabaseAdmin()
    .from('song_requests')
    .select('id, kick_username, query, track_name, artists, status, error, created_at')
    .order('created_at', { ascending: false })
    .limit(15)

  return NextResponse.json({
    configured: Boolean(getSpotifyCredentials()),
    connected: Boolean(row?.refresh_token),
    account: row?.account_name ?? null,
    requestsEnabled: row?.requests_enabled ?? true,
    updatedAt: row?.updated_at ?? null,
    recent: recent ?? [],
  })
}

// Toggle requests on or off without disconnecting the account.
export async function PATCH(request: NextRequest) {
  if (!isOwner(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => null)
  if (typeof body?.requestsEnabled !== 'boolean') {
    return NextResponse.json({ error: 'requestsEnabled must be true or false' }, { status: 400 })
  }
  const { error } = await getSupabaseAdmin()
    .from('spotify_auth')
    .upsert({ id: 1, requests_enabled: body.requestsEnabled, updated_at: new Date().toISOString() })
  if (error) return NextResponse.json({ error: 'Could not save' }, { status: 500 })
  return NextResponse.json({ requestsEnabled: body.requestsEnabled })
}

export async function DELETE(request: NextRequest) {
  if (!isOwner(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { error } = await getSupabaseAdmin()
    .from('spotify_auth')
    .update({ access_token: null, refresh_token: null, expires_at: null, account_name: null, updated_at: new Date().toISOString() })
    .eq('id', 1)
  if (error) return NextResponse.json({ error: 'Could not disconnect' }, { status: 500 })
  return NextResponse.json({ connected: false })
}
