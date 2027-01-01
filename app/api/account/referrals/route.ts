import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import {
  computeReferralAvailable,
  escapeLike,
  getCurrentReferralPeriod,
  REFERRAL_CAP,
  REFERRAL_RATE_PERCENT,
  type Platform,
} from '@/lib/referrals/compute'

// Never cache — referral earnings change whenever a referred player claims.
export const dynamic = 'force-dynamic'
export const revalidate = 0

const PLATFORMS: Platform[] = ['roobet', 'luxdrop']

function mask(username: string): string {
  if (username.length <= 4) return `${username[0] ?? ''}***`
  return `${username.slice(0, 3)}***${username.slice(-3)}`
}

interface ReferrerProfile {
  id: string
  roobet_username: string | null
  luxdrop_username: string | null
}

async function getReferrer(): Promise<{ admin: SupabaseClient; profile: ReferrerProfile } | { error: string; status: number }> {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cs) => cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'unauthorized', status: 401 }

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: profile, error } = await admin
    .from('profiles')
    .select('id, roobet_username, luxdrop_username')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    console.error('[referrals] profile lookup failed:', error.message)
    return { error: 'Something went wrong. Please try again.', status: 500 }
  }
  if (!profile) return { error: 'profile not found', status: 404 }
  return { admin, profile: profile as ReferrerProfile }
}

function platformUsername(profile: ReferrerProfile, platform: Platform) {
  return platform === 'roobet' ? profile.roobet_username : profile.luxdrop_username
}

async function lifetimeReferralEarned(admin: SupabaseClient, profile: ReferrerProfile): Promise<number> {
  let total = 0
  for (const platform of PLATFORMS) {
    const username = platformUsername(profile, platform)
    if (!username) continue
    const { data, error } = await admin
      .from('reward_claims')
      .select('amount')
      .eq('platform', platform)
      .eq('category', 'referral')
      .ilike('username', escapeLike(username))
      .in('status', ['pending', 'approved', 'paid'])
    if (error) throw new Error(error.message)
    total += (data ?? []).reduce((sum, c) => sum + (Number(c.amount) || 0), 0)
  }
  return total
}

const GENERIC_ERROR = 'Something went wrong. Please try again.'

function serverError(where: string, err: unknown) {
  console.error(`[referrals] ${where}:`, err instanceof Error ? err.message : err)
  return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 })
}

// GET: the logged-in player's referrals (masked), this month's earnings per
// platform, what they can claim right now, and what is still pending.
export async function GET() {
  try {
    return await handleGet()
  } catch (err) {
    return serverError('GET failed', err)
  }
}

async function handleGet() {
  const ctx = await getReferrer()
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { admin, profile } = ctx

  const { count, error: countError } = await admin
    .from('referrals')
    .select('id', { count: 'exact', head: true })
    .eq('referrer_profile_id', profile.id)

  if (countError) return serverError('referral count failed', countError.message)

  const periodLabel = getCurrentReferralPeriod().label
  const base = { periodLabel, ratePercent: REFERRAL_RATE_PERCENT, capPerReferral: REFERRAL_CAP }

  if (!count) {
    return NextResponse.json({ ...base, referredCount: 0, lifetimeEarned: 0, platforms: { roobet: null, luxdrop: null } })
  }

  const platforms: Record<Platform, unknown> = { roobet: null, luxdrop: null }

  await Promise.all(
    PLATFORMS.map(async (platform) => {
      const username = platformUsername(profile, platform)
      if (!username) return
      const result = await computeReferralAvailable(admin, username, platform)
      if (!result) return
      platforms[platform] = {
        linked: true,
        earned: result.totalPayout,
        claimed: result.alreadyPosted,
        available: Math.floor(result.available * 100) / 100,
        pending: result.breakdown.reduce((sum, r) => sum + r.pendingContribution, 0),
        breakdown: result.breakdown.map((r) => ({
          username: mask(r.referredUsername),
          rawEarnings: r.rawEarnings,
          contribution: r.cappedContribution,
          pendingContribution: r.pendingContribution,
          claimCount: r.claimCount,
        })),
      }
    })
  )

  const lifetimeEarned = await lifetimeReferralEarned(admin, profile)

  return NextResponse.json({ ...base, referredCount: count, lifetimeEarned, platforms })
}

// POST { platform }: the referrer claims everything currently available on that
// platform for this month. Creates a pending 'referral' reward claim for admin payout.
export async function POST(request: Request) {
  try {
    return await handlePost(request)
  } catch (err) {
    return serverError('POST failed', err)
  }
}

async function handlePost(request: Request) {
  const ctx = await getReferrer()
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { admin, profile } = ctx

  const body = await request.json().catch(() => null)
  const platform = body?.platform as Platform
  if (!PLATFORMS.includes(platform)) {
    return NextResponse.json({ error: 'Invalid platform.' }, { status: 400 })
  }

  const username = platformUsername(profile, platform)
  if (!username) {
    return NextResponse.json({ error: `Link your ${platform === 'roobet' ? 'Roobet' : 'LuxDrop'} account to claim.` }, { status: 400 })
  }

  const result = await computeReferralAvailable(admin, username, platform)
  if (!result) return NextResponse.json({ error: 'Profile not found.' }, { status: 404 })
  if (result.referrerProfileId !== profile.id) {
    return NextResponse.json({ error: 'That username is linked to another account.' }, { status: 403 })
  }

  const amount = Math.floor(result.available * 100) / 100
  if (amount < 0.01) {
    return NextResponse.json({ error: 'Nothing to claim yet.' }, { status: 400 })
  }

  const notes = result.breakdown
    .filter((r) => r.cappedContribution > 0)
    .map((r) => `${r.referredUsername}: $${r.rawEarnings.toFixed(2)} wager rewards -> $${r.cappedContribution.toFixed(2)}`)
    .join('\n')

  const { data: claim, error: insertError } = await admin
    .from('reward_claims')
    .insert({
      platform,
      username,
      category: 'referral',
      title: `Referral Bonus — ${result.periodLabel}`,
      amount,
      status: 'pending',
      period_label: result.periodLabel,
      notes: `Claimed by player.\n${notes}`,
    })
    .select('id')
    .single()

  if (insertError) return serverError('claim insert failed', insertError.message)

  // Two simultaneous requests can both pass the availability check. Walk this
  // month's claims in a fixed (created_at, id) order and keep only the ones that
  // fit within what was earned, so exactly the later over-limit claim is rolled
  // back and concurrent requests never cancel each other out.
  const recheck = await computeReferralAvailable(admin, username, platform)
  const { data: posted, error: postedError } = await admin
    .from('reward_claims')
    .select('id, amount')
    .eq('platform', platform)
    .eq('category', 'referral')
    .ilike('username', escapeLike(username))
    .eq('period_label', result.periodLabel)
    .in('status', ['pending', 'approved', 'paid'])
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })

  if (!recheck || postedError) {
    await admin.from('reward_claims').delete().eq('id', claim.id)
    return serverError('claim recheck failed', postedError?.message ?? 'profile missing on recheck')
  }

  let runningTotal = 0
  for (const row of posted ?? []) {
    runningTotal += Number(row.amount) || 0
    if (row.id === claim.id) break
  }
  if (runningTotal - recheck.totalPayout > 0.005) {
    await admin.from('reward_claims').delete().eq('id', claim.id)
    return NextResponse.json({ error: 'This payout was already claimed.' }, { status: 409 })
  }

  return NextResponse.json({ claimed: amount }, { status: 201 })
}
