import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/staff-auth'
import { SpotifyError, playerControl } from '@/lib/spotify/client'
import { getQueue, removePending, reorderPending, skipCurrent, syncQueue } from '@/lib/spotify/queue'

export const dynamic = 'force-dynamic'

const ACTIONS = ['pause', 'play', 'skip', 'up', 'down', 'top', 'remove'] as const
type Action = (typeof ACTIONS)[number]

const CONTROL_ERRORS: Record<SpotifyError['code'], string> = {
  not_connected: 'Spotify is not connected.',
  no_device: 'Spotify is not open on any device.',
  not_premium: 'Spotify refused that (it may already be paused or playing).',
  not_found: 'Song not found.',
  api_error: 'Spotify had an error, try again.',
}

function isOwner(request: NextRequest) {
  return getAdminSession(request)?.role === 'owner'
}

async function snapshot() {
  const nowPlaying = await syncQueue().catch(() => null)
  return { nowPlaying, queue: await getQueue() }
}

export async function GET(request: NextRequest) {
  if (!isOwner(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await snapshot())
}

export async function POST(request: NextRequest) {
  if (!isOwner(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { action?: unknown; id?: unknown } | null
  const action = body?.action as Action
  if (!ACTIONS.includes(action)) return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  const id = typeof body?.id === 'string' ? body.id : ''

  try {
    if (action === 'pause' || action === 'play') await playerControl(action)
    else if (action === 'skip') await skipCurrent()
    else {
      if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })
      const ok = action === 'remove' ? await removePending(id) : await reorderPending(id, action)
      if (!ok) return NextResponse.json({ error: 'That song already left the queue.' }, { status: 409 })
    }
  } catch (error) {
    const code = error instanceof SpotifyError ? error.code : 'api_error'
    return NextResponse.json({ error: CONTROL_ERRORS[code] }, { status: 502 })
  }

  return NextResponse.json(await snapshot())
}
