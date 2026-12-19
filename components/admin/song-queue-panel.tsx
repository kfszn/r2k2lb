'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import {
  ArrowDown,
  ArrowUp,
  ChevronsUp,
  Loader2,
  Music,
  Pause,
  Play,
  Power,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface QueueItem {
  id: string;
  kickUsername: string;
  trackUri: string;
  name: string;
  artists: string;
  albumArt: string | null;
  durationMs: number | null;
}

interface QueueData {
  current: QueueItem | null;
  queue: QueueItem[];
}

interface SdkTrack {
  uri: string;
  name: string;
  artists: { name: string }[];
  album: { images: { url: string }[] };
  duration_ms: number;
  linked_from?: { uri: string | null };
}

interface SdkState {
  paused: boolean;
  position: number;
  duration: number;
  track_window: { current_track: SdkTrack | null };
}

interface SdkPlayer {
  connect(): Promise<boolean>;
  disconnect(): void;
  activateElement?(): Promise<void>;
  addListener(event: string, cb: (arg: any) => void): void;
  pause(): Promise<void>;
  resume(): Promise<void>;
  setVolume(volume: number): Promise<void>;
}

declare global {
  interface Window {
    Spotify?: { Player: new (options: Record<string, unknown>) => SdkPlayer };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

type PlayerStatus = 'off' | 'loading' | 'starting' | 'ready' | 'error';
type QueueAction = 'next' | 'skip' | 'up' | 'down' | 'top' | 'remove';

// Gives a freshly started song time to report "playing" before we judge it as finished.
const START_GRACE_MS = 8000;

let sdkPromise: Promise<void> | null = null;
function loadSdk() {
  if (window.Spotify) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise<void>((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = () => resolve();
      const script = document.createElement('script');
      script.src = 'https://sdk.scdn.co/spotify-player.js';
      script.async = true;
      script.onerror = () => {
        sdkPromise = null;
        reject(new Error('Spotify player failed to load'));
      };
      document.body.appendChild(script);
    });
  }
  return sdkPromise;
}

const fetcher = async (url: string): Promise<QueueData> => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load queue');
  return res.json();
};

