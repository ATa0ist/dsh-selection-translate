/** Host-side request handling and anonymous translation for the selection translation bundle. */

/** Target and source language tags accepted from configuration and the browser. */
export const LANGUAGES = [
  'auto', 'zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'fr', 'de', 'es', 'ru',
]

/** Defaults used when the bundle row omits a field or supplies an unsupported value. */
export const DEFAULT_CONFIG = {
  provider: 'bing',
  targetLanguage: 'auto',
  sourceLanguage: 'auto',
  maxTextChars: 4000,
  timeoutMs: 10000,
  bingEndpoint: 'https://edge.microsoft.com/translate/translatetext',
  googleEndpoint: 'https://translate.googleapis.com/translate_a/single',
}

const MAX_BODY_FLOOR = 64 * 1024
const MAX_BODY_CEILING = 2 * 1024 * 1024
const MAX_RESPONSE_BYTES = 1024 * 1024

/**
 * Return a supported language tag, or the supplied fallback.
 * @param value - untrusted configuration or request value.
 * @param fallback - tag used when value is unsupported.
 * @returns a supported tag.
 */
export function normalizeLanguage(value, fallback) {
  return typeof value === 'string' && LANGUAGES.includes(value) ? value : fallback
}

/**
 * Return an HTTP(S) endpoint without credentials or a fragment, or the fallback.
 * @param value - untrusted endpoint value.
 * @param fallback - default endpoint.
 * @returns a normalized endpoint URL.
 */
function normalizeEndpoint(value, fallback) {
  if (typeof value !== 'string' || value === '') return fallback
  try {
    const url = new URL(value)
    if ((url.protocol === 'http:' || url.protocol === 'https:') && url.username === '' && url.password === '' && url.hash === '') {
      return url.href
    }
  } catch {
    // Fall through to the known-good default.
  }
  return fallback
}

/**
 * Normalize the bundle row's configuration without requiring a schema dependency.
 * @param config - raw row configuration.
 * @returns supported provider, language, limit, timeout and endpoint values.
 */
export function normalizeConfig(config) {
  const source = config !== null && typeof config === 'object' ? config : {}
  return {
    provider: source.provider === 'google' ? 'google' : DEFAULT_CONFIG.provider,
    targetLanguage: normalizeLanguage(source.targetLanguage, DEFAULT_CONFIG.targetLanguage),
    sourceLanguage: normalizeLanguage(source.sourceLanguage, DEFAULT_CONFIG.sourceLanguage),
    maxTextChars: Number.isInteger(source.maxTextChars) && source.maxTextChars >= 2 && source.maxTextChars <= 100000
      ? source.maxTextChars
      : DEFAULT_CONFIG.maxTextChars,
    timeoutMs: Number.isInteger(source.timeoutMs) && source.timeoutMs >= 1000 && source.timeoutMs <= 120000
      ? source.timeoutMs
      : DEFAULT_CONFIG.timeoutMs,
    bingEndpoint: normalizeEndpoint(source.bingEndpoint, DEFAULT_CONFIG.bingEndpoint),
    googleEndpoint: normalizeEndpoint(source.googleEndpoint, DEFAULT_CONFIG.googleEndpoint),
  }
}

/**
 * Choose a destination for the automatic mode: Chinese-heavy text goes to English,
 * everything else goes to Simplified Chinese. Kana or Hangul always means Chinese,
 * even when the text also contains Han characters.
 * @param text - selected source text.
 * @returns a concrete target language tag.
 */
export function detectTargetLanguage(text) {
  let han = 0
  let kana = 0
  let hangul = 0
  let latin = 0
  let cyrillic = 0
  let other = 0
  for (const character of text) {
    const code = character.codePointAt(0)
    if ((code >= 0x4E00 && code <= 0x9FFF) || (code >= 0x3400 && code <= 0x4DBF)
      || (code >= 0x20000 && code <= 0x2FA1F) || code === 0x3007) han += 1
    else if ((code >= 0x3040 && code <= 0x30FF) || (code >= 0x31F0 && code <= 0x31FF)) kana += 1
    else if ((code >= 0xAC00 && code <= 0xD7AF) || (code >= 0x1100 && code <= 0x11FF)
      || (code >= 0x3130 && code <= 0x318F)) hangul += 1
    else if ((code >= 0x0041 && code <= 0x005A) || (code >= 0x0061 && code <= 0x007A)
      || (code >= 0x00C0 && code <= 0x024F)) latin += 1
    else if (code >= 0x0400 && code <= 0x04FF) cyrillic += 1
    else if (code > 0x7F && /\p{L}/u.test(character)) other += 1
  }
  if (kana > 0 || hangul > 0) return 'zh-CN'
  const letters = han + latin + cyrillic + other
  if (letters === 0) return 'zh-CN'
  return han / letters >= 0.5 ? 'en' : 'zh-CN'
}

