import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export type AppRole = 'candidate' | 'company'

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
  const contentLength = Number(req.headers.get('content-length') || 0)
  if (contentLength > maxBytes) {
    return { data: null, error: NextResponse.json({ error: 'Request is too large' }, { status: 413 }) }
  }

  if (!req.body) {
    return { data: null, error: NextResponse.json({ error: 'Request body is required' }, { status: 400 }) }
  }

  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        await reader.cancel()
        return { data: null, error: NextResponse.json({ error: 'Request is too large' }, { status: 413 }) }
      }
      chunks.push(value)
    }

    const bytes = new Uint8Array(totalBytes)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }

    try {
      return { data: JSON.parse(new TextDecoder().decode(bytes)) as T, error: null }
    } catch {
      return { data: null, error: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }) }
    }
  } catch {
    return { data: null, error: NextResponse.json({ error: 'Could not read request body' }, { status: 400 }) }
  }
}
