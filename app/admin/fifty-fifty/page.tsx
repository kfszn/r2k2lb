"use client"

import { useState } from 'react'
import useSWR from 'swr'
import { Header } from '@/components/header'
import { GiveawayCounter } from '@/components/giveaway-counter'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FiftyFiftyManager } from '@/components/admin/fifty-fifty-manager'
import { ArrowLeft, Lock, Ticket } from 'lucide-react'
import Link from 'next/link'

type SessionResponse = { session: { role: string; username: string } | null }

const fetchSession = async (url: string): Promise<SessionResponse> => {
  const res = await fetch(url)
  if (!res.ok) return { session: null }
  return res.json()
}

export default function AdminFiftyFiftyPage() {
  const { data, isLoading, mutate } = useSWR('/api/admin/session', fetchSession, {
    revalidateOnFocus: false,
  })
  const [passwordInput, setPasswordInput] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isAuthorized = Boolean(data?.session)

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'owner', password: passwordInput }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setPasswordError(json.error || 'Incorrect password')
        setPasswordInput('')
        return
      }
      setPasswordError('')
      setPasswordInput('')
      await mutate(json as SessionResponse, { revalidate: false })
    } finally {
      setSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background">
        <GiveawayCounter />
        <Header />
      </main>
    )
  }

  if (!isAuthorized) {
    return (
      <main className="min-h-screen bg-background">
        <GiveawayCounter />
        <Header />
        <div className="flex min-h-[calc(100vh-120px)] items-center justify-center px-4">
          <Card className="w-full max-w-md">
            <CardHeader className="space-y-2 text-center">
              <div className="flex justify-center mb-2">
                <Lock className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Admin Access</CardTitle>
              <p className="text-sm text-muted-foreground">Enter the admin password to continue</p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Input
                    type="password"
                    placeholder="Enter password"
                    aria-label="Admin password"
                    value={passwordInput}
                    onChange={(e) => { setPasswordInput(e.target.value); setPasswordError('') }}
                    autoFocus
                  />
                  {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
                </div>
                <Button type="submit" className="w-full" disabled={submitting || !passwordInput}>
                  {submitting ? 'Checking...' : 'Unlock Admin Panel'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-background">
      <GiveawayCounter />
      <Header />
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center gap-4 mb-8">
          <Link href="/admin">
            <Button variant="ghost" size="sm" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold">50/50 Raffle Management</h1>
          </div>
        </div>
        <FiftyFiftyManager />
      </div>
    </main>
  )
}