/**
 * Resolve an automatic destination. An explicit source language decides the
 * direction first; otherwise the text's dominant script does. Han-only Japanese
 * or Korean cannot be distinguished from Chinese here, so they follow Chinese.
 * @param requestedTarget - `auto` or an explicit supported tag.
 * @param text - selected source text.
 * @param sourceLanguage - configured source language, including `auto`.
 * @returns a concrete target language tag.
 */
export function resolveTargetLanguage(requestedTarget, text, sourceLanguage) {
  if (requestedTarget !== 'auto') return requestedTarget
  if (sourceLanguage !== 'auto') return sourceLanguage.toLowerCase().startsWith('zh') ? 'en' : 'zh-CN'
  return detectTargetLanguage(text)
}

/**
 * Normalize common Chinese locale tags for the selected provider.
 * @param tag - supported language tag.
 * @param provider - anonymous translation provider.
 * @returns the provider's language code.
 */
function providerLanguage(tag, provider) {
  const lower = tag.toLowerCase()
  if (['zh', 'zh-cn', 'zh-sg', 'zh-hans'].includes(lower)) return provider === 'google' ? 'zh-CN' : 'zh-Hans'
  if (['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant'].includes(lower)) return provider === 'google' ? 'zh-TW' : 'zh-Hant'
  return tag
}

/**
 * Build the provider request without sending it.
 * @param request - provider, text, languages and endpoint values.
 * @returns URL and fetch init for the provider.
 */
export function buildTranslationRequest(request) {
  const source = providerLanguage(request.sourceLanguage, request.provider)
  const target = providerLanguage(request.targetLanguage, request.provider)
  if (request.provider === 'google') {
    const url = new URL(request.googleEndpoint)
    const form = new URLSearchParams({ client: 'gtx', sl: source, tl: target, dt: 't', q: request.text })
    for (const key of form.keys()) url.searchParams.delete(key)
    return {
      url,
      init: {
        method: 'POST',
        body: form.toString(),
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
      },
    }
  }
  const url = new URL(request.bingEndpoint)
  if (source !== 'auto') url.searchParams.set('from', source)
  else url.searchParams.delete('from')
  url.searchParams.set('to', target)
  url.searchParams.set('isEnterpriseClient', 'false')
  return {
    url,
    init: {
      method: 'POST',
      body: JSON.stringify([request.text]),
      headers: { 'content-type': 'application/json' },
    },
  }
}

/**
 * Create a coded translation failure.
 * @param code - stable error code.
 * @param message - diagnostic message.
 * @returns an Error carrying the code.
 */
function translationError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/**
 * Extract translated text from a provider payload.
 * @param provider - anonymous translation provider.
 * @param payload - parsed JSON response.
 * @returns translated plain text.
 */
export function parseTranslationResponse(provider, payload) {
  const invalid = () => translationError('TRANSLATION_INVALID_RESPONSE', `${provider} returned an invalid translation response`)
  if (!Array.isArray(payload)) throw invalid()
  const first = payload[0]
  if (provider === 'google') {
    if (!Array.isArray(first) || first.length === 0) throw invalid()
    let translated = ''
    for (const segment of first) {
      if (!Array.isArray(segment) || typeof segment[0] !== 'string') throw invalid()
      translated += segment[0]
    }
    return translated
  }
  if (first === null || typeof first !== 'object' || !Array.isArray(first.translations)) throw invalid()
  const entry = first.translations[0]
  if (entry === null || typeof entry !== 'object' || typeof entry.text !== 'string') throw invalid()
  return entry.text
}

/**
 * Combine a caller signal with a local timeout, preserving the caller's abort reason.
 * @param signal - caller cancellation.
 * @param timeoutMs - request deadline.
 * @returns the combined signal and a cleanup function.
 */
function withTimeout(signal, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort(translationError('TRANSLATION_TIMEOUT', 'Translation timed out'))
  }, timeoutMs)
  const onAbort = () => { controller.abort(signal.reason) }
  if (signal.aborted) controller.abort(signal.reason)
  else signal.addEventListener('abort', onAbort, { once: true })
  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
    },
  }
}

