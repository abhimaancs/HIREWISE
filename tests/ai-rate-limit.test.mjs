import assert from 'node:assert/strict'
import test from 'node:test'
import { checkAiRateLimit } from '../lib/ai-rate-limit.mjs'

test('allows a request when the database grants quota', async () => {
  const calls = []
  const client = { async rpc(name, args) { calls.push([name, args]); return { data: true, error: null } } }

  assert.deepEqual(await checkAiRateLimit(client, 'match-jobs'), { allowed: true })
  assert.deepEqual(calls, [['consume_ai_rate_limit', { p_endpoint: 'match-jobs' }]])
})

test('reports a consumed limit when the database denies quota', async () => {
  const client = { async rpc() { return { data: false, error: null } } }

  assert.deepEqual(await checkAiRateLimit(client, 'cover-letter'), { allowed: false, reason: 'limited' })
})

test('fails closed when the database returns an error or unexpected data', async () => {
  const failingClient = { async rpc() { return { data: null, error: new Error('database unavailable') } } }
  const malformedClient = { async rpc() { return { data: 'true', error: null } } }

  assert.deepEqual(await checkAiRateLimit(failingClient, 'parse-resume'), { allowed: false, reason: 'unavailable' })
  assert.deepEqual(await checkAiRateLimit(malformedClient, 'parse-resume'), { allowed: false, reason: 'unavailable' })
})

test('fails closed when the database client throws', async () => {
  const client = { async rpc() { throw new Error('network unavailable') } }

  assert.deepEqual(await checkAiRateLimit(client, 'match-candidates'), { allowed: false, reason: 'unavailable' })
})

