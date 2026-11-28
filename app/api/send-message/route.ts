import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { readJsonBody } from '@/lib/api-auth'

const MAX_MESSAGE_LENGTH = 4_000
const MESSAGE_BODY_LIMIT = 20_000
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req: NextRequest) {
  try {
    const cookieStore = cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { get(name: string) { return cookieStore.get(name)?.value } } }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await readJsonBody<{ conversation_id: string; content: string }>(req, MESSAGE_BODY_LIMIT)
    if (body.error) return body.error

    const { conversation_id: conversationId, content } = body.data
    if (typeof conversationId !== 'string' || !UUID_PATTERN.test(conversationId)
      || typeof content !== 'string' || !content.trim() || content.trim().length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json({ error: 'Enter a message of 1 to 4,000 characters' }, { status: 400 })
    }

    // RLS only returns conversations in which this user participates.
    const { data: conversation, error: conversationError } = await supabase
      .from('conversations')
      .select('id, candidate_id, company_id')
      .eq('id', conversationId)
      .maybeSingle()

    if (conversationError) {
      console.error('Message conversation lookup failed:', conversationError.code)
      return NextResponse.json({ error: 'Could not send message' }, { status: 500 })
    }
    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    const isParticipant = conversation.candidate_id === user.id || conversation.company_id === user.id
    if (!isParticipant) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    const { data: message, error: messageError } = await supabase
      .from('messages')
      .insert({ conversation_id: conversationId, sender_id: user.id, content: content.trim() })
      .select()
      .single()

    if (messageError) {
      if (messageError.code === 'P0001' && messageError.details === 'HIREWISE_RATE_LIMITED') {
        return NextResponse.json(
          { error: 'You are sending messages too quickly. Try again shortly.' },
          { status: 429, headers: { 'Retry-After': '60' } }
        )
      }
      console.error('Message insert failed:', messageError.code)
      return NextResponse.json({ error: 'Could not send message' }, { status: 500 })
    }

    return NextResponse.json({ message }, { status: 201 })
  } catch {
    console.error('send-message request failed')
    return NextResponse.json({ error: 'Could not send message' }, { status: 500 })
  }
}
