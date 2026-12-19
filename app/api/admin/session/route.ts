import { NextRequest, NextResponse } from 'next/server'
import { createHash, timingSafeEqual } from 'crypto'
import { createClient } from '@supabase/supabase-js'
import { ADMIN_SESSION_COOKIE, createSessionToken, getAdminSession, verifyPassword } from '@/lib/staff-auth'

function passwordsMatch(input: string, expected: string) {
  const a = createHash('sha256').update(input).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

function getSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// The admin panel is served inside a cross-site iframe in the v0 preview, so the
// session cookie must be SameSite=None + Secure (like Supabase's own auth cookies)
// or the browser silently drops it on the very next request — which looks like an
// instant login -> logout loop.
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'none' as const,
  secure: true,
  path: '/',
  maxAge: 60 * 60 * 12,
}

// GET — restore an existing session (so a page refresh doesn't force a re-login)
export async function GET(request: NextRequest) {
  const session = getAdminSession(request)
  if (!session) return NextResponse.json({ session: null }, { status: 401 })
  return NextResponse.json({ session: { role: session.role, username: session.username } })
}

// POST — log in as owner (shared password) or staff (username + password)
export async function POST(request: NextRequest) {
  const body = await request.json()

  if (body.type === 'staff') {
    const username = String(body.username ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required.' }, { status: 400 })
    }

    const supabase = getSupabase()
    const { data: staff, error } = await supabase
      .from('staff_accounts')
      .select('id, username, password_hash, password_salt, is_active')
      .eq('username', username)
      .maybeSingle()

    if (error || !staff || !staff.is_active || !verifyPassword(password, staff.password_hash, staff.password_salt)) {
      return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 })
    }

    await supabase.from('staff_accounts').update({ last_login_at: new Date().toISOString() }).eq('id', staff.id)

    const token = createSessionToken({ role: 'staff', username: staff.username, staffId: staff.id })
    const res = NextResponse.json({ session: { role: 'staff', username: staff.username } })
    res.cookies.set(ADMIN_SESSION_COOKIE, token, COOKIE_OPTIONS)
    return res
  }

  // Owner login — the single shared admin password
  const password = String(body.password ?? '')
  const adminPassword = process.env.ADMIN_PASSWORD
  if (!adminPassword) {
    return NextResponse.json({ error: 'Admin login is not configured.' }, { status: 503 })
  }
  if (!passwordsMatch(password, adminPassword)) {
    return NextResponse.json({ error: 'Incorrect password' }, { status: 401 })
  }

  const token = createSessionToken({ role: 'owner', username: 'owner' })
  const res = NextResponse.json({ session: { role: 'owner', username: 'owner' } })
  res.cookies.set(ADMIN_SESSION_COOKIE, token, COOKIE_OPTIONS)
  return res
}

// DELETE — log out
export async function DELETE() {
  const res = NextResponse.json({ success: true })
  res.cookies.set(ADMIN_SESSION_COOKIE, '', { ...COOKIE_OPTIONS, maxAge: 0 })
  return res
}
