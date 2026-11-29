import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import test from 'node:test'

const projectUrl = process.env.HIREWISE_RLS_TEST_SUPABASE_URL
const publishableKey = process.env.HIREWISE_RLS_TEST_PUBLISHABLE_KEY
const secretKey = process.env.HIREWISE_RLS_TEST_SECRET_KEY
const missingSettings = [
  ['HIREWISE_RLS_TEST_SUPABASE_URL', projectUrl],
  ['HIREWISE_RLS_TEST_PUBLISHABLE_KEY', publishableKey],
  ['HIREWISE_RLS_TEST_SECRET_KEY', secretKey],
].filter(([, value]) => !value).map(([name]) => name)

const isolatedProjectHost = 'qxjzsusdlbppyluranvu.supabase.co'

function makeClient(url, key) {
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  })
}

async function requireNoError(label, error) {
  if (error) throw new Error(`${label}: ${error.message}`)
}

test('RLS restricts app data and resume files to authorized users', {
  skip: missingSettings.length
    ? `Set test-project secrets to run: ${missingSettings.join(', ')}`
    : false,
  timeout: 90_000,
}, async (t) => {
  const configuredUrl = new URL(projectUrl)
  assert.equal(
    configuredUrl.hostname,
    isolatedProjectHost,
    'RLS integration tests are restricted to the isolated Hirewise test project',
  )
  assert.notEqual(secretKey, publishableKey, 'Use a separate secret key for test setup')

  const admin = makeClient(projectUrl, secretKey)
  const runId = randomUUID()
  const password = `${randomBytes(32).toString('base64url')}aA1!`
  const createdUserIds = []
  const uploadedObjects = []
  const testUsers = {}
  let jobId
  let inactiveJobId
  let applicationId
  let conversationId
  const createdJobIds = []
  let testFailure
  const cleanupFailures = []

  async function cleanupStep(label, operation) {
    try {
      const { error } = await operation()
      if (error) throw error
    } catch (error) {
      cleanupFailures.push(`${label}: ${error?.message ?? String(error)}`)
    }
  }

  async function createTestUser(role) {
    const email = `${role}-${runId}@hirewise-e2e.invalid`
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (data.user?.id) createdUserIds.push(data.user.id)
    await requireNoError(`Create ${role} test account`, error)
    assert.ok(data.user?.id, `Supabase did not return the ${role} test account`)

    const client = makeClient(projectUrl, publishableKey)
    const { data: session, error: signInError } = await client.auth.signInWithPassword({ email, password })
    await requireNoError(`Sign in ${role} test account`, signInError)
    assert.ok(session.user?.id, `Supabase did not sign in the ${role} test account`)

    return { id: data.user.id, email, client }
  }

  async function seedRow(table, row, label) {
    const { error } = await admin.from(table).insert(row)
    await requireNoError(label, error)
  }

  async function signInAndRead(client, table, id, expected, label) {
    const { data, error } = await client.from(table).select('id').eq('id', id)
    await requireNoError(label, error)
    assert.equal(data.length === 1, expected, label)
  }

  async function uploadResume(user, label) {
    const path = `${user.id}/resume-${runId}.pdf`
    const file = new Blob(['%PDF-1.4\nHirewise RLS test fixture\n%%EOF'], { type: 'application/pdf' })
    const { error } = await user.client.storage.from('resumes').upload(path, file, {
      contentType: 'application/pdf',
      upsert: false,
    })
    await requireNoError(label, error)
    uploadedObjects.push(path)
    return path
  }

  async function assertDownload(client, path, allowed, label) {
    const { data, error } = await client.storage.from('resumes').download(path)
    if (allowed) {
      await requireNoError(label, error)
      assert.ok(data, label)
      assert.ok(data.size > 0, `${label}: expected a non-empty test PDF`)
      return
    }

    assert.ok(error, `${label}: an unauthorized user downloaded a resume`)
    assert.equal(data, null, `${label}: unauthorized download returned file data`)
  }

  try {
    testUsers.candidate = await createTestUser('candidate')
    testUsers.company = await createTestUser('company')
    testUsers.stranger = await createTestUser('stranger')
    testUsers.otherCompany = await createTestUser('other-company')
    testUsers.anonymous = { client: makeClient(projectUrl, publishableKey) }

    for (const [role, user] of Object.entries(testUsers)) {
      const isCompany = role === 'company' || role === 'otherCompany'
      if (!user.id) continue
      await seedRow('profiles', {
        id: user.id,
        role: isCompany ? 'company' : 'candidate',
        name: `Synthetic ${role}`,
        email: user.email,
      }, `Create ${role} profile`)
    }

    await seedRow('candidate_profiles', { id: testUsers.candidate.id, bio: 'Synthetic RLS test profile' }, 'Create candidate profile')
    await seedRow('candidate_profiles', { id: testUsers.stranger.id, bio: 'Synthetic RLS test profile' }, 'Create stranger profile')
    await seedRow('company_profiles', { id: testUsers.company.id, company_name: 'Synthetic RLS test company' }, 'Create company profile')
    await seedRow('company_profiles', { id: testUsers.otherCompany.id, company_name: 'Synthetic unrelated company' }, 'Create unrelated company profile')

    const { data: job, error: jobError } = await admin.from('jobs').insert({
      company_id: testUsers.company.id,
      title: 'Synthetic RLS test job',
      description: 'Temporary job used only by the isolated integration test.',
      location: 'Remote',
      is_active: true,
    }).select('id').single()
    await requireNoError('Create test job', jobError)
    jobId = job.id
    createdJobIds.push(jobId)

    const { data: inactiveJob, error: inactiveJobError } = await admin.from('jobs').insert({
      company_id: testUsers.company.id,
      title: 'Synthetic inactive RLS test job',
      description: 'Temporary inactive job used only by the isolated integration test.',
      location: 'Remote',
      is_active: false,
    }).select('id').single()
    await requireNoError('Create inactive test job', inactiveJobError)
    inactiveJobId = inactiveJob.id
    createdJobIds.push(inactiveJobId)

    const { data: application, error: applicationError } = await admin.from('applications').insert({
      candidate_id: testUsers.candidate.id,
      job_id: jobId,
      status: 'applied',
    }).select('id').single()
    await requireNoError('Create candidate application', applicationError)
    applicationId = application.id

    await t.test('candidate and company profile reads follow application ownership', async () => {
      await signInAndRead(testUsers.candidate.client, 'candidate_profiles', testUsers.candidate.id, true, 'Candidate can read own profile')
      await signInAndRead(testUsers.candidate.client, 'candidate_profiles', testUsers.stranger.id, false, 'Candidate cannot read another profile')
      await signInAndRead(testUsers.company.client, 'candidate_profiles', testUsers.candidate.id, true, 'Company can read an applicant profile')
      await signInAndRead(testUsers.company.client, 'candidate_profiles', testUsers.stranger.id, false, 'Company cannot read a non-applicant profile')
      await signInAndRead(testUsers.stranger.client, 'candidate_profiles', testUsers.candidate.id, false, 'Unrelated candidate cannot read the applicant profile')
    })

    await t.test('profiles, company details, jobs, and applications respect their access rules', async () => {
      await signInAndRead(testUsers.candidate.client, 'profiles', testUsers.candidate.id, true, 'Candidate can read own identity profile')
      await signInAndRead(testUsers.candidate.client, 'profiles', testUsers.company.id, true, 'Candidate can read the hiring company profile')
      await signInAndRead(testUsers.company.client, 'profiles', testUsers.candidate.id, true, 'Hiring company can read its applicant profile')
      await signInAndRead(testUsers.company.client, 'profiles', testUsers.stranger.id, false, 'Hiring company cannot read an unrelated candidate profile')
      await signInAndRead(testUsers.otherCompany.client, 'profiles', testUsers.candidate.id, false, 'Unrelated company cannot read the applicant profile')
      await signInAndRead(testUsers.stranger.client, 'profiles', testUsers.candidate.id, false, 'Unrelated candidate cannot read another candidate profile')

      await signInAndRead(testUsers.company.client, 'company_profiles', testUsers.company.id, true, 'Company can read own company details')
      await signInAndRead(testUsers.candidate.client, 'company_profiles', testUsers.company.id, true, 'Candidate can read details for a company with an active job')
      await signInAndRead(testUsers.otherCompany.client, 'company_profiles', testUsers.company.id, false, 'Unrelated company cannot read private company profile details')
      await signInAndRead(testUsers.anonymous.client, 'company_profiles', testUsers.company.id, false, 'Anonymous visitor cannot read private company profile details')

      await signInAndRead(testUsers.anonymous.client, 'jobs', jobId, true, 'Anonymous visitor can read an active job')
      await signInAndRead(testUsers.anonymous.client, 'jobs', inactiveJobId, false, 'Anonymous visitor cannot read an inactive job')
      await signInAndRead(testUsers.candidate.client, 'jobs', jobId, true, 'Candidate can read an active job')
      await signInAndRead(testUsers.company.client, 'jobs', inactiveJobId, true, 'Company can read its own inactive job')
      await signInAndRead(testUsers.stranger.client, 'jobs', inactiveJobId, false, 'Unrelated candidate cannot read an inactive job')
      await signInAndRead(testUsers.otherCompany.client, 'jobs', inactiveJobId, false, 'Unrelated company cannot read another company inactive job')

      await signInAndRead(testUsers.candidate.client, 'applications', applicationId, true, 'Candidate can read own application')
      await signInAndRead(testUsers.company.client, 'applications', applicationId, true, 'Hiring company can read application for its job')
      await signInAndRead(testUsers.otherCompany.client, 'applications', applicationId, false, 'Unrelated company cannot read the application')
      await signInAndRead(testUsers.stranger.client, 'applications', applicationId, false, 'Unrelated candidate cannot read the application')
      await signInAndRead(testUsers.anonymous.client, 'applications', applicationId, false, 'Anonymous visitor cannot read applications')
    })

    await t.test('conversations and messages are limited to participants', async () => {
      const { data: conversation, error: conversationError } = await testUsers.candidate.client
        .from('conversations')
        .insert({
          candidate_id: testUsers.candidate.id,
          company_id: testUsers.company.id,
          job_id: jobId,
        })
        .select('id')
        .single()
      await requireNoError('Applicant starts conversation with hiring company', conversationError)
      assert.ok(conversation?.id, 'Supabase did not return the test conversation')
      conversationId = conversation.id

      await signInAndRead(testUsers.candidate.client, 'conversations', conversationId, true, 'Candidate can read own conversation')
      await signInAndRead(testUsers.company.client, 'conversations', conversationId, true, 'Hiring company can read its conversation')
      await signInAndRead(testUsers.stranger.client, 'conversations', conversationId, false, 'Unrelated candidate cannot read the conversation')

      const { error: unauthorizedConversationError } = await testUsers.stranger.client
        .from('conversations')
        .insert({ candidate_id: testUsers.stranger.id, company_id: testUsers.company.id, job_id: jobId })
      assert.ok(unauthorizedConversationError, 'Candidate without an application started a conversation')

      async function sendMessage(user, content, label) {
        const { data, error } = await user.client.from('messages').insert({
          conversation_id: conversationId,
          sender_id: user.id,
          content,
        }).select('id').single()
        await requireNoError(label, error)
        assert.ok(data?.id, `${label}: Supabase did not return the new message`)
        return data.id
      }

      const candidateMessageId = await sendMessage(testUsers.candidate, 'Synthetic candidate message', 'Candidate sends message')
      const companyMessageId = await sendMessage(testUsers.company, 'Synthetic company reply', 'Company sends message')

      await signInAndRead(testUsers.candidate.client, 'messages', companyMessageId, true, 'Candidate can read conversation messages')
      await signInAndRead(testUsers.company.client, 'messages', candidateMessageId, true, 'Company can read conversation messages')
      await signInAndRead(testUsers.stranger.client, 'messages', candidateMessageId, false, 'Unrelated candidate cannot read conversation messages')

      const { error: unauthorizedMessageError } = await testUsers.stranger.client.from('messages').insert({
        conversation_id: conversationId,
        sender_id: testUsers.stranger.id,
        content: 'This message must be rejected by RLS.',
      })
      assert.ok(unauthorizedMessageError, 'Unrelated candidate sent a conversation message')
    })

    const candidateResume = await uploadResume(testUsers.candidate, 'Candidate can upload own resume')
    const strangerResume = await uploadResume(testUsers.stranger, 'Stranger can upload own resume')

    await t.test('resume downloads are limited to the owner and the hiring company', async () => {
      await assertDownload(testUsers.candidate.client, candidateResume, true, 'Candidate can download own resume')
      await assertDownload(testUsers.company.client, candidateResume, true, 'Hiring company can download applicant resume')
      await assertDownload(testUsers.otherCompany.client, candidateResume, false, 'Unrelated company cannot download applicant resume')
      await assertDownload(testUsers.stranger.client, candidateResume, false, 'Unrelated candidate cannot download applicant resume')
      await assertDownload(testUsers.company.client, strangerResume, false, 'Hiring company cannot download a non-applicant resume')
    })
  } catch (error) {
    testFailure = error
  } finally {
    if (uploadedObjects.length) {
      await cleanupStep('Remove test resumes through Storage API', () => admin.storage.from('resumes').remove(uploadedObjects))
    }

    if (conversationId) {
      await cleanupStep('Remove test messages', () => admin.from('messages').delete().eq('conversation_id', conversationId))
      await cleanupStep('Remove test conversation', () => admin.from('conversations').delete().eq('id', conversationId))
    }

    if (createdJobIds.length) {
      await cleanupStep('Remove test applications', () => admin.from('applications').delete().in('job_id', createdJobIds))
      await cleanupStep('Remove test jobs', () => admin.from('jobs').delete().in('id', createdJobIds))
    }

    if (createdUserIds.length) {
      await cleanupStep('Remove test candidate profiles', () => admin.from('candidate_profiles').delete().in('id', createdUserIds))
      await cleanupStep('Remove test company profiles', () => admin.from('company_profiles').delete().in('id', createdUserIds))
      await cleanupStep('Remove test identity profiles', () => admin.from('profiles').delete().in('id', createdUserIds))
      for (const userId of createdUserIds) {
        await cleanupStep('Delete test auth account', () => admin.auth.admin.deleteUser(userId))
      }
    }
  }

  if (testFailure && cleanupFailures.length) {
    throw new AggregateError([testFailure, ...cleanupFailures.map(message => new Error(message))], 'RLS test failed and cleanup was incomplete')
  }
  if (testFailure) throw testFailure
  if (cleanupFailures.length) throw new AggregateError(cleanupFailures.map(message => new Error(message)), 'RLS test cleanup failed')
})