/**
 * Send one bounded translation request without cookies, redirects or provider fallback.
 * @param request - provider, text, languages, endpoints and timeout.
 * @param signal - caller cancellation.
 * @returns translated plain text.
 */
export async function translateText(request, signal) {
  if (request.text === '') return ''
  const combined = withTimeout(signal, request.timeoutMs)
  try {
    const { url, init } = buildTranslationRequest(request)
    let response
    try {
      response = await fetch(url, {
        ...init,
        redirect: 'error',
        credentials: 'omit',
        signal: combined.signal,
      })
    } catch (error) {
      if (combined.signal.aborted) throw combined.signal.reason ?? error
      throw translationError('TRANSLATION_REQUEST_FAILED', `${request.provider} translation request failed`)
    }
    if (!response.ok) {
      await response.body?.cancel()
      throw translationError('TRANSLATION_HTTP_ERROR', `${request.provider} translation failed (HTTP ${response.status})`)
    }
    let bytes
    try {
      bytes = await response.arrayBuffer()
    } catch (error) {
      if (combined.signal.aborted) throw combined.signal.reason ?? error
      throw translationError('TRANSLATION_REQUEST_FAILED', `${request.provider} translation response failed`)
    }
    if (bytes.byteLength > MAX_RESPONSE_BYTES) {
      throw translationError('TRANSLATION_RESPONSE_LIMIT', `${request.provider} translation response is too large`)
    }
    let payload
    try {
      payload = JSON.parse(Buffer.from(bytes).toString('utf8'))
    } catch {
      throw translationError('TRANSLATION_INVALID_RESPONSE', `${request.provider} returned invalid translation JSON`)
    }
    return parseTranslationResponse(request.provider, payload)
  } finally {
    combined.cleanup()
  }
}

/**
 * Send one JSON response with no caching.
 * @param res - server response.
 * @param status - HTTP status code.
 * @param payload - JSON-serializable body.
 */
function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

/**
 * Refuse unsupported methods with the route's one allowed method.
 * @param res - server response.
 * @param allow - allowed HTTP method.
 */
function sendMethodNotAllowed(res, allow) {
  res.statusCode = 405
  res.setHeader('allow', allow)
  res.end()
}

/**
 * Collect a bounded request body as UTF-8 text; null past the ceiling.
 * @param req - incoming request.
 * @param limit - maximum accepted bytes.
 * @returns body text, or null when the ceiling was exceeded.
 */
async function readBoundedBody(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += bytes.byteLength
    if (size > limit) {
      req.resume()
      return null
    }
    chunks.push(bytes)
  }
  return Buffer.concat(chunks, size).toString('utf8')
}

/**
 * Read the error code carried by a translation failure.
 * @param error - thrown value.
 * @returns the code string, or an empty string.
 */
function errorCode(error) {
  return error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : ''
}

/**
 * Map translation error codes to stable HTTP statuses and client-facing codes.
 * @param error - translation failure.
 * @returns HTTP status and error payload fields.
 */
function mapTranslationError(error) {
  switch (errorCode(error)) {
    case 'TRANSLATION_TEXT_LIMIT':
      return { status: 413, code: 'TRANSLATION_TEXT_LIMIT', message: 'Selected text is too long' }
    case 'TRANSLATION_TIMEOUT':
      return { status: 504, code: 'TRANSLATION_TIMEOUT', message: 'Translation timed out' }
    case 'TRANSLATION_UNAVAILABLE':
      return { status: 503, code: 'TRANSLATION_UNAVAILABLE', message: 'Translation provider is unavailable' }
    case 'TRANSLATION_RESPONSE_LIMIT':
      return { status: 502, code: 'TRANSLATION_RESPONSE_LIMIT', message: 'Translation response is too large' }
    case 'TRANSLATION_HTTP_ERROR':
    case 'TRANSLATION_INVALID_RESPONSE':
    case 'TRANSLATION_REQUEST_FAILED':
      return { status: 502, code: errorCode(error), message: 'Translation provider failed' }
    default:
      return { status: 500, code: 'TRANSLATION_FAILED', message: 'Translation failed' }
  }
}

/**
 * Build the owner-only GET route that returns the bundle's accepted defaults.
 * @param config - raw bundle row configuration.
 * @returns an HTTP handler.
 */
