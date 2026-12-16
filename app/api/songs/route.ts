import { NextResponse } from 'next/server'
import { loadSpotifyAuth } from '@/lib/spotify/client'
import { getQueue, syncQueue } from '@/lib/spotify/queue'

export const dynamic = 'force-dynamic'

// Public: what is playing plus the upcoming request queue. No tokens or errors are exposed.
export async function GET() {
  const auth = await loadSpotifyAuth()
  const connected = Boolean(auth?.refresh_token)

  const [nowPlaying, queue] = await Promise.all([
    connected ? syncQueue().catch(() => null) : Promise.resolve(null),
    getQueue(),
  ])

  return NextResponse.json(
    {
      enabled: connected && (auth?.requests_enabled ?? true),
      nowPlaying,
      upNext: queue.map((q) => ({
        id: q.id,
        requestedBy: q.kickUsername,
        name: q.name,
        artists: q.artists,
        albumArt: q.albumArt,
        url: q.trackUri ? `https://open.spotify.com/track/${q.trackUri.split(':').pop()}` : null,
      })),
    },
    { headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=20' } },
  )
}
