import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const CATEGORIES = [
  'wager_milestone',
  'lossback',
  'tournament',
  'deposit_bonus',
  'giveaway',
  'raffle',
  'leaderboard',
  'referral',
  'welcome_bonus',
] as const

const PLATFORMS = ['roobet', 'luxdrop'] as const
const MAX_AMOUNT = 10_000

function getSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// Called by the Discord bot when a user runs /claim. Claims always land as
// `pending` so staff approve them manually in the admin Rewards tab.
export async function POST(req: Request) {
  const secret = process.env.BOT_SECRET
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ success: false, message: 'Invalid JSON body.' }, { status: 400 })
  }

  const providedSecret = req.headers.get('x-bot-secret') ?? body.botSecret
  if (!secret || providedSecret !== secret) {
    return NextResponse.json({ success: false, message: 'Unauthorized.' }, { status: 401 })
  }

  const username = typeof body.username === 'string' ? body.username.trim() : ''
  const platform = typeof body.platform === 'string' ? body.platform.toLowerCase() : 'roobet'
  const category = typeof body.category === 'string' ? body.category : ''
  const amount = Number(body.amount)
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null
  const periodLabel = typeof body.periodLabel === 'string' ? body.periodLabel.trim() || null : null
  const discordUser = typeof body.discordUser === 'string' ? body.discordUser.trim() : ''
  const claimId = typeof body.claimId === 'string' ? body.claimId.trim().replace(/[^A-Za-z0-9-]/g, '').slice(0, 64) : ''

  if (!username || username.length > 64) {
    return NextResponse.json({ success: false, message: 'username is required.' }, { status: 400 })
  }
  if (!(PLATFORMS as readonly string[]).includes(platform)) {
    return NextResponse.json({ success: false, message: `platform must be one of ${PLATFORMS.join(', ')}.` }, { status: 400 })
  }
  if (!(CATEGORIES as readonly string[]).includes(category)) {
    return NextResponse.json({ success: false, message: `category must be one of ${CATEGORIES.join(', ')}.` }, { status: 400 })
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    return NextResponse.json({ success: false, message: `amount must be between 0 and ${MAX_AMOUNT}.` }, { status: 400 })
  }

  const supabase = getSupabase()
  const sourceTag = claimId ? `discord:${claimId}` : null

  if (sourceTag) {
    const { data: existing } = await supabase
      .from('reward_claims')
      .select('id, status')
      .ilike('notes', `%${sourceTag}%`)
      .limit(1)
      .maybeSingle()
    if (existing) {
      return NextResponse.json({ success: true, duplicate: true, claim: existing })
    }
  }

  const notes = ['Submitted via Discord /claim', discordUser && `Discord: ${discordUser}`, sourceTag]
    .filter(Boolean)
    .join(' | ')

  const { data, error } = await supabase
    .from('reward_claims')
    .insert({
      platform,
      username,
      category,
      title: title ?? `${category.replace(/_/g, ' ')} (Discord claim)`,
      amount: Math.round(amount * 100) / 100,
      status: 'pending',
      period_label: periodLabel,
      notes,
    })
    .select('id, status')
    .single()

  if (error) {
    console.error('[bot/reward-claim] insert failed:', error.message)
    return NextResponse.json({ success: false, message: 'Could not save claim.' }, { status: 500 })
  }

  return NextResponse.json({ success: true, claim: data }, { status: 201 })
}
