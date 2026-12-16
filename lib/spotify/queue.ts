import 'server-only'
import { getSupabaseAdmin, playOnDevice } from './client'

// The admin page is the player (Spotify Web Playback SDK). The site keeps the queue and
// plays one request at a time on that browser device, never touching the Spotify app's queue.
const ADVANCE_LOCK_MS = 3_000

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
}

export interface CurrentItem extends QueueItem {
  startedAt: string | null
}

const COLUMNS = 'id, kick_username, track_uri, track_name, artists, album_art, duration_ms, sent_at'

function toItem(r: Record<string, any>): CurrentItem {
  return {
    id: r.id,
    kickUsername: r.kick_username,
    trackUri: r.track_uri,
    name: r.track_name,
    artists: r.artists,
    albumArt: r.album_art,
    durationMs: r.duration_ms,
    startedAt: r.sent_at ?? null,
  }
}

export async function getQueue(): Promise<QueueItem[]> {
  const { data } = await getSupabaseAdmin()
    .from('song_requests')
    .select(COLUMNS)
    .eq('status', 'pending')
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })

  return (data ?? []).map((r) => {
    const { startedAt: _startedAt, ...item } = toItem(r)
    return item
  })
}

export async function getCurrent(): Promise<CurrentItem | null> {
  const { data } = await getSupabaseAdmin()
    .from('song_requests')
    .select(COLUMNS)
    .eq('status', 'playing')
    .order('sent_at', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle()
  return data ? toItem(data) : null
}

/**
 * Finishes the current request and plays the next one on the admin player device.
 * Returns the new current request, or null when the queue is empty.
 */
export async function advance(deviceId: string, { skip = false } = {}): Promise<CurrentItem | null> {
  const supabase = getSupabaseAdmin()
  const now = new Date()
  const cutoff = new Date(now.getTime() - ADVANCE_LOCK_MS).toISOString()

  // Guards against two triggers (track end + button press) advancing twice.
  const { data: lock } = await supabase
    .from('spotify_auth')
    .update({ last_push_at: now.toISOString() })
    .eq('id', 1)
    .or(`last_push_at.is.null,last_push_at.lt.${cutoff}`)
    .select('id')
  if (!lock?.length) return getCurrent()

  await supabase
    .from('song_requests')
    .update({ status: skip ? 'skipped' : 'played' })
    .in('status', ['playing', 'sent'])

  const { data: next } = await supabase
    .from('song_requests')
    .select('id')
    .eq('status', 'pending')
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (!next) return null

  const { data: claimed } = await supabase
    .from('song_requests')
    .update({ status: 'playing', sent_at: now.toISOString() })
    .eq('id', next.id)
    .eq('status', 'pending')
    .select(COLUMNS)
  const row = claimed?.[0]
  if (!row) return null

  try {
    await playOnDevice(row.track_uri, deviceId)
  } catch (error) {
    await supabase.from('song_requests').update({ status: 'pending', sent_at: null }).eq('id', row.id)
    await supabase.from('spotify_auth').update({ last_push_at: null }).eq('id', 1)
    throw error
  }
  return toItem(row)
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
