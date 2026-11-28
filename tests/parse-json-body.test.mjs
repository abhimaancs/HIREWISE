import assert from 'node:assert/strict'
import test from 'node:test'
import { parseJsonBody } from '../lib/parse-json-body.mjs'

const request = (body, headers = {}) => new Request('https://hirewise.test/api', {
  method: 'POST',
  headers,
  body,
})

test('parses valid JSON within the byte limit', async () => {
  const body = '{"ok":true}'
  const result = await parseJsonBody(request(body), Buffer.byteLength(body))

  assert.deepEqual(result, { data: { ok: true }, error: null })
})

test('rejects a missing body', async () => {
  const result = await parseJsonBody(new Request('https://hirewise.test/api', { method: 'POST' }))

  assert.deepEqual(result, { data: null, error: 'Request body is required', status: 400 })
})

test('rejects malformed JSON', async () => {
  const result = await parseJsonBody(request('{invalid'))

  assert.deepEqual(result, { data: null, error: 'Invalid JSON body', status: 400 })
})

test('rejects requests whose declared length exceeds the limit', async () => {
  const result = await parseJsonBody(request('{"ok":true}', { 'content-length': '99' }), 10)

  assert.deepEqual(result, { data: null, error: 'Request is too large', status: 413 })
})

test('rejects chunked requests that exceed the limit and cancels the stream', async () => {
  let cancelled = false
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"value":"too large"}'))
    },
    cancel() {
      cancelled = true
    },
  })
  const req = new Request('https://hirewise.test/api', { method: 'POST', body: stream, duplex: 'half' })

  const result = await parseJsonBody(req, 5)

  assert.deepEqual(result, { data: null, error: 'Request is too large', status: 413 })
  assert.equal(cancelled, true)
})

