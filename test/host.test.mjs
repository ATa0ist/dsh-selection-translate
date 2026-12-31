import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import test from 'node:test'
import {
  DEFAULT_CONFIG,
  LANGUAGES,
  buildTranslationRequest,
  createConfigHandler,
  createTranslateHandler,
  detectTargetLanguage,
  normalizeConfig,
  parseTranslationResponse,
  resolveTargetLanguage,
  translateText,
} from '../host.js'
import { apply } from '../index.js'

const OWNER = { principal: { kind: 'owner' } }
const GUEST = { principal: { kind: 'guest' } }

class FakeResponse extends EventEmitter {
  constructor() {
    super()
    this.statusCode = 200
    this.headers = {}
    this.body = undefined
    this.writableEnded = false
    this.destroyed = false
  }

  setHeader(name, value) {
    this.headers[name.toLowerCase()] = value
  }

  end(body) {
    this.body = body
    this.writableEnded = true
    this.emit('close')
  }
}

async function invoke(handler, options = {}) {
  const body = options.body
  const payload = body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]
  const req = Readable.from(payload)
  req.method = options.method ?? 'POST'
  req.headers = { 'content-type': options.contentType ?? 'application/json' }
  const res = new FakeResponse()
  await handler(req, res, options.peer === undefined ? OWNER : options.peer)
  let json
  if (typeof res.body === 'string' && res.body !== '') {
    try { json = JSON.parse(res.body) } catch { /* method-not-allowed responses have no body. */ }
  }
  return { status: res.statusCode, headers: res.headers, json, body: res.body }
}

function fakeTranslate(options = {}) {
  const calls = []
  const translate = async (request) => {
    calls.push(request)
    if (options.failCode !== undefined) {
      const error = new Error(options.failCode)
      error.code = options.failCode
      throw error
    }
    return `translated:${request.text}`
  }
  return { calls, translate }
}

test('detectTargetLanguage chooses English for Chinese-heavy text and Chinese otherwise', () => {
  assert.equal(detectTargetLanguage('这是一段中文文本。'), 'en')
  assert.equal(detectTargetLanguage('Hello world, this is English.'), 'zh-CN')
  assert.equal(detectTargetLanguage('これは日本語の文章です。'), 'zh-CN')
  assert.equal(detectTargetLanguage('한국어 문장입니다.'), 'zh-CN')
  assert.equal(detectTargetLanguage('中文 with a few English words'), 'zh-CN')
  assert.equal(detectTargetLanguage('English with 中文'), 'zh-CN')
  assert.equal(detectTargetLanguage('你好！！！'), 'en')
  assert.equal(detectTargetLanguage('你好！！'), 'en')
  assert.equal(detectTargetLanguage('12345 !!!'), 'zh-CN')
  assert.equal(detectTargetLanguage(''), 'zh-CN')
})

test('resolveTargetLanguage honors an explicit source language before script detection', () => {
  assert.equal(resolveTargetLanguage('auto', '日本語', 'ja'), 'zh-CN')
  assert.equal(resolveTargetLanguage('auto', 'Hello', 'zh-CN'), 'en')
  assert.equal(resolveTargetLanguage('auto', '日本語', 'auto'), 'en')
  assert.equal(resolveTargetLanguage('ja', '你好', 'auto'), 'ja')
})

test('normalizeConfig keeps supported values and falls back for unsupported ones', () => {
  assert.deepEqual(normalizeConfig(undefined), DEFAULT_CONFIG)
  const configured = normalizeConfig({ provider: 'google', targetLanguage: 'ja', sourceLanguage: 'en' })
  assert.equal(configured.provider, 'google')
  assert.equal(configured.targetLanguage, 'ja')
  assert.equal(configured.sourceLanguage, 'en')
  assert.equal(configured.maxTextChars, DEFAULT_CONFIG.maxTextChars)
  assert.equal(configured.timeoutMs, DEFAULT_CONFIG.timeoutMs)
  assert.deepEqual(normalizeConfig({ provider: 'other', targetLanguage: 'xx', sourceLanguage: 42 }), DEFAULT_CONFIG)
  assert.equal(normalizeConfig({ maxTextChars: 1, timeoutMs: 10 }).maxTextChars, DEFAULT_CONFIG.maxTextChars)
  assert.equal(normalizeConfig({ maxTextChars: 1, timeoutMs: 10 }).timeoutMs, DEFAULT_CONFIG.timeoutMs)
  assert.equal(normalizeConfig({ bingEndpoint: 'file:///tmp/x' }).bingEndpoint, DEFAULT_CONFIG.bingEndpoint)
})

