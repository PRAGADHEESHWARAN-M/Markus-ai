import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeDeep, escapeRegex } from '../utils/sanitize.js'
import { trimMessages } from '../utils/context.js'
import { extractAction, stripPartialAction } from '../utils/actions.js'
import { siteAllowed } from '../utils/sites.js'
import { env } from '../config/env.js'
import { isWithinQuietHours, normalizeCallStatus, createVapiCall } from '../services/telephony.js'
import { streamChat } from '../services/ai.js'

test('sanitizeDeep drops operator keys and control chars', () => {
  const out = sanitizeDeep({ email: { $ne: null }, 'a.b': 1, name: 'Ann\u0000', nested: { $where: 'x', ok: 'y' } })
  assert.deepEqual(out, { email: {}, name: 'Ann', nested: { ok: 'y' } })
})
test('escapeRegex neutralises metacharacters', () => {
  assert.equal(new RegExp(escapeRegex('a.*b(')).test('a.*b('), true)
  assert.equal(new RegExp(escapeRegex('a.*b(')).test('axxb'), false)
})
test('trimMessages merges roles, starts with user, respects budget', () => {
  const out = trimMessages([
    { role: 'assistant', content: 'hi' }, { role: 'user', content: 'a' }, { role: 'user', content: 'b' },
    { role: 'assistant', content: 'c' }, { role: 'user', content: 'd' },
  ])
  assert.deepEqual(out.map((m) => m.role), ['user', 'assistant', 'user'])
  assert.equal(out[0].content, 'a\n\nb')
  const big = trimMessages([{ role: 'user', content: 'x'.repeat(50) }, { role: 'assistant', content: 'y'.repeat(50) }, { role: 'user', content: 'z' }], 60)
  assert.equal(big.at(-1).content, 'z')
  assert.equal(big[0].role, 'user')
})
test('extractAction parses a trailing proposal and strips it', () => {
  const { text, action } = extractAction('Shall I save it?\n[[ACTION {"type":"task","title":"Finish project","priority":"high"}]]')
  assert.equal(text, 'Shall I save it?')
  assert.equal(action.title, 'Finish project')
})
test('extractAction ignores unknown types and bad JSON', () => {
  assert.equal(extractAction('x [[ACTION {"type":"shell","cmd":"rm -rf /"}]]').action, null)
  assert.equal(extractAction('x [[ACTION {nope}]]').action, null)
  assert.equal(extractAction('plain').action, null)
})
test('stripPartialAction hides an unfinished marker', () => {
  assert.equal(stripPartialAction('Sure.\n[[ACTION {"type":"ta'), 'Sure.')
})
test('siteAllowed only allows approved http(s) hosts and subdomains', () => {
  const s = ['example.com']
  assert.equal(siteAllowed('https://example.com/a', s), true)
  assert.equal(siteAllowed('https://docs.example.com', s), true)
  assert.equal(siteAllowed('https://evilexample.com', s), false)
  assert.equal(siteAllowed('https://example.com.evil.io', s), false)
  assert.equal(siteAllowed('javascript:alert(1)', s), false)
  assert.equal(siteAllowed('file:///etc/passwd', ['etc']), false)
})

test('phone calls respect quiet hours in the configured time zone', () => {
  const settings = { quietHours: { enabled: true, start: '21:00', end: '08:00', timeZone: 'Asia/Kolkata' } }
  assert.equal(isWithinQuietHours(settings, new Date('2026-03-01T16:00:00Z')), true)
  assert.equal(isWithinQuietHours(settings, new Date('2026-03-01T01:00:00Z')), true)
  assert.equal(isWithinQuietHours(settings, new Date('2026-03-01T05:30:00Z')), false)
  settings.quietHours.enabled = false
  assert.equal(isWithinQuietHours(settings, new Date('2026-03-01T16:00:00Z')), false)
})

test('Vapi call statuses normalize without claiming unknown statuses succeeded', () => {
  assert.equal(normalizeCallStatus('ringing'), 'ringing')
  assert.equal(normalizeCallStatus('forwarding'), 'in-progress')
  assert.equal(normalizeCallStatus('ended'), 'completed')
  assert.equal(normalizeCallStatus('not-found'), 'failed')
  assert.equal(normalizeCallStatus('unrecognized'), null)
})

test('AI provider 401 gives the configured key name and provider message', async () => {
  const previousKey = env.anthropic.key
  const originalFetch = globalThis.fetch
  env.anthropic.key = 'test-secret'
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'invalid x-api-key test-secret' } }), { status: 401 })
  try {
    await assert.rejects(async () => {
      for await (const _ of streamChat({ provider: 'anthropic', system: '', messages: [] })) { /* consume */ }
    }, (error) => error.code === 'AI_PROVIDER_AUTH_ERROR' && error.message.includes('ANTHROPIC_API_KEY') && error.message.includes('invalid x-api-key') && !error.message.includes('test-secret'))
  } finally {
    env.anthropic.key = previousKey
    globalThis.fetch = originalFetch
  }
})

test('Vapi calls use the private server key and attach a per-call webhook', async () => {
  const previous = { ...env.vapi }
  const originalFetch = globalThis.fetch
  Object.assign(env.vapi, {
    privateKey: 'test-only-private-key',
    assistantId: 'assistant-test',
    phoneNumberId: 'phone-test',
    webhookBaseUrl: 'https://markus.example.test',
  })
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.vapi.ai/call')
    assert.equal(options.headers.authorization, 'Bearer test-only-private-key')
    const body = JSON.parse(options.body)
    assert.deepEqual(body.customer, { number: '+919876543210' })
    assert.equal(body.assistantOverrides.firstMessage, 'Hello from Markus.')
    assert.equal(body.assistantOverrides.server.url, 'https://markus.example.test/api/calling/webhooks/vapi/random-token')
    return new Response(JSON.stringify({ id: 'call-test', status: 'queued' }), { status: 201 })
  }
  try {
    const call = await createVapiCall({
      phoneNumber: '+919876543210',
      firstMessage: 'Hello from Markus.',
      callbackUrl: 'https://markus.example.test/api/calling/webhooks/vapi/random-token',
      language: 'en',
    })
    assert.deepEqual(call, { id: 'call-test', status: 'queued' })
  } finally {
    Object.assign(env.vapi, previous)
    globalThis.fetch = originalFetch
  }
})
