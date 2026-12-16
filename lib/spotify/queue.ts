import 'server-only'
import { addToQueue, getNowPlaying, getSupabaseAdmin, playerControl } from './client'

// Spotify's own queue cannot be edited by apps, so the site keeps the request queue and
// hands Spotify one song shortly before the current track ends.
const PUSH_LEAD_MS = 25_000
const PUSH_LOCK_MS = 20_000
const SENT_STALE_MS = 15 * 60_000

export const MAX_PENDING = 30
export const COUNTED_STATUSES = ['queued', 'pending', 'sent', 'playing', 'played']

export interface QueueItem {
  id: string
  kickUsername: string
  trackUri: string
  name: string
  artists: string
  albumArt: string | null
  durationMs: number | null
  status: 'pending' | 'sent'
}

export type NowPlaying = Awaited<ReturnType<typeof getNowPlaying>>

export async function getQueue(): Promise<QueueItem[]> {
  const { data } = await getSupabaseAdmin()
    .from('song_requests')
    .select('id, kick_username, track_uri, track_name, artists, album_art, duration_ms, status, position, created_at')
    .in('status', ['pending', 'sent'])
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })

  return (data ?? [])
    .sort((a, b) => (a.status === 'sent' ? 0 : 1) - (b.status === 'sent' ? 0 : 1))
    .map((r) => ({
      id: r.id,
      kickUsername: r.kick_username,
      trackUri: r.track_uri,
      name: r.track_name,
      artists: r.artists,
      albumArt: r.album_art,
      durationMs: r.duration_ms,
      status: r.status,
    }))
}

/** Sends the next pending request to Spotify. Returns false if nothing was sent. */
export async function pushNext(lockMs = PUSH_LOCK_MS): Promise<boolean> {
  const supabase = getSupabaseAdmin()
  const now = new Date()
  const cutoff = new Date(now.getTime() - lockMs).toISOString()

  const { data: lock } = await supabase
    .from('spotify_auth')
    .update({ last_push_at: now.toISOString() })
    .eq('id', 1)
    .or(`last_push_at.is.null,last_push_at.lt.${cutoff}`)
    .select('id')
  if (!lock?.length) return false

  const { data: next } = await supabase
    .from('song_requests')
    .select('id, track_uri')
    .eq('status', 'pending')
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (!next?.track_uri) return false

  const { data: claimed } = await supabase
    .from('song_requests')
    .update({ status: 'sent', sent_at: now.toISOString() })
    .eq('id', next.id)
    .eq('status', 'pending')
    .select('id')
  if (!claimed?.length) return false

  try {
    await addToQueue(next.track_uri)
  } catch (error) {
    await supabase.from('song_requests').update({ status: 'pending', sent_at: null }).eq('id', next.id)
    throw error
  }
  return true
}

/** Tracks which request is playing and feeds Spotify the next one near the end of a song. */
export async function syncQueue(): Promise<NowPlaying> {
  const nowPlaying = await getNowPlaying()
  if (!nowPlaying) return null

  const supabase = getSupabaseAdmin()
  const { data } = await supabase.from('song_requests').select('id, track_uri, status, sent_at').in('status', ['sent', 'playing'])
  const rows = data ?? []

  const current = rows.find((r) => r.track_uri === nowPlaying.uri)
  const staleBefore = Date.now() - SENT_STALE_MS
  const finished = rows.filter(
    (r) =>
      r.id !== current?.id &&
      (r.status === 'playing' || (r.status === 'sent' && r.sent_at && new Date(r.sent_at).getTime() < staleBefore)),
  )

  if (finished.length) {
    await supabase.from('song_requests').update({ status: 'played' }).in('id', finished.map((r) => r.id))
  }
  if (current?.status === 'sent') {
    await supabase.from('song_requests').update({ status: 'playing' }).eq('id', current.id)
  }

  const waitingInSpotify = rows.some((r) => r.status === 'sent' && r.id !== current?.id && !finished.includes(r))
  const remainingMs = nowPlaying.durationMs - nowPlaying.progressMs
  if (!waitingInSpotify && nowPlaying.isPlaying && remainingMs <= PUSH_LEAD_MS) {
    await pushNext().catch(() => false)
  }
  return nowPlaying
}

/** Skips the current song, making sure the next request is what plays after it. */
export async function skipCurrent() {
  const supabase = getSupabaseAdmin()
  const { data: sent } = await supabase.from('song_requests').select('id').eq('status', 'sent').limit(1)
  if (!sent?.length) await pushNext(0)
  await playerControl('next')
  await supabase.from('song_requests').update({ status: 'skipped' }).eq('status', 'playing')
}

export async function reorderPending(id: string, move: 'up' | 'down' | 'top') {
  const supabase = getSupabaseAdmin()
  const { data } = await supabase
    .from('song_requests')
    .select('id')
    .eq('status', 'pending')
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
  const ids = (data ?? []).map((r) => r.id as string)
  const from = ids.indexOf(id)
  if (from === -1) return false

  const to = move === 'top' ? 0 : move === 'up' ? Math.max(0, from - 1) : Math.min(ids.length - 1, from + 1)
  if (to === from) return true
  ids.splice(to, 0, ids.splice(from, 1)[0])

  await Promise.all(ids.map((rowId, index) => supabase.from('song_requests').update({ position: index }).eq('id', rowId)))
  return true
}

export async function removePending(id: string) {
  const { data } = await getSupabaseAdmin()
    .from('song_requests')
    .update({ status: 'removed' })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id')
  return Boolean(data?.length)
}