export function createConfigHandler(config) {
  const settings = normalizeConfig(config)
  return function configHandler(req, res, peer) {
    if (res.destroyed) return
    if (peer === undefined || peer.principal.kind !== 'owner') {
      sendJson(res, 403, { error: { code: 'FORBIDDEN', message: 'Owner access required' } })
      return
    }
    if (req.method !== 'GET') {
      sendMethodNotAllowed(res, 'GET')
      return
    }
    sendJson(res, 200, {
      provider: settings.provider,
      targetLanguage: settings.targetLanguage,
      sourceLanguage: settings.sourceLanguage,
      maxTextChars: settings.maxTextChars,
      languages: LANGUAGES,
    })
  }
}

/**
 * Build the owner-only POST route that translates one selected fragment.
 * @param config - raw bundle row configuration.
 * @param deps - optional test seam for the translation call.
 * @returns an HTTP handler.
 */
export function createTranslateHandler(config, deps = {}) {
  const settings = normalizeConfig(config)
  const translate = typeof deps.translateText === 'function' ? deps.translateText : translateText
  return async function translateHandler(req, res, peer) {
    if (res.destroyed) return
    if (peer === undefined || peer.principal.kind !== 'owner') {
      sendJson(res, 403, { error: { code: 'FORBIDDEN', message: 'Owner access required' } })
      return
    }
    if (req.method !== 'POST') {
      sendMethodNotAllowed(res, 'POST')
      return
    }
    const mediaType = String(req.headers['content-type']).split(';', 1)[0]?.trim().toLowerCase()
    if (mediaType !== 'application/json') {
      sendJson(res, 415, { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Content-Type must be application/json' } })
      return
    }

    const maxTextChars = settings.maxTextChars
    const maxBodyBytes = Math.max(MAX_BODY_FLOOR, Math.min(MAX_BODY_CEILING, maxTextChars * 6 + 4096))
    let bodyText
    try {
      bodyText = await readBoundedBody(req, maxBodyBytes)
    } catch {
      if (!res.destroyed) sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: 'Request body is unreadable' } })
      return
    }
    if (bodyText === null) {
      sendJson(res, 413, { error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large', maxTextChars } })
      return
    }
    let body
    try {
      body = JSON.parse(bodyText)
    } catch {
      sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: 'Request body must be JSON' } })
      return
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: 'Request body must be a JSON object' } })
      return
    }
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    if (text === '') {
      sendJson(res, 400, { error: { code: 'EMPTY_TEXT', message: 'text must be a non-empty string' } })
      return
    }
    if (text.length > maxTextChars) {
      sendJson(res, 413, { error: { code: 'TEXT_TOO_LONG', message: `text exceeds ${maxTextChars} UTF-16 code units`, maxTextChars } })
      return
    }
    const requestedTarget = body.targetLanguage === undefined ? settings.targetLanguage : body.targetLanguage
    if (typeof requestedTarget !== 'string' || !LANGUAGES.includes(requestedTarget)) {
      sendJson(res, 400, { error: { code: 'INVALID_TARGET_LANGUAGE', message: 'Unsupported targetLanguage' } })
      return
    }
    const targetLanguage = resolveTargetLanguage(requestedTarget, text, settings.sourceLanguage)
    let sourceLanguage = settings.sourceLanguage
    if (sourceLanguage === targetLanguage) sourceLanguage = 'auto'

    const controller = new AbortController()
    const onClose = () => {
      if (!res.writableEnded) controller.abort()
    }
    res.on('close', onClose)
    try {
      const translation = await translate({
        text,
        targetLanguage,
        sourceLanguage,
        provider: settings.provider,
        timeoutMs: settings.timeoutMs,
        bingEndpoint: settings.bingEndpoint,
        googleEndpoint: settings.googleEndpoint,
      }, controller.signal)
      if (typeof translation !== 'string' || translation.trim() === '') {
        throw translationError('TRANSLATION_INVALID_RESPONSE', 'Translation provider returned an empty result')
      }
      if (!res.writableEnded) {
        sendJson(res, 200, {
          translation,
          targetLanguage,
          sourceLanguage,
          provider: settings.provider,
        })
      }
    } catch (error) {
      if (res.writableEnded || controller.signal.aborted) return
      const mapped = mapTranslationError(error)
      const payload = { error: { code: mapped.code, message: mapped.message } }
      if (mapped.code === 'TRANSLATION_TEXT_LIMIT') payload.error.maxTextChars = maxTextChars
      sendJson(res, mapped.status, payload)
    } finally {
      res.off('close', onClose)
    }
  }
}