function matches(track: SdkTrack | null | undefined, uri: string | undefined) {
  return Boolean(track && uri && (track.uri === uri || track.linked_from?.uri === uri));
}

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
  const { data, isLoading, mutate } = useSWR('/api/admin/spotify/queue', fetcher, { refreshInterval: 5000 });
  const [status, setStatus] = useState<PlayerStatus>('off');
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [sdkState, setSdkState] = useState<SdkState | null>(null);
  const [stateAt, setStateAt] = useState(0);
  const [, setTick] = useState(0);
  const [volume, setVolume] = useState(50);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const playerRef = useRef<SdkPlayer | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  const inFlight = useRef(false);
  const holdUntil = useRef(0);
  const userPaused = useRef(false);

  useEffect(() => {
    loadSdk().catch(() => setPlayerError('The Spotify player could not load. Refresh the page.'));
    return () => {
      playerRef.current?.disconnect();
      playerRef.current = null;
    };
  }, []);

  const playing = Boolean(sdkState && !sdkState.paused);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  const post = useCallback(
    async (action: QueueAction, id?: string): Promise<QueueData | null> => {
      setBusy(id ? `${action}:${id}` : action);
      setError(null);
      const res = await fetch('/api/admin/spotify/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id, deviceId: deviceIdRef.current }),
      });
      const body = await res.json().catch(() => null);
      setBusy(null);
      if (res.ok && body) {
        mutate(body, { revalidate: false });
        return body as QueueData;
      }
      setError(body?.error ?? 'That did not work, try again.');
      mutate();
      return null;
    },
    [mutate],
  );

  const advance = useCallback(
    async (action: 'next' | 'skip') => {
      if (inFlight.current || !deviceIdRef.current) return;
      inFlight.current = true;
      userPaused.current = false;
      holdUntil.current = Date.now() + START_GRACE_MS;
      const result = await post(action);
      if (result && !result.current && sdkState && !sdkState.paused) await playerRef.current?.pause().catch(() => {});
      inFlight.current = false;
    },
    [post, sdkState],
  );

  // Decides when the admin player should move on: the request ended, the player drifted to
  // another track, or the player is idle while requests are waiting.
  const evaluate = useCallback(() => {
    if (status !== 'ready' || !data || inFlight.current || userPaused.current) return;
    if (Date.now() < holdUntil.current) return;

    const current = data.current;
    const waiting = data.queue.length;
    const track = sdkState?.track_window.current_track;

    if (playing && current && matches(track, current.trackUri)) return;
    if (sdkState?.paused && sdkState.position > 0) return;
    if (playing && !current && waiting === 0) {
      playerRef.current?.pause().catch(() => {});
      return;
    }
    if (!current && waiting === 0) return;
    void advance('next');
  }, [status, data, sdkState, playing, advance]);

  useEffect(() => {
    evaluate();
    const id = window.setInterval(evaluate, 3000);
    return () => window.clearInterval(id);
  }, [evaluate]);

  const startPlayer = async () => {
    if (!window.Spotify) {
      setStatus('loading');
      try {
        await loadSdk();
      } catch {
        setStatus('error');
        setPlayerError('The Spotify player could not load. Refresh the page.');
        return;
      }
    }
    if (!window.Spotify) return;

    setPlayerError(null);
    setStatus('starting');
    playerRef.current?.disconnect();

    const fail = (text: string) => {
      setStatus('error');
      setPlayerError(text);
      deviceIdRef.current = null;
    };

    const player = new window.Spotify.Player({
      name: 'R2K2 Song Requests',
      volume: volume / 100,
      getOAuthToken: async (cb: (token: string) => void) => {
        const res = await fetch('/api/admin/spotify/token', { cache: 'no-store' });
        const body = await res.json().catch(() => null);
        if (body?.accessToken) cb(body.accessToken);
        else fail('Could not get a Spotify token. Try Reconnect above.');
      },
    });

    player.addListener('ready', ({ device_id }: { device_id: string }) => {
      deviceIdRef.current = device_id;
      setStatus('ready');
    });
    player.addListener('not_ready', () => {
      deviceIdRef.current = null;
      setStatus('starting');
    });
    player.addListener('player_state_changed', (state: SdkState | null) => {
      setSdkState(state);
      setStateAt(Date.now());
    });
    player.addListener('initialization_error', () =>
      fail('This browser cannot play Spotify. Use Chrome, Edge or Firefox on a computer.'),
    );
    player.addListener('authentication_error', () =>
      fail('The player needs new Spotify permissions. Click Reconnect above, then Start player.'),
    );
    player.addListener('account_error', () => fail('The player needs a Spotify Premium account.'));
    player.addListener('playback_error', () => setError('Spotify could not play that song.'));

    playerRef.current = player;
    // Browsers block audio until a click; this must run inside the click handler.
    player.activateElement?.().catch(() => {});
    const connected = await player.connect();
    if (!connected) fail('The player could not connect to Spotify. Try again.');
  };

  const pause = () => {
    userPaused.current = true;
    playerRef.current?.pause().catch(() => {});
  };

  const play = () => {
    userPaused.current = false;
    if (sdkState?.paused && sdkState.position > 0) playerRef.current?.resume().catch(() => {});
    else evaluate();
  };

  const changeVolume = (value: number) => {
    setVolume(value);
    playerRef.current?.setVolume(value / 100).catch(() => {});
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading queue" />
      </div>
    );
  }

  const current = data?.current ?? null;
  const queue = data?.queue ?? [];
  const track = sdkState?.track_window.current_track ?? null;
  const showingRequest = Boolean(current && (!track || matches(track, current.trackUri)));

  const title = track?.name ?? current?.name ?? null;
  const artists = track ? track.artists.map((a) => a.name).join(', ') : current?.artists ?? '';
  const art = track?.album.images.at(-1)?.url ?? track?.album.images[0]?.url ?? current?.albumArt ?? null;
  const duration = sdkState?.duration || current?.durationMs || 0;
  const position = sdkState ? Math.min(duration, sdkState.position + (playing ? Date.now() - stateAt : 0)) : 0;
  const progress = duration ? Math.min(100, (position / duration) * 100) : 0;
  const ready = status === 'ready';

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Admin player" className="flex flex-col gap-3 rounded-md border border-border/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">Player (plays from this tab)</p>
          {ready ? (
            <Badge variant="secondary" className="gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              Player on
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              Player off
            </Badge>
          )}
        </div>

        {!ready && (
          <div className="flex flex-col gap-2">
            <Button size="sm" onClick={startPlayer} disabled={status === 'loading' || status === 'starting'}>
              {status === 'loading' || status === 'starting' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Power className="h-4 w-4" />
              )}
              Start player
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Click this each time you open the admin page. Requests only play while this tab is open, and the sound comes out of
              this browser, not your Spotify app.
            </p>
          </div>
        )}

        {playerError && (
          <p role="alert" className="rounded-md border border-destructive/50 px-3 py-2 text-xs text-destructive">
            {playerError}
          </p>
        )}

        {ready && (
          <>
            {title ? (
              <div className="flex items-center gap-3">
                <Cover src={art} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {artists}
                    {showingRequest && current ? ` · @${current.kickUsername}` : ''}
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                    <span>{formatTime(position)}</span>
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
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Waiting for requests. The first !song will start playing here.</p>
            )}

            <div className="flex gap-2">
              {playing ? (
                <Button size="sm" variant="secondary" onClick={pause} className="flex-1">
                  <Pause className="h-4 w-4" />
                  Pause
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={play}
                  disabled={busy !== null || (!current && queue.length === 0)}
                  className="flex-1"
                >
                  <Play className="h-4 w-4" />
                  Play
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => advance('skip')}
                disabled={busy !== null || (!current && queue.length === 0)}
                className="flex-1"
              >
                {busy === 'skip' ? <Loader2 className="h-4 w-4 animate-spin" /> : <SkipForward className="h-4 w-4" />}
                Skip
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => changeVolume(Number(e.target.value))}
                aria-label="Player volume"
                className="h-1 flex-1 cursor-pointer accent-primary"
              />
              <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{volume}</span>
            </div>
          </>
        )}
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
            {queue.map((item, index) => {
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
                  <div className="flex shrink-0 items-center">
                    {rowBusy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => post('top', item.id)}
                      disabled={busy !== null || index === 0}
                      aria-label={`Play ${item.name} next`}
                    >
                      <ChevronsUp className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => post('up', item.id)}
                      disabled={busy !== null || index === 0}
                      aria-label={`Move ${item.name} up`}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => post('down', item.id)}
                      disabled={busy !== null || index === queue.length - 1}
                      aria-label={`Move ${item.name} down`}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => post('remove', item.id)}
                      disabled={busy !== null}
                      aria-label={`Remove ${item.name}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
