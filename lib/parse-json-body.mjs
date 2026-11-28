/**
 * @template T
 * @typedef {{ data: T, error: null } | { data: null, error: string, status: number }} ParseJsonBodyResult
 */

/**
 * Parse JSON from a request while enforcing a byte limit on both declared and
 * streamed request sizes.
 * @template T
 * @param {Request} req
 * @param {number} maxBytes
 * @returns {Promise<ParseJsonBodyResult<T>>}
 */
export async function parseJsonBody(req, maxBytes = 256_000) {
  const contentLength = Number(req.headers.get('content-length') || 0)
  if (contentLength > maxBytes) {
    return { data: null, error: 'Request is too large', status: 413 }
  }

  if (!req.body) {
    return { data: null, error: 'Request body is required', status: 400 }
  }

  const reader = req.body.getReader()
  const chunks = []
  let totalBytes = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        try { await reader.cancel() } catch { /* The size limit still applies if cancel fails. */ }
        return { data: null, error: 'Request is too large', status: 413 }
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
      return { data: JSON.parse(new TextDecoder().decode(bytes)), error: null }
    } catch {
      return { data: null, error: 'Invalid JSON body', status: 400 }
    }
  } catch {
    return { data: null, error: 'Could not read request body', status: 400 }
  }
}

