import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkAiRateLimit } from './ai-rate-limit.mjs'
import { parseJsonBody } from './parse-json-body.mjs'

export type AppRole = 'candidate' | 'company'
export type AiEndpoint = 'match-jobs' | 'match-candidates' | 'cover-letter' | 'parse-resume'

type JsonBodyResult<T> =
  | { data: T; error: null }
  | { data: null; error: NextResponse }

export async function requireRole(role: AppRole) {
  const cookieStore = cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get(name: string) { return cookieStore.get(name)?.value } } }
  )

  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) {
    return { supabase, user: null, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profileError || profile?.role !== role) {
    return { supabase, user: null, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }

  return { supabase, user, response: null }
}

export async function readJsonBody<T>(req: Request, maxBytes = 256_000): Promise<JsonBodyResult<T>> {
  const result = await parseJsonBody<T>(req, maxBytes)
  if (result.error !== null) {
    return { data: null, error: NextResponse.json({ error: result.error }, { status: result.status }) }
  }
  return { data: result.data, error: null }
}

export async function enforceAiRateLimit(supabase: SupabaseClient, endpoint: AiEndpoint) {
  const result = await checkAiRateLimit(supabase, endpoint)
  if (result.allowed) return null

  if (result.reason === 'limited') {
    return NextResponse.json(
      { error: 'AI request limit reached. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': '60' } }
    )
  }

  return NextResponse.json({ error: 'AI service is temporarily unavailable' }, { status: 503 })
}

