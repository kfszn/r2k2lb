'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { Music, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { SongQueuePanel } from '@/components/admin/song-queue-panel';

interface SongRequestRow {
  id: string;
  kick_username: string;
  query: string;
  track_name: string | null;
  artists: string | null;
  status: 'queued' | 'failed' | 'pending' | 'sent' | 'playing' | 'played' | 'skipped' | 'removed';
  error: string | null;
  created_at: string;
}

interface SpotifyStatusData {
  configured: boolean;
  connected: boolean;
  account: string | null;
  requestsEnabled: boolean;
  recent: SongRequestRow[];
}

const ERROR_TEXT: Record<string, string> = {
  not_admin: 'Only the owner admin session can connect Spotify. Log in as owner and try again.',
  not_configured: 'SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are not set yet.',
  denied: 'Spotify access was cancelled.',
  invalid_state: 'The connection expired before it finished. Try again.',
  missing_params: 'Spotify did not return an authorization code. Try again.',
  token_exchange_failed: 'Spotify rejected the authorization. Check the redirect URI in your Spotify app settings.',
  no_refresh_token: 'Spotify did not return a refresh token. Try again.',
  db_error: 'Connected, but the tokens could not be saved. Check the server logs.',
};

const FAILURE_TEXT: Record<string, string> = {
  not_found: 'not found',
  too_long: 'too long',
  no_device: 'no active device',
  not_premium: 'rejected',
  not_connected: 'not connected',
  api_error: 'Spotify error',
};

const STATUS_TEXT: Record<string, string> = {
  queued: 'Sent',
  pending: 'Waiting',
  sent: 'In Spotify',
  playing: 'Playing',
  played: 'Played',
  skipped: 'Skipped',
  removed: 'Removed',
};

const fetcher = async (url: string): Promise<SpotifyStatusData> => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load Spotify status');
  return res.json();
};

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

export function SpotifyStatus() {
  const { data, isLoading, mutate } = useSWR('/api/admin/spotify', fetcher, { refreshInterval: 15000 });
  const [note, setNote] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get('spotify') === 'success';
    const errorCode = params.get('spotify_error');
    if (success) setNote({ tone: 'success', text: 'Spotify connected. Chat can now use !song.' });
    else if (errorCode) setNote({ tone: 'error', text: ERROR_TEXT[errorCode] ?? 'Spotify connection failed. Try again.' });
    if (success || errorCode) {
      window.history.replaceState(null, '', window.location.pathname);
      mutate();
    }
  }, [mutate]);

  const toggleRequests = async (enabled: boolean) => {
    setSaving(true);
    mutate(data ? { ...data, requestsEnabled: enabled } : data, { revalidate: false });
    const res = await fetch('/api/admin/spotify', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestsEnabled: enabled }),
    });
    if (!res.ok) setNote({ tone: 'error', text: 'Could not change song requests. Try again.' });
    setSaving(false);
    mutate();
  };

  const disconnect = async () => {
    if (!window.confirm('Disconnect Spotify? !song will stop working until you connect again.')) return;
    setSaving(true);
    await fetch('/api/admin/spotify', { method: 'DELETE' });
    setSaving(false);
    mutate();
  };

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Music className="h-6 w-6 text-primary" />
            <CardTitle className="text-base">Song Requests (Spotify)</CardTitle>
          </div>
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : data?.connected ? (
            <Badge variant="secondary" className="gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
              Connected{data.account ? ` as ${data.account}` : ''}
            </Badge>
          ) : (
            <Badge variant="destructive" className="gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              Not connected
            </Badge>
          )}
        </div>
        <CardDescription className="text-xs leading-relaxed">
          {'Chat types !song <name or Spotify link> and it joins the queue below. Spotify must be open and playing on a device. Limits: 1 song per person every 3 min, songs under 8 min, no repeats within 30 min, 30 songs waiting max.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {note && (
          <p
            role="status"
            className={`rounded-md border px-3 py-2 text-xs ${
              note.tone === 'success' ? 'border-primary/40 text-foreground' : 'border-destructive/50 text-destructive'
            }`}
          >
            {note.text}
          </p>
        )}

        {data && !data.configured && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Add <code className="font-mono">SPOTIFY_CLIENT_ID</code> and <code className="font-mono">SPOTIFY_CLIENT_SECRET</code> in
            project settings, then connect.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {data?.connected ? (
            <>
              <div className="flex items-center gap-2">
                <Switch
                  id="song-requests-enabled"
                  checked={data.requestsEnabled}
                  disabled={saving}
                  onCheckedChange={toggleRequests}
                />
                <Label htmlFor="song-requests-enabled" className="text-sm">
                  {data.requestsEnabled ? 'Requests open' : 'Requests closed'}
                </Label>
              </div>
              <Button variant="outline" size="sm" asChild>
                <a href="/api/admin/spotify/connect">Reconnect</a>
              </Button>
              <Button variant="ghost" size="sm" onClick={disconnect} disabled={saving} className="text-muted-foreground">
                Disconnect
              </Button>
            </>
          ) : (
            <Button size="sm" asChild disabled={!data?.configured}>
              <a href="/api/admin/spotify/connect" aria-disabled={!data?.configured}>
                Connect Spotify
              </a>
            </Button>
          )}
        </div>

        {data?.connected && <SongQueuePanel />}

        {data?.recent && data.recent.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Recent requests</p>
            <ul className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
              {data.recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate text-foreground">
                      {r.track_name ? `${r.track_name} - ${r.artists}` : r.query}
                    </p>
                    <p className="truncate text-muted-foreground">
                      @{r.kick_username} · {timeAgo(r.created_at)}
                    </p>
                  </div>
                  {r.status !== 'failed' ? (
                    <Badge variant="secondary" className="shrink-0">{STATUS_TEXT[r.status] ?? r.status}</Badge>
                  ) : (
                    <Badge variant="outline" className="shrink-0 text-muted-foreground">
                      {FAILURE_TEXT[r.error ?? ''] ?? 'failed'}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
