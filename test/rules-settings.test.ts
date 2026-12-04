import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultPolicy } from '../src/shared/config.ts'
import { ConfigStore } from '../src/adapter/dsh/store.ts'
import { RecentDecisions, settingsRoute, SETTINGS_PATH } from '../src/adapter/dsh/settings.ts'
import { createSettingsClient } from '../src/client/api.ts'
import { createDraftFromView, isDraftDirty } from '../src/client/state.ts'
import type { FileRule } from '../src/shared/rules.ts'

const g: FileRule = { id: 'docs', operation: 'read', pattern: 'docs/**', action: 'ask' }
const p: FileRule = { id: 'deploy', operation: 'write', pattern: 'deploy/**', action: 'ask' }
async function fixture(t: TestContext) {
  const base = await mkdtemp(join(tmpdir(), 'dsh-rules-settings-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const root = join(base, 'project'),
    other = join(base, 'other')
  await mkdir(root)
  await mkdir(other)
  const store = new ConfigStore(base)
  const audit = new RecentDecisions()
  let current = root,
    next: string | undefined
  const handler = settingsRoute({
    store,
    audit,
    session: (id) => {
      const original = current
      if (next) {
        current = next
        next = undefined
      }
      return id === 'live' ? { root: original, preset: 'tiered-approval' } : null
    },
    defaultPreset: () => 'workspace-write',
    models: async () => {
      throw Error('preview should never query the model catalog')
    },
    test: async () => {
      throw Error('preview must not call a model')
    },
    previewEnvironment: async () => ({ protectedDirs: [store.dir], protectedWriteDirs: [] }),
  })
  const localFetch = async (_url: unknown, init?: RequestInit) =>
    handler.fetch(new Request('http://localhost' + SETTINGS_PATH, init))
  return {
    root,
    other,
    base,
    store,
    client: createSettingsClient(localFetch),
    audit,
    file: join(store.dir, 'config.json'),
    move: (v: string) => {
      current = v
    },
    moveAfterLookup: (v: string) => {
      next = v
    },
  }
}
test('legacy configs remain byte-for-byte untouched on load; owner edits are project-local, stale or legacy clients cannot discard rules', async (t) => {
  const { store, root, other, file, client } = await fixture(t)
  await mkdir(store.dir, { mode: 0o700 })
  const legacy = JSON.stringify({
    version: 1,
    revision: 17,
    config: { ...defaultPolicy(), preferences: 'keep' },
    projects: [{ root, grants: ['ab'.repeat(32)], preferences: 'project' }],
  })
  await writeFile(file, legacy, { mode: 0o600 })
  const old = await client.load('live')
  assert.deepEqual(old.projectRules, [])
  assert.equal(await readFile(file, 'utf8'), legacy)
  const saved = await client.save({ ...old, sessionId: 'live', globalRules: [g], projectRules: [p] })
  assert.equal(saved.grantCount, 1)
  assert.equal(saved.projectPreferences, 'project')
  assert.equal(JSON.parse(await readFile(file, 'utf8')).version, 2)
  const noRulesParams = {
    sessionId: 'live',
    revision: saved.revision,
    projectRoot: root,
    config: saved.config,
    projectPreferences: null,
  }
  await client.save(noRulesParams)
  assert.deepEqual((await store.effective(root)).projectRules, [p])
  assert.deepEqual((await store.effective(other)).globalRules, [g])
  assert.deepEqual((await store.load(other)).projectRules, [])
  await assert.rejects(client.save({ ...noRulesParams, projectRules: [], globalRules: [] }), { status: 409 })
  const global = await client.load(null)
  await assert.rejects(client.save({ ...global, sessionId: null, projectRules: [p] }), { status: 400 })
  await assert.rejects(client.save({ ...noRulesParams, globalRules: [] }), { status: 400 })
  await assert.rejects(
    client.save({ ...global, sessionId: null, globalRules: [{ ...p, pattern: '../*' }] }),
    { status: 400 },
  )
  const latest = await client.load('live')
  const draft = createDraftFromView(latest)
  assert(!isDraftDirty(latest, draft))
  draft.projectRules[0]!.pattern = 'other/**'
  assert(isDraftDirty(latest, draft))
  assert.equal(latest.projectRules[0]!.pattern, 'deploy/**')
  await client.save({ ...latest, sessionId: 'live', projectRules: [], globalRules: [] })
  assert.equal(JSON.parse(await readFile(file, 'utf8')).version, 1)
})
test('dry-run checks unsaved lists and built-in restrictions, without changing the file, settings, grants or audit', async (t) => {
  const { store, root, other, client, audit, move } = await fixture(t)
  const view = await client.load('live')
  const req = {
    sessionId: 'live',
    revision: view.revision,
    projectRoot: root,
    config: view.config,
    projectRules: [p],
    globalRules: [],
    operation: 'write' as const,
    path: 'deploy/app.yml',
  }
  const predicted = await client.preview(req)
  assert.equal(predicted.action, 'ask')
  assert.deepEqual(predicted.matchedRule, {
    scope: 'project',
    id: p.id,
    pattern: p.pattern,
    action: p.action,
  })
  assert.equal(predicted.modelConfigured, false)
  const protectedResult = await client.preview({
    ...req,
    path: 'deploy/.env',
    projectRules: [{ ...p, action: 'allow' }],
  })
  assert.equal(protectedResult.action, 'deny')
  assert.equal(protectedResult.matchedRule, undefined)
  const review = await client.preview({ ...req, projectRules: [{ ...p, action: 'review' }] })
  assert.equal(review.action, 'review')
  assert.equal(review.modelConfigured, false)
  assert.deepEqual(await client.load('live'), view)
  assert.deepEqual(audit.of('live'), [])
  await assert.rejects(stat(store.dir), { code: 'ENOENT' })
  await assert.rejects(stat(join(root, 'deploy')), { code: 'ENOENT' })
  for (const path of ['../outside', '/etc/passwd', 'deploy/**', 'foo/../bar'])
    await assert.rejects(client.preview({ ...req, path }), { status: 400 })
  await assert.rejects(client.preview({ ...req, revision: 3 }), { status: 409 })
  move(other)
  await assert.rejects(client.preview(req), { status: 409 })
})
test('preview and live guard see the original workspace spelling, not just its storage key', async (t) => {
  const { root, base, move, moveAfterLookup, client } = await fixture(t)
  const alias = join(base, '.hidden-project')
  await symlink(root, alias, 'dir')
  move(alias)
  const view = await client.load('live')
  assert.equal(view.projectRoot, root)
  const req = { ...view, sessionId: 'live', operation: 'write' as const, path: 'build.txt' }
  const r = await client.preview(req)
  assert.equal(r.action, 'deny')
  assert.equal(r.code, 'protected_path')
  moveAfterLookup(root)
  await assert.rejects(client.preview(req), { status: 409 })
  await assert.rejects(client.preview({ ...req, sessionId: null, projectRoot: null }), { status: 400 })
})
test('session project switching while a rule save is in flight leaves the saved policy untouched', async (t) => {
  const { client, other, moveAfterLookup, file } = await fixture(t)
  const view = await client.load('live')
  moveAfterLookup(other)
  await assert.rejects(client.save({ ...view, sessionId: 'live', projectRules: [p] }), { status: 409 })
  await assert.rejects(stat(file), { code: 'ENOENT' })
})
test('a file-rule edit never silently rebinds a previously pinned trust directory', async (t) => {
  const { root, base, other, client, file, store } = await fixture(t)
  const oldPin = join(base, 'shared-library')
  await symlink(other, oldPin, 'dir')
  await symlink(other, join(root, 'external'), 'dir')
  await mkdir(store.dir, { mode: 0o700 })
  await writeFile(
    file,
    JSON.stringify({
      version: 1,
      revision: 4,
      config: { ...defaultPolicy(), scenario: 'multi', trustedDirs: [{ path: oldPin, mode: 'write' }] },
      projects: [],
    }),
    { mode: 0o600 },
  )
  const view = await client.load('live')
  const draft = { ...view, sessionId: 'live', projectRules: [p] }
  const prediction = await client.preview({ ...draft, operation: 'write', path: 'external/build.txt' })
  assert.equal(prediction.action, 'ask')
  const saved = await client.save(draft)
  assert.equal(saved.config.trustedDirs[0]?.path, oldPin)
})
test('invalid stored rules never reset or turn into default permissions', async (t) => {
  const { store, root, file } = await fixture(t)
  await mkdir(store.dir, { mode: 0o700 })
  const malformed = JSON.stringify({
    version: 2,
    revision: 5,
    config: defaultPolicy(),
    projects: [],
    globalRules: [{ ...g, action: 'always-yes' }],
  })
  await writeFile(file, malformed, { mode: 0o600 })
  await assert.rejects(store.effective(root), { status: 503 })
  assert.equal(await readFile(file, 'utf8'), malformed)
})
