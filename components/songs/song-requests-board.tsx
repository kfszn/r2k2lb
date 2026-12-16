'use client'

import Image from 'next/image'
import useSWR from 'swr'
import { Music, Loader2 } from 'lucide-react'

interface Track {
  name: string
  artists: string
  albumArt: string | null
  url: string | null
}

interface SongsData {
  enabled: boolean
  nowPlaying: (Track & { progressMs: number; durationMs: number; isPlaying: boolean }) | null
  recent: (Track & { id: string; requestedBy: string; requestedAt: string })[]
}

const fetcher = async (url: string): Promise<SongsData> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Could not load songs')
  return res.json()
}

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`
}

function Cover({ src, size }: { src: string | null; size: number }) {
  if (!src) {
    return (
      <div
        className="flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
        style={{ width: size, height: size }}
      >
        <Music className="h-5 w-5" aria-hidden="true" />
      </div>
    )
  }
  return <Image src={src} alt="" width={size} height={size} unoptimized className="shrink-0 rounded-md object-cover" />
}

export function SongRequestsBoard() {
  const { data, error, isLoading } = useSWR('/api/songs', fetcher, { refreshInterval: 15000 })

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading songs" />
      </div>
    )
  }
  if (error || !data) {
    return <p className="text-muted-foreground">Could not load song requests right now.</p>
  }

  const np = data.nowPlaying
  const progress = np && np.durationMs ? Math.min(100, (np.progressMs / np.durationMs) * 100) : 0

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="now-playing" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="now-playing" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Now playing
          </h2>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs ${
              data.enabled ? 'border-primary/50 text-primary' : 'border-border text-muted-foreground'
            }`}
          >
            {data.enabled ? 'Requests open' : 'Requests closed'}
          </span>
        </div>
        {np ? (
          <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground">
            <Cover src={np.albumArt} size={72} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="min-w-0">
                {np.url ? (
                  <a href={np.url} target="_blank" rel="noopener noreferrer" className="block truncate font-semibold hover:text-primary">
                    {np.name}
                  </a>
                ) : (
                  <p className="truncate font-semibold">{np.name}</p>
                )}
                <p className="truncate text-sm text-muted-foreground">{np.artists}</p>
              </div>
              <div
                className="h-1 w-full overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Song progress"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">Nothing playing right now.</p>
        )}
      </section>

      <section aria-labelledby="recent-requests" className="flex flex-col gap-3">
        <h2 id="recent-requests" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Recent requests
        </h2>
        {data.recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">No requests yet. Be the first with !song in chat.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card text-card-foreground">
            {data.recent.map((song) => (
              <li key={song.id} className="flex items-center gap-3 p-3">
                <Cover src={song.albumArt} size={44} />
                <div className="min-w-0 flex-1">
                  {song.url ? (
                    <a href={song.url} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium hover:text-primary">
                      {song.name}
                    </a>
                  ) : (
                    <p className="truncate text-sm font-medium">{song.name}</p>
                  )}
                  <p className="truncate text-xs text-muted-foreground">{song.artists}</p>
                </div>
                <div className="shrink-0 text-right text-xs">
                  <p className="text-foreground">@{song.requestedBy}</p>
                  <p className="text-muted-foreground">{timeAgo(song.requestedAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