test('config route returns accepted defaults to the owner', async () => {
  const handler = createConfigHandler({ provider: 'google', targetLanguage: 'ja', sourceLanguage: 'en', maxTextChars: 1200 })
  const result = await invoke(handler, { method: 'GET' })
  assert.equal(result.status, 200)
  assert.equal(result.headers['cache-control'], 'no-store')
  assert.deepEqual(result.json, {
    provider: 'google',
    targetLanguage: 'ja',
    sourceLanguage: 'en',
    maxTextChars: 1200,
    languages: LANGUAGES,
  })
})

test('config route rejects non-owners and unsupported methods', async () => {
  const handler = createConfigHandler({})
  assert.equal((await invoke(handler, { method: 'GET', peer: GUEST })).status, 403)
  const method = await invoke(handler, { method: 'POST' })
  assert.equal(method.status, 405)
  assert.equal(method.headers.allow, 'GET')
})

test('translate route translates auto-detected Chinese into English', async () => {
  const fake = fakeTranslate()
  const handler = createTranslateHandler({}, { translateText: fake.translate })
  const result = await invoke(handler, { body: { text: '你好，世界' } })
  assert.equal(result.status, 200)
  assert.deepEqual(result.json, {
    translation: 'translated:你好，世界',
    targetLanguage: 'en',
    sourceLanguage: 'auto',
    provider: 'bing',
  })
  assert.equal(fake.calls.length, 1)
  assert.deepEqual(fake.calls[0], {
    text: '你好，世界',
    targetLanguage: 'en',
    sourceLanguage: 'auto',
    provider: 'bing',
    timeoutMs: 10000,
    bingEndpoint: DEFAULT_CONFIG.bingEndpoint,
    googleEndpoint: DEFAULT_CONFIG.googleEndpoint,
  })
})

test('translate route honors explicit target and configured source languages', async () => {
  const fake = fakeTranslate()
  const handler = createTranslateHandler({ provider: 'google', targetLanguage: 'zh-CN', sourceLanguage: 'en' }, { translateText: fake.translate })
  const result = await invoke(handler, { body: { text: 'Hello world', targetLanguage: 'ja' } })
  assert.equal(result.status, 200)
  assert.equal(result.json.targetLanguage, 'ja')
  assert.equal(result.json.sourceLanguage, 'en')
  assert.equal(result.json.provider, 'google')
  assert.equal(fake.calls[0].provider, 'google')
})

test('translate route falls back to automatic source when source equals target', async () => {
  const fake = fakeTranslate()
  const handler = createTranslateHandler({ targetLanguage: 'en', sourceLanguage: 'en' }, { translateText: fake.translate })
  const result = await invoke(handler, { body: { text: 'Hello world' } })
  assert.equal(result.status, 200)
  assert.equal(result.json.sourceLanguage, 'auto')
  assert.equal(result.json.targetLanguage, 'en')
})

test('translate route rejects malformed requests before translating', async () => {
  const fake = fakeTranslate()
  const handler = createTranslateHandler({}, { translateText: fake.translate })
  assert.equal((await invoke(handler, { body: { text: 'hi' }, peer: GUEST })).status, 403)
  assert.equal((await invoke(handler, { method: 'GET' })).status, 405)
  assert.equal((await invoke(handler, { body: { text: 'hi' }, contentType: 'text/plain' })).status, 415)
  assert.equal((await invoke(handler, { body: '{bad' })).status, 400)
  assert.equal((await invoke(handler, { body: [] })).status, 400)
  assert.equal((await invoke(handler, { body: { text: '   ' } })).status, 400)
  assert.equal((await invoke(handler, { body: { text: 'hi', targetLanguage: 'xx' } })).status, 400)
  assert.equal(fake.calls.length, 0)
})

