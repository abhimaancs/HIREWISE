import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isValidAiCandidate,
  isValidAiJob,
  isValidResumeText,
  parseMatchScores,
  parseResumeProfile,
} from '../lib/ai-validation.mjs'

test('validates bounded candidate and job fields before prompt construction', () => {
  assert.equal(isValidAiCandidate({ skills: ['React', 'TypeScript'], experience_years: 2 }), true)
  assert.equal(isValidAiCandidate({ skills: ['React', 42] }), false)
  assert.equal(isValidAiCandidate({ skills: ['x'.repeat(81)] }), false)
  assert.equal(isValidAiCandidate({ skills: [], bio: 'x'.repeat(1_501) }), false)

  assert.equal(isValidAiJob({ id: 'job-1', title: 'Frontend intern', required_skills: ['React'] }), true)
  assert.equal(isValidAiJob({ id: 'job-1', title: ' ' }), false)
  assert.equal(isValidAiJob({ id: 'job-1', title: 'Frontend intern', description: 'x'.repeat(5_001) }), false)
  assert.equal(isValidAiJob({ title: 'Frontend intern' }, false), true)
})

test('bounds resume text before sending it to the provider', () => {
  assert.equal(isValidResumeText('Resume text'), true)
  assert.equal(isValidResumeText('   '), false)
  assert.equal(isValidResumeText('x'.repeat(50_001)), false)
})

test('parses resume profile JSON, strips unknown keys, and normalizes skills', () => {
  const profile = parseResumeProfile(`\`\`\`json
{"name":" Ada Lovelace ","skills":["TypeScript","typescript","React"],"experience_years":"3","education":"BSc","bio":"Engineer","location":"London","admin":true}
\`\`\``)

  assert.deepEqual(profile, {
    name: 'Ada Lovelace',
    skills: ['TypeScript', 'React'],
    experience_years: 3,
    education: 'BSc',
    bio: 'Engineer',
    location: 'London',
  })
})

test('rejects malformed or out-of-range resume profile data', () => {
  assert.equal(parseResumeProfile('not json'), null)
  assert.equal(parseResumeProfile('{"name":"Ada","skills":"React"}'), null)
  assert.equal(parseResumeProfile('{"skills":[42]}'), null)
  assert.equal(parseResumeProfile('{"name":"Ada","experience_years":-1}'), null)
  assert.equal(parseResumeProfile('{"name":"Ada","bio":"' + 'x'.repeat(1_001) + '"}'), null)
  assert.equal(parseResumeProfile('{"name":" ","skills":[],"experience_years":0}'), null)
})

test('accepts only unique match scores for requested IDs', () => {
  const scores = parseMatchScores(`Here are the results:
\`\`\`json
[{"job_id":"job-1","match_score":84.4,"match_reason":"Strong fit"},
 {"job_id":"job-1","match_score":99,"match_reason":"duplicate"},
 {"job_id":"job-2","match_score":101,"match_reason":"invalid"},
 {"job_id":"outside","match_score":95,"match_reason":"not requested"}]
\`\`\``, 'job_id', ['job-1', 'job-2'])

  assert.deepEqual(scores, [{ id: 'job-1', match_score: 84, match_reason: 'Strong fit' }])
})

test('returns no scores for malformed model output without throwing', () => {
  assert.deepEqual(parseMatchScores('not an array', 'candidate_id', ['candidate-1']), [])
  assert.deepEqual(parseMatchScores('[{"candidate_id":"candidate-1"}]', 'candidate_id', ['candidate-1']), [])
})
