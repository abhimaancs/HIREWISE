/**
 * @typedef {'match-jobs' | 'match-candidates' | 'cover-letter' | 'parse-resume'} AiEndpoint
 * @typedef {{ allowed: true } | { allowed: false, reason: 'limited' | 'unavailable' }} AiRateLimitResult
 */

/**
 * Ask the database to atomically consume one AI request from the caller's
 * per-user, per-endpoint allowance.
 * @param {{ rpc: (name: string, args: Record<string, string>) => PromiseLike<{ data: unknown, error: unknown }> }} client
 * @param {AiEndpoint} endpoint
 * @returns {Promise<AiRateLimitResult>}
 */
export async function checkAiRateLimit(client, endpoint) {
  try {
    const { data, error } = await client.rpc('consume_ai_rate_limit', { p_endpoint: endpoint })
    if (error || typeof data !== 'boolean') return { allowed: false, reason: 'unavailable' }
    return data ? { allowed: true } : { allowed: false, reason: 'limited' }
  } catch {
    return { allowed: false, reason: 'unavailable' }
  }
}