test('translate route reports the configured text limit', async () => {
  const fake = fakeTranslate()
  const handler = createTranslateHandler({ maxTextChars: 10 }, { translateText: fake.translate })
  const result = await invoke(handler, { body: { text: '01234567890' } })
  assert.equal(result.status, 413)
  assert.equal(result.json.error.code, 'TEXT_TOO_LONG')
  assert.equal(result.json.error.maxTextChars, 10)
  assert.equal(fake.calls.length, 0)
})

test('translate route maps provider failures to stable statuses', async () => {
  const cases = [
    ['TRANSLATION_TIMEOUT', 504],
    ['TRANSLATION_UNAVAILABLE', 503],
    ['TRANSLATION_HTTP_ERROR', 502],
    ['TRANSLATION_INVALID_RESPONSE', 502],
    ['TRANSLATION_RESPONSE_LIMIT', 502],
    ['TRANSLATION_REQUEST_FAILED', 502],
    ['SOMETHING_ELSE', 500],
  ]
  for (const [code, status] of cases) {
    const handler = createTranslateHandler({}, { translateText: fakeTranslate({ failCode: code }).translate })
    const result = await invoke(handler, { body: { text: 'Hello' } })
    assert.equal(result.status, status, code)
    assert.equal(result.json.error.code, code === 'SOMETHING_ELSE' ? 'TRANSLATION_FAILED' : code)
  }
})

test('translate route treats an empty provider result as an invalid response', async () => {
  const handler = createTranslateHandler({}, { translateText: async () => '   ' })
  const result = await invoke(handler, { body: { text: 'Hello' } })
  assert.equal(result.status, 502)
  assert.equal(result.json.error.code, 'TRANSLATION_INVALID_RESPONSE')
})

test('Bing request uses the Edge endpoint shape and provider language tags', () => {
  const auto = buildTranslationRequest({
    provider: 'bing',
    text: 'Hello',
    sourceLanguage: 'auto',
    targetLanguage: 'zh-CN',
    bingEndpoint: DEFAULT_CONFIG.bingEndpoint,
    googleEndpoint: DEFAULT_CONFIG.googleEndpoint,
  })
  assert.equal(auto.url.origin + auto.url.pathname, DEFAULT_CONFIG.bingEndpoint)
  assert.equal(auto.url.searchParams.get('to'), 'zh-Hans')
  assert.equal(auto.url.searchParams.get('from'), null)
  assert.equal(auto.url.searchParams.get('isEnterpriseClient'), 'false')
  assert.equal(auto.init.method, 'POST')
  assert.equal(auto.init.headers['content-type'], 'application/json')
  assert.equal(auto.init.body, '["Hello"]')

  const explicit = buildTranslationRequest({
    provider: 'bing',
    text: 'Hello',
    sourceLanguage: 'en',
    targetLanguage: 'zh-TW',
    bingEndpoint: DEFAULT_CONFIG.bingEndpoint,
    googleEndpoint: DEFAULT_CONFIG.googleEndpoint,
  })
  assert.equal(explicit.url.searchParams.get('from'), 'en')
  assert.equal(explicit.url.searchParams.get('to'), 'zh-Hant')
})

