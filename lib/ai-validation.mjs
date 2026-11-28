const MAX_SKILLS = 50
const MAX_SKILL_LENGTH = 80

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isBoundedText(value, maxLength, required = false) {
  if (value === undefined || value === null) return !required
  return typeof value === 'string'
    && value.length <= maxLength
    && (!required || value.trim().length > 0)
}

function isSkillList(value, required = false) {
  if (value === undefined || value === null) return !required
  return Array.isArray(value)
    && value.length <= MAX_SKILLS
    && value.every(skill => typeof skill === 'string' && skill.trim().length > 0 && skill.length <= MAX_SKILL_LENGTH)
}

/** @param {unknown} value */
export function isValidAiCandidate(value) {
  if (!isRecord(value)) return false
  if (!isBoundedText(value.name, 120)
    || !isBoundedText(value.college, 200)
    || !isBoundedText(value.bio, 1_500)
    || !isBoundedText(value.location, 120)
    || !isSkillList(value.skills)) return false

  const years = value.experience_years
  return years === undefined || years === null
    || (typeof years === 'number' && Number.isFinite(years) && years >= 0 && years <= 80)
}

/** @param {unknown} value */
export function isValidAiJob(value, requireId = true) {
  if (!isRecord(value)) return false
  if (!isBoundedText(value.title, 200, true)
    || !isBoundedText(value.description, 5_000)
    || !isBoundedText(value.job_type, 60)
    || !isBoundedText(value.company_name, 200)
    || !isSkillList(value.required_skills)) return false

  if (!requireId) return true
  return typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 128
}

/** @param {unknown} value */
export function isValidResumeText(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 50_000
}

function parseModelJson(content, expectedKind) {
  if (typeof content !== 'string') return null
  const trimmed = content.trim()
  if (!trimmed) return null

  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const candidates = [unfenced]
  const open = trimmed.indexOf(expectedKind === 'array' ? '[' : '{')
  const close = trimmed.lastIndexOf(expectedKind === 'array' ? ']' : '}')
  if (open >= 0 && close > open) candidates.push(trimmed.slice(open, close + 1))

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (expectedKind === 'array' ? Array.isArray(parsed) : isRecord(parsed)) return parsed
    } catch {
      // Try the next bounded JSON extraction candidate.
    }
  }
  return null
}

/**
 * Parse and constrain model-generated match scores to the IDs supplied to the
 * model. Invalid, duplicate, and out-of-scope entries are discarded.
 * @param {unknown} content
 * @param {string} idField
 * @param {string[]} allowedIds
 */
export function parseMatchScores(content, idField, allowedIds) {
  const parsed = parseModelJson(content, 'array')
  if (!parsed) return []

  const allowed = new Set(allowedIds)
  const seen = new Set()
  const scores = []

  for (const item of parsed) {
    if (!isRecord(item)) continue
    const id = item[idField]
    const score = item.match_score
    if (typeof id !== 'string' || !allowed.has(id) || seen.has(id)) continue
    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) continue

    const reason = typeof item.match_reason === 'string' ? item.match_reason.trim().slice(0, 500) : ''
    scores.push({ id, match_score: Math.round(score), match_reason: reason || 'Profile reviewed' })
    seen.add(id)
  }

  return scores
}

/** @param {unknown} value */
function readResumeTextField(value, maxLength) {
  if (value === undefined || value === null) return { valid: true, value: '' }
  if (typeof value !== 'string' || value.length > maxLength) return { valid: false, value: '' }
  return { valid: true, value: value.trim() }
}

/**
 * Parse a model response into the exact shape the profile form consumes.
 * Unknown keys are discarded; malformed or oversized values are rejected.
 * @param {unknown} content
 */
export function parseResumeProfile(content) {
  const parsed = parseModelJson(content, 'object')
  if (!parsed) return null

  const name = readResumeTextField(parsed.name, 120)
  const education = readResumeTextField(parsed.education, 300)
  const bio = readResumeTextField(parsed.bio, 1_000)
  const location = readResumeTextField(parsed.location, 120)
  if (!name.valid || !education.valid || !bio.valid || !location.valid) return null

  const rawSkills = parsed.skills === undefined || parsed.skills === null ? [] : parsed.skills
  if (!isSkillList(rawSkills)) return null
  const skills = []
  const seenSkills = new Set()
  for (const rawSkill of rawSkills) {
    const skill = rawSkill.trim()
    const key = skill.toLowerCase()
    if (seenSkills.has(key)) continue
    seenSkills.add(key)
    skills.push(skill)
  }

  let experienceYears = parsed.experience_years
  if (experienceYears === undefined || experienceYears === null || experienceYears === '') experienceYears = 0
  if (typeof experienceYears === 'string' && /^\d+(?:\.\d+)?$/.test(experienceYears)) experienceYears = Number(experienceYears)
  if (typeof experienceYears !== 'number' || !Number.isFinite(experienceYears)
    || !Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 80) return null

  const profile = {
    name: name.value,
    skills,
    experience_years: experienceYears,
    education: education.value,
    bio: bio.value,
    location: location.value,
  }
  if (!profile.name && !profile.skills.length && !profile.education && !profile.bio && !profile.location && profile.experience_years === 0) return null
  return profile
}
