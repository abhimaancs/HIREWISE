'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Loader2, Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import BackButton from '@/components/layout/BackButton'

export default function ForgotPasswordPage() {
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSending(true)
    setError('')

    try {
      const { error: requestError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: new URL('/reset-password', window.location.origin).toString(),
      })

      if (requestError) throw requestError
      setSent(true)
    } catch {
      setError('We could not send the reset email right now. Please wait a moment and try again.')
    } finally {
      setSending(false)
    }
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    marginBottom: 7,
    color: 'var(--text-secondary)',
    fontSize: 12,
    fontWeight: 700,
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

        <div aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: 44, height: 44, marginBottom: 18, borderRadius: 12, background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
          <Mail size={20} />
        </div>
        <h1 style={{ margin: '0 0 8px', color: 'var(--text-primary)', fontSize: 27, letterSpacing: '-0.04em' }}>Reset your password</h1>
        <p style={{ margin: '0 0 24px', color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
          Enter the email address on your account and we&apos;ll send instructions to reset your password.
        </p>

        {sent ? (
          <div role="status" aria-live="polite" style={{ padding: 16, border: '1px solid var(--accent-border)', borderRadius: 10, background: 'var(--accent-subtle)', color: 'var(--text-primary)', fontSize: 14, lineHeight: 1.6 }}>
            If that address has a HireWise account, a reset link will arrive shortly. Check your inbox and spam folder.
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
            <div>
              <label htmlFor="recovery-email" style={labelStyle}>Email address</label>
              <input
                id="recovery-email"
                autoComplete="email"
                className="auth-input"
                type="email"
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="you@email.com"
                style={inputStyle}
              />
            </div>

            {error && <p role="alert" style={{ margin: 0, color: 'var(--danger)', fontSize: 13 }}>{error}</p>}

            <button type="submit" disabled={sending} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', padding: 13, border: 0, borderRadius: 'var(--radius-sm)', background: 'var(--accent)', color: '#fff', font: 'inherit', fontSize: 14, fontWeight: 700, cursor: sending ? 'wait' : 'pointer', opacity: sending ? 0.75 : 1 }}>
              {sending ? <Loader2 size={17} className="animate-spin" /> : <Mail size={17} />}
              {sending ? 'Sending link…' : 'Send reset link'}
            </button>
          </form>
        )}

        <Link href="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, marginTop: 22, color: 'var(--text-secondary)', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
          <ArrowLeft size={15} /> Back to sign in
        </Link>
      </section>
    </main>
  )
}
