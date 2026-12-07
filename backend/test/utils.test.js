import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeDeep, escapeRegex } from '../utils/sanitize.js'
import { trimMessages } from '../utils/context.js'
import { extractAction, stripPartialAction } from '../utils/actions.js'
import { siteAllowed } from '../utils/sites.js'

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
