import { NextResponse } from 'next/server'
import { getNowPlaying, getSupabaseAdmin, loadSpotifyAuth } from '@/lib/spotify/client'

export const dynamic = 'force-dynamic'

// Public: what is playing plus the latest chat requests. No tokens or errors are exposed.
export async function GET() {
  const auth = await loadSpotifyAuth()
  const connected = Boolean(auth?.refresh_token)

  const [nowPlaying, recent] = await Promise.all([
    connected ? getNowPlaying() : Promise.resolve(null),
    getSupabaseAdmin()
      .from('song_requests')
      .select('id, kick_username, track_name, artists, album_art, track_uri, created_at')
      .eq('status', 'queued')
      .order('created_at', { ascending: false })
      .limit(20),
  ])

  return NextResponse.json(
    {
      enabled: connected && (auth?.requests_enabled ?? true),
      nowPlaying,
      recent: (recent.data ?? []).map((r) => ({
        id: r.id,
        requestedBy: r.kick_username,
        name: r.track_name,
        artists: r.artists,
        albumArt: r.album_art,
        url: r.track_uri ? `https://open.spotify.com/track/${String(r.track_uri).split(':').pop()}` : null,
        requestedAt: r.created_at,
      })),
    },
    { headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=20' } },
  )
}
