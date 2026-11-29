import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { after, before, it } from 'node:test'

const projectRoot = fileURLToPath(new URL('..', import.meta.url))
const nextCli = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url))
const protectedRoutes = [
  '/api/match-jobs',
  '/api/match-candidates',
  '/api/cover-letter',
  '/api/parse-resume',
]

let server
let baseUrl
let serverOutput = ''

function appendOutput(chunk) {
  serverOutput = `${serverOutput}${chunk}`.slice(-8_000)
}

async function getAvailablePort() {
  const socket = createServer()
  await new Promise((resolve, reject) => {
    socket.once('error', reject)
    socket.listen(0, '127.0.0.1', resolve)
  })
  const address = socket.address()
  if (!address || typeof address === 'string') {
    socket.close()
    throw new Error('Could not reserve a local test port')
  }
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()))
  return address.port
}

async function waitForServer() {
  const deadline = Date.now() + 75_000
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next.js test server exited early.\n${serverOutput}`)
    }

    try {
      const response = await fetch(`${baseUrl}/login`, { signal: AbortSignal.timeout(2_000) })
      if (response.status < 500) return
    } catch {
      // The server may still be compiling the first page.
    }

    await sleep(250)
  }

  throw new Error(`Next.js test server did not become ready.\n${serverOutput}`)
}

before(async () => {
  const port = await getAvailablePort()
  baseUrl = `http://127.0.0.1:${port}`

  server = spawn(
    process.execPath,
    [nextCli, 'dev', '--hostname', '127.0.0.1', '--port', String(port)],
    {
      cwd: projectRoot,
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: '1',
        NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://hirewise-ci.supabase.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_ci_placeholder',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  )

  server.stdout.on('data', appendOutput)
  server.stderr.on('data', appendOutput)
  await waitForServer()
})

after(async () => {
  if (!server || server.exitCode !== null) return

  const exited = once(server, 'exit').catch(() => undefined)
  server.kill()
  await Promise.race([exited, sleep(5_000)])
})

it('renders the login and signup screens', async () => {
  const login = await fetch(`${baseUrl}/login`)
  assert.equal(login.status, 200)
  assert.match(await login.text(), /Welcome back/)

  const signup = await fetch(`${baseUrl}/signup`)
  assert.equal(signup.status, 200)
  assert.match(await signup.text(), /Create your account/)
})

it('renders the password recovery screens', async () => {
  const forgotPassword = await fetch(`${baseUrl}/forgot-password`)
  assert.equal(forgotPassword.status, 200)
  assert.match(await forgotPassword.text(), /Reset your password/)

  const resetPassword = await fetch(`${baseUrl}/reset-password`)
  assert.equal(resetPassword.status, 200)
  assert.match(await resetPassword.text(), /Choose a new password/)
})

for (const route of protectedRoutes) {
  it(`rejects unauthenticated requests to ${route}`, async () => {
    const response = await fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })

    assert.equal(response.status, 401)
    assert.deepEqual(await response.json(), { error: 'Unauthorized' })
  })
}