test('Google request posts a form body and keeps the configured endpoint query', () => {
  const request = buildTranslationRequest({
    provider: 'google',
    text: 'Hello world',
    sourceLanguage: 'auto',
    targetLanguage: 'zh-CN',
    bingEndpoint: DEFAULT_CONFIG.bingEndpoint,
    googleEndpoint: DEFAULT_CONFIG.googleEndpoint + '?client=wrong&sl=wrong&tl=wrong&dt=wrong&q=wrong',
  })
  assert.equal(request.url.searchParams.get('client'), null)
  assert.equal(request.url.searchParams.get('q'), null)
  assert.equal(request.init.headers['content-type'], 'application/x-www-form-urlencoded')
  const form = new URLSearchParams(request.init.body)
  assert.equal(form.get('client'), 'gtx')
  assert.equal(form.get('sl'), 'auto')
  assert.equal(form.get('tl'), 'zh-CN')
  assert.equal(form.get('dt'), 't')
  assert.equal(form.get('q'), 'Hello world')
})

test('provider payload parsing joins Google segments and reads Bing translations', () => {
  assert.equal(parseTranslationResponse('google', [[['你好', 'Hello'], ['，世界', ', world']]]), '你好，世界')
  assert.equal(parseTranslationResponse('bing', [{ translations: [{ text: '你好' }] }]), '你好')
  for (const payload of [null, {}, [], [null], [{ translations: [] }]]) {
    assert.throws(() => parseTranslationResponse('bing', payload), error => error.code === 'TRANSLATION_INVALID_RESPONSE')
  }
  assert.throws(() => parseTranslationResponse('google', [[]]), error => error.code === 'TRANSLATION_INVALID_RESPONSE')
})

test('translateText sends the provider request and returns parsed text', async () => {
  const originalFetch = globalThis.fetch
  let seen
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init }
    return new Response(JSON.stringify([{ translations: [{ text: '你好' }] }]), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  try {
    const text = await translateText({
      provider: 'bing',
      text: 'Hello',
      sourceLanguage: 'auto',
      targetLanguage: 'zh-CN',
      timeoutMs: 1000,
      bingEndpoint: DEFAULT_CONFIG.bingEndpoint,
      googleEndpoint: DEFAULT_CONFIG.googleEndpoint,
    }, new AbortController().signal)
    assert.equal(text, '你好')
    assert.equal(seen.url, DEFAULT_CONFIG.bingEndpoint + '?to=zh-Hans&isEnterpriseClient=false')
    assert.equal(seen.init.method, 'POST')
    assert.equal(seen.init.redirect, 'error')
    assert.equal(seen.init.credentials, 'omit')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('translateText maps HTTP, JSON and timeout failures', async () => {
  const originalFetch = globalThis.fetch
  const request = {
    provider: 'bing',
    text: 'Hello',
    sourceLanguage: 'auto',
    targetLanguage: 'zh-CN',
    timeoutMs: 1000,
    bingEndpoint: DEFAULT_CONFIG.bingEndpoint,
    googleEndpoint: DEFAULT_CONFIG.googleEndpoint,
  }
  try {
    globalThis.fetch = async () => new Response('', { status: 500 })
    await assert.rejects(translateText(request, new AbortController().signal), error => error.code === 'TRANSLATION_HTTP_ERROR')

    globalThis.fetch = async () => new Response('not json', { status: 200 })
    await assert.rejects(translateText(request, new AbortController().signal), error => error.code === 'TRANSLATION_INVALID_RESPONSE')

    globalThis.fetch = async (_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })
    })
    await assert.rejects(
      translateText({ ...request, timeoutMs: 20 }, new AbortController().signal),
      error => error.code === 'TRANSLATION_TIMEOUT',
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('apply registers two owner-only exact routes without a translator dependency', () => {
  const routes = []
  const ctx = {
    webServer: {
      register(route) {
        routes.push(route)
        return () => {}
      },
    },
    effect(callback) {
      return callback()
    },
  }
  apply(ctx, { targetLanguage: 'auto', sourceLanguage: 'auto' })
  assert.deepEqual(routes.map(route => route.path), [
    '/selection-translate/config',
    '/selection-translate/translate',
  ])
  for (const route of routes) {
    assert.equal(route.kind, 'exact')
    assert.equal(route.auth, 'required')
    assert.equal(typeof route.handler, 'function')
  }
})
