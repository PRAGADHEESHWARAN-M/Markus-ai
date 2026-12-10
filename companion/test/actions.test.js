import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createActionHandlers, validateCompanionConfig } from '../actions.js'
import { normalizeServerUrl } from '../agent.js'

test('requires HTTPS for remote companion backends', () => {
  assert.equal(normalizeServerUrl('https://api.example.test'), 'https://api.example.test')
  assert.equal(normalizeServerUrl('http://localhost:5000'), 'http://localhost:5000')
  assert.throws(() => normalizeServerUrl('http://api.example.test'), /Use HTTPS/)
  assert.throws(() => normalizeServerUrl('https://user:pass@example.test'), /without credentials/)
})

test('validates the local allow-list before creating handlers', () => {
  assert.deepEqual(validateCompanionConfig({
    apps: { editor: { command: 'editor.exe', args: ['--new-window'] } },
    organizeRoots: ['~/Downloads'],
  }), {
    apps: { editor: { command: 'editor.exe', args: ['--new-window'] } },
    organizeRoots: ['~/Downloads'],
  })
  assert.throws(() => validateCompanionConfig({ apps: { editor: { command: 'editor.exe', args: 'not-an-array' } } }), /array of strings/)
})

test('refuses to organize folders outside configured roots', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'markus-companion-'))
  const approved = path.join(root, 'approved')
  const outside = path.join(root, 'outside')
  await fs.mkdir(approved)
  await fs.mkdir(outside)
  const file = path.join(outside, 'report.pdf')
  await fs.writeFile(file, 'keep')

  try {
    const handlers = createActionHandlers({ apps: {}, organizeRoots: [approved] })
    const result = await handlers.organize_files({ folder: outside })
    assert.equal(result.ok, false)
    assert.match(result.message, /approved list/)
    assert.equal(await fs.readFile(file, 'utf8'), 'keep')
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
})

test('does not start an app unless its name is allow-listed', async () => {
  let spawned = false
  const handlers = createActionHandlers({ apps: { editor: 'editor.exe' }, organizeRoots: [] }, {
    spawnProcess: () => { spawned = true; throw new Error('should not be called') },
  })
  const result = await handlers.open_app({ name: 'unlisted' })
  assert.equal(result.ok, false)
  assert.equal(spawned, false)
})
