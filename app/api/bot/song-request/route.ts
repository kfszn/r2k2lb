import { NextResponse } from 'next/server'
import { SpotifyError, findTrack, getSupabaseAdmin, loadSpotifyAuth } from '@/lib/spotify/client'
import { COUNTED_STATUSES, MAX_PENDING, syncQueue } from '@/lib/spotify/queue'

export const dynamic = 'force-dynamic'

const USER_COOLDOWN_MS = 3 * 60 * 1000
const REPEAT_WINDOW_MS = 30 * 60 * 1000
const MAX_DURATION_MS = 8 * 60 * 1000
const MAX_QUERY_LENGTH = 200

const ERROR_MESSAGES: Record<SpotifyError['code'], string> = {
  not_connected: 'Song requests are not set up right now.',
  no_device: 'Spotify is not playing on any device right now, try again in a bit.',
  not_premium: 'Spotify would not accept the request right now.',
  not_found: 'No song found for that.',
  api_error: 'Spotify is having issues, try again in a bit.',
}

function reply(success: boolean, message: string, status = 200, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ success, message, ...extra }, { status })
}

// Called by the Kick chat bot for !song <name or Spotify link>. Adds to the site queue, which feeds Spotify one song at a time.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return reply(false, 'Invalid JSON body.', 400)

  const secret = process.env.BOT_SECRET
  const providedSecret = req.headers.get('x-bot-secret') ?? body.botSecret
  if (!secret || providedSecret !== secret) return reply(false, 'Unauthorized.', 401)

  const kickUsername = typeof body.kickUsername === 'string' ? body.kickUsername.trim().slice(0, 64) : ''
  const query = typeof body.query === 'string' ? body.query.trim().slice(0, MAX_QUERY_LENGTH) : ''
  if (!kickUsername) return reply(false, 'kickUsername is required.', 400)
  if (!query) return reply(false, 'Usage: !song <song name or Spotify link>', 400)

  const auth = await loadSpotifyAuth()
  if (!auth?.refresh_token) return reply(false, ERROR_MESSAGES.not_connected)
  if (!auth.requests_enabled) return reply(false, 'Song requests are closed right now.')

  const supabase = getSupabaseAdmin()

  const { data: lastOwn } = await supabase
    .from('song_requests')
    .select('created_at')
    .ilike('kick_username', kickUsername)
    .in('status', COUNTED_STATUSES)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (lastOwn) {
    const waitMs = USER_COOLDOWN_MS - (Date.now() - new Date(lastOwn.created_at).getTime())
    if (waitMs > 0) return reply(false, `You can request another song in ${Math.ceil(waitMs / 60000)} min.`)
  }

  const log = (fields: Record<string, unknown>) =>
    supabase.from('song_requests').insert({ kick_username: kickUsername, query, ...fields })

  let track
  try {
    track = await findTrack(query)
  } catch (error) {
    const code = error instanceof SpotifyError ? error.code : 'api_error'
    await log({ status: 'failed', error: code })
    return reply(false, ERROR_MESSAGES[code])
  }
  if (!track) {
    await log({ status: 'failed', error: 'not_found' })
    return reply(false, `No song found for "${query.slice(0, 60)}".`)
  }
  if (track.durationMs > MAX_DURATION_MS) {
    await log({ status: 'failed', error: 'too_long', track_uri: track.uri, track_name: track.name, artists: track.artists })
    return reply(false, `"${track.name}" is too long, songs must be under ${MAX_DURATION_MS / 60000} minutes.`)
  }

  const { data: recentSame } = await supabase
    .from('song_requests')
    .select('id')
    .eq('track_uri', track.uri)
    .in('status', COUNTED_STATUSES)
    .gte('created_at', new Date(Date.now() - REPEAT_WINDOW_MS).toISOString())
    .limit(1)
    .maybeSingle()
  if (recentSame) return reply(false, `"${track.name}" was already requested recently.`)

  const trackFields = {
    track_uri: track.uri,
    track_name: track.name,
    artists: track.artists,
    album_art: track.albumArt,
    duration_ms: track.durationMs,
  }

  const { count: waiting } = await supabase
    .from('song_requests')
    .select('id', { count: 'exact', head: true })
    .in('status', ['pending', 'sent'])
  if ((waiting ?? 0) >= MAX_PENDING) return reply(false, 'The song queue is full right now, try again later.')

  const { error: insertError } = await log({ status: 'pending', position: Date.now(), ...trackFields })
  if (insertError) return reply(false, ERROR_MESSAGES.api_error)

  await syncQueue().catch(() => null)
  return reply(true, `@${kickUsername} added ${track.name} by ${track.artists} to the queue (#${(waiting ?? 0) + 1})`, 200, {
    track,
  })
}
