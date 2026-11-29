'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, CheckCircle2, Loader2, LockKeyhole } from 'lucide-react'
import { MIN_PASSWORD_LENGTH } from '@/lib/auth-constants'
import { createClient } from '@/lib/supabase'
import BackButton from '@/components/layout/BackButton'

type PageState = 'checking' | 'invalid' | 'ready' | 'saving' | 'complete'

export default function ResetPasswordPage() {
  const supabase = createClient()
  const [pageState, setPageState] = useState<PageState>('checking')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const hasAuthCallback = query.has('code') || (hash.has('access_token') && hash.get('type') === 'recovery')

    if (!hasAuthCallback) {
      setPageState('invalid')
      return
    }

    let active = true
    let recoveryReceived = false
    let invalidTimer: number | undefined
    const fallbackTimer = window.setTimeout(() => {
      if (active && !recoveryReceived) setPageState('invalid')
    }, 10_000)

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return

      if (event === 'PASSWORD_RECOVERY' && session) {
        recoveryReceived = true
        window.clearTimeout(fallbackTimer)
        if (invalidTimer) window.clearTimeout(invalidTimer)
        setPageState('ready')
      } else if (event === 'INITIAL_SESSION' && !session) {
        invalidTimer = window.setTimeout(() => {
          if (active && !recoveryReceived) setPageState('invalid')
        }, 1500)
      }
    })

    return () => {
      active = false
      window.clearTimeout(fallbackTimer)
      if (invalidTimer) window.clearTimeout(invalidTimer)
      subscription.unsubscribe()
    }
  }, [supabase])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    if (password !== confirmation) {
      setError('The passwords do not match.')
      return
    }

    setPageState('saving')
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError

      await supabase.auth.signOut({ scope: 'local' })
      setPassword('')
      setConfirmation('')
      setPageState('complete')
    } catch {
      setError('We could not update your password. The reset link may have expired; request a new one and try again.')
      setPageState('ready')
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 14px',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-sm)',
    background: 'var(--surface-0)',
    color: 'var(--text-primary)',
    font: 'inherit',
    fontSize: 15,
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--bg)' }}>
      <BackButton className="hw-back-button-floating" />
      <section style={{ width: '100%', maxWidth: 430, padding: 32, border: '1px solid var(--border)', borderRadius: 16, background: 'var(--surface-1, var(--bg))', boxShadow: '0 18px 60px rgba(0,0,0,0.08)' }}>
        <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, marginBottom: 30, color: 'var(--text-primary)', fontSize: 18, fontWeight: 800, textDecoration: 'none' }}>
          <Image src="/logo.png" alt="" width={30} height={30} priority style={{ width: 30, height: 30, objectFit: 'contain' }} />
          HireWise
        </Link>

        <div aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: 44, height: 44, marginBottom: 18, borderRadius: 12, background: pageState === 'complete' ? 'var(--accent-subtle)' : 'var(--surface-0)', color: 'var(--accent)' }}>
          {pageState === 'complete' ? <CheckCircle2 size={20} /> : <LockKeyhole size={20} />}
        </div>
        <h1 style={{ margin: '0 0 8px', color: 'var(--text-primary)', fontSize: 27, letterSpacing: '-0.04em' }}>
          {pageState === 'complete' ? 'Password updated' : 'Choose a new password'}
        </h1>

        {pageState === 'checking' && <p role="status" style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: 14 }}>Checking your secure reset link…</p>}

        {pageState === 'invalid' && (
          <>
            <p style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>This reset link is invalid or has expired. Request a new link to continue.</p>
            <Link href="/forgot-password" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: 13, borderRadius: 'var(--radius-sm)', background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>Request a new link</Link>
          </>
        )}

        {pageState === 'complete' && (
          <>
            <p role="status" style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>Your password has been changed. Sign in with the new password.</p>
            <Link href="/login" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: 13, borderRadius: 'var(--radius-sm)', background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>Go to sign in</Link>
          </>
        )}

        {(pageState === 'ready' || pageState === 'saving') && (
          <>
            <p style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>Use at least {MIN_PASSWORD_LENGTH} characters. You&apos;ll need this password the next time you sign in.</p>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
              <div>
                <label htmlFor="new-password" style={{ display: 'block', marginBottom: 7, color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700 }}>New password</label>
                <input id="new-password" autoComplete="new-password" type="password" required minLength={MIN_PASSWORD_LENGTH} value={password} onChange={event => setPassword(event.target.value)} style={inputStyle} />
              </div>
              <div>
                <label htmlFor="confirm-password" style={{ display: 'block', marginBottom: 7, color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700 }}>Confirm new password</label>
                <input id="confirm-password" autoComplete="new-password" type="password" required minLength={MIN_PASSWORD_LENGTH} value={confirmation} onChange={event => setConfirmation(event.target.value)} style={inputStyle} />
              </div>

              {error && <p role="alert" style={{ margin: 0, color: 'var(--danger)', fontSize: 13 }}>{error}</p>}

              <button type="submit" disabled={pageState === 'saving'} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', padding: 13, border: 0, borderRadius: 'var(--radius-sm)', background: 'var(--accent)', color: '#fff', font: 'inherit', fontSize: 14, fontWeight: 700, cursor: pageState === 'saving' ? 'wait' : 'pointer', opacity: pageState === 'saving' ? 0.75 : 1 }}>
                {pageState === 'saving' ? <Loader2 size={17} className="animate-spin" /> : <LockKeyhole size={17} />}
                {pageState === 'saving' ? 'Updating password…' : 'Update password'}
              </button>
            </form>
          </>
        )}

        {pageState !== 'complete' && pageState !== 'invalid' && (
          <Link href="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, marginTop: 22, color: 'var(--text-secondary)', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
            <ArrowLeft size={15} /> Back to sign in
          </Link>
        )}
      </section>
    </main>
  )
}
