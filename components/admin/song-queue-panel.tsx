'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { ArrowUp, ArrowDown, ChevronsUp, Loader2, Music, Pause, Play, SkipForward, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface NowPlaying {
  name: string;
  artists: string;
  albumArt: string | null;
  durationMs: number;
  progressMs: number;
  isPlaying: boolean;
}

interface QueueItem {
  id: string;
  kickUsername: string;
  name: string;
  artists: string;
  albumArt: string | null;
  durationMs: number | null;
  status: 'pending' | 'sent';
}

interface QueueData {
  nowPlaying: NowPlaying | null;
  queue: QueueItem[];
}

type Action = 'pause' | 'play' | 'skip' | 'up' | 'down' | 'top' | 'remove';

const fetcher = async (url: string): Promise<QueueData> => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load queue');
  return res.json();
};

function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function Cover({ src, size }: { src: string | null; size: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-14 w-14' : 'h-9 w-9';
  if (!src) {
    return (
      <div className={`flex shrink-0 items-center justify-center rounded bg-muted text-muted-foreground ${box}`}>
        <Music className="h-4 w-4" aria-hidden="true" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`shrink-0 rounded object-cover ${box}`} />;
}

export function SongQueuePanel() {
  // The panel's polling is what feeds the next request to Spotify, so keep it fairly frequent.
  const { data, isLoading, mutate } = useSWR('/api/admin/spotify/queue', fetcher, { refreshInterval: 5000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: Action, id?: string) => {
    setBusy(id ? `${action}:${id}` : action);
    setError(null);
    const res = await fetch('/api/admin/spotify/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id }),
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body) mutate(body, { revalidate: false });
    else {
      setError(body?.error ?? 'That did not work, try again.');
      mutate();
    }
    setBusy(null);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading queue" />
      </div>
    );
  }

  const np = data?.nowPlaying ?? null;
  const queue = data?.queue ?? [];
  const pending = queue.filter((q) => q.status === 'pending');
  const progress = np && np.durationMs ? Math.min(100, (np.progressMs / np.durationMs) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Now playing" className="flex flex-col gap-3 rounded-md border border-border/60 p-3">
        {np ? (
          <div className="flex items-center gap-3">
            <Cover src={np.albumArt} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{np.name}</p>
              <p className="truncate text-xs text-muted-foreground">{np.artists}</p>
              <div className="mt-2 flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                <span>{formatTime(np.progressMs)}</span>
                <div
                  className="h-1 flex-1 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label="Song progress"
                  aria-valuenow={Math.round(progress)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
                </div>
                <span>{formatTime(np.durationMs)}</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Nothing playing. Open Spotify and start any song or playlist.</p>
        )}

        <div className="flex gap-2">
          {np?.isPlaying ? (
            <Button size="sm" variant="secondary" onClick={() => run('pause')} disabled={busy !== null} className="flex-1">
              {busy === 'pause' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pause className="h-4 w-4" />}
              Pause
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => run('play')} disabled={busy !== null} className="flex-1">
              {busy === 'play' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Play
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => run('skip')} disabled={busy !== null || !np} className="flex-1">
            {busy === 'skip' ? <Loader2 className="h-4 w-4 animate-spin" /> : <SkipForward className="h-4 w-4" />}
            Skip
          </Button>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/50 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      <section aria-labelledby="song-queue-heading" className="flex flex-col gap-1">
        <p id="song-queue-heading" className="text-xs font-medium text-muted-foreground">
          Up next ({queue.length})
        </p>
        {queue.length === 0 ? (
          <p className="rounded-md border border-border/60 px-3 py-3 text-xs text-muted-foreground">
            No requests waiting. Chat can add songs with !song.
          </p>
        ) : (
          <ol className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
            {queue.map((item) => {
              const index = pending.findIndex((p) => p.id === item.id);
              const locked = item.status === 'sent';
              const rowBusy = busy?.endsWith(`:${item.id}`);
              return (
                <li key={item.id} className="flex items-center gap-2 px-2 py-2">
                  <Cover src={item.albumArt} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.artists} · @{item.kickUsername}
                    </p>
                  </div>
                  {locked ? (
                    <Badge variant="secondary" className="shrink-0">
                      In Spotify
                    </Badge>
                  ) : (
                    <div className="flex shrink-0 items-center">
                      {rowBusy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => run('top', item.id)}
                        disabled={busy !== null || index === 0}
                        aria-label={`Play ${item.name} next`}
                      >
                        <ChevronsUp className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => run('up', item.id)}
                        disabled={busy !== null || index === 0}
                        aria-label={`Move ${item.name} up`}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => run('down', item.id)}
                        disabled={busy !== null || index === pending.length - 1}
                        aria-label={`Move ${item.name} down`}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => run('remove', item.id)}
                        disabled={busy !== null}
                        aria-label={`Remove ${item.name}`}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          Keep this page open while streaming. Each request goes to Spotify about 25 seconds before the current song ends,
          so you can reorder or remove anything until then.
        </p>
      </section>
    </div>
  );
}
