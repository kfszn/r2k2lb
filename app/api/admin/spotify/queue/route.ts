import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/staff-auth'
import { SpotifyError } from '@/lib/spotify/client'
import { advance, getCurrent, getQueue, removePending, reorderPending } from '@/lib/spotify/queue'

export const dynamic = 'force-dynamic'

const ACTIONS = ['next', 'skip', 'up', 'down', 'top', 'remove'] as const
type Action = (typeof ACTIONS)[number]

const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/

const CONTROL_ERRORS: Record<SpotifyError['code'], string> = {
  not_connected: 'Spotify is not connected.',
  no_device: 'The admin player is not ready. Click Start player again.',
  not_premium: 'Spotify refused to play that song.',
  not_found: 'Song not found.',
  api_error: 'Spotify had an error, try again.',
}

function isOwner(request: NextRequest) {
  return getAdminSession(request)?.role === 'owner'
}

async function snapshot() {
  const [current, queue] = await Promise.all([getCurrent(), getQueue()])
  return { current, queue }
}

export async function GET(request: NextRequest) {
  if (!isOwner(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await snapshot(), { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  if (!isOwner(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { action?: unknown; id?: unknown; deviceId?: unknown } | null
  const action = body?.action as Action
  if (!ACTIONS.includes(action)) return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  const id = typeof body?.id === 'string' ? body.id : ''
  const deviceId = typeof body?.deviceId === 'string' ? body.deviceId : ''

  try {
    if (action === 'next' || action === 'skip') {
      if (!DEVICE_ID_PATTERN.test(deviceId)) return NextResponse.json({ error: CONTROL_ERRORS.no_device }, { status: 400 })
      await advance(deviceId, { skip: action === 'skip' })
    } else {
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
