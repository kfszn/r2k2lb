import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/staff-auth'
import { getAccessToken } from '@/lib/spotify/client'

export const dynamic = 'force-dynamic'

// Short-lived token for the admin page's Web Playback SDK player. Owner session only.
export async function GET(request: NextRequest) {
  if (getAdminSession(request)?.role !== 'owner') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const accessToken = await getAccessToken().catch(() => null)
  if (!accessToken) return NextResponse.json({ error: 'Spotify is not connected.' }, { status: 409 })
  return NextResponse.json({ accessToken }, { headers: { 'Cache-Control': 'no-store' } })
}
