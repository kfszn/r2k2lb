import type { Metadata } from 'next'
import Header from '@/components/header'
import { SongRequestsBoard } from '@/components/songs/song-requests-board'

export const metadata: Metadata = {
  title: 'Song Requests | R2K2',
  description: 'See what is playing on the R2K2 stream and request songs from Kick chat with !song.',
  alternates: { canonical: '/songs' },
}

export default function SongsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10">
        <header className="flex flex-col gap-2">
          <h1 className="text-balance text-3xl font-bold tracking-tight">Song Requests</h1>
          <p className="text-pretty leading-relaxed text-muted-foreground">
            Type <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm text-foreground">!song</code> followed by a
            song name or a Spotify link in Kick chat and it goes straight into the stream queue.
          </p>
        </header>
        <SongRequestsBoard />
      </main>
    </div>
  )
}
