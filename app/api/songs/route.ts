import { NextResponse } from 'next/server'
import { loadSpotifyAuth } from '@/lib/spotify/client'
import { getCurrent, getQueue } from '@/lib/spotify/queue'

export const dynamic = 'force-dynamic'

function trackUrl(uri: string | null) {
  return uri ? `https://open.spotify.com/track/${uri.split(':').pop()}` : null
}

// Public: the request playing on the admin player plus the upcoming queue. No tokens or errors are exposed.
export async function GET() {
  const auth = await loadSpotifyAuth()
  const connected = Boolean(auth?.refresh_token)
  const [current, queue] = await Promise.all([getCurrent(), getQueue()])

  const durationMs = current?.durationMs ?? 0
  const elapsed = current?.startedAt ? Date.now() - new Date(current.startedAt).getTime() : 0
  const nowPlaying =
    current && durationMs && elapsed < durationMs + 60_000
      ? {
          name: current.name,
          artists: current.artists,
          albumArt: current.albumArt,
          url: trackUrl(current.trackUri),
          requestedBy: current.kickUsername,
          durationMs,
          progressMs: Math.min(durationMs, Math.max(0, elapsed)),
          isPlaying: true,
        }
      : null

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
        url: trackUrl(q.trackUri),
      })),
    },
    { headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=20' } },
  )
}
