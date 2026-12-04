import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ConfigStore } from '../src/adapter/dsh/store.ts'
import { settingsRoute, RecentDecisions, SETTINGS_PATH } from '../src/adapter/dsh/settings.ts'
import { defaultPolicy } from '../src/shared/config.ts'

test('owner carrier only: validate shape, pin displayed workspace, reject stale revisions and malformed requests', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-tiered-api-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const p = join(home, 'project')
  await mkdir(p)
  const route = settingsRoute({
    store: new ConfigStore(home),
    audit: new RecentDecisions(),
    session: (id) => (id === 'live' ? { root: p, preset: 'tiered-approval' } : null),
    defaultPreset: () => 'workspace-write',
    models: async () => [],
    test: async () => ({ ok: true, reason: 'OK' }),
  })
  const call = (body: unknown, headers: Record<string, string> = {}) =>
    route.fetch(
      new Request('http://local' + SETTINGS_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-dsh-permission': '1', ...headers },
        body: JSON.stringify(body),
      }),
    )
  const load = { op: 'load', sessionId: 'live' }
  const view = await (await call(load)).json()
  assert.equal(view.currentPreset, 'tiered-approval')
  assert.equal(view.defaultPreset, 'workspace-write')
  assert.equal(view.projectRoot, p)
  assert.equal((await call(load, { 'x-dsh-permission': '' })).status, 403)
  assert.equal((await call({ ...load, arbitrary: true })).ok, false)
  assert.equal((await call(load, { 'sec-fetch-site': 'cross-site' })).status, 403)
  const save = {
    op: 'save',
    sessionId: 'live',
    projectRoot: p,
    revision: 0,
    config: defaultPolicy(),
    projectPreferences: 'keep',
  }
  assert.equal((await call({ ...save, projectRoot: home })).status, 409)
  assert.equal((await call(save)).ok, true)
  assert.equal((await call(save)).status, 409)
  assert.equal((await call({ op: 'load', sessionId: 'x'.repeat(100000) })).status, 413)
})
test('audit metadata is bounded and session isolated, excludes argument contents', () => {
  const audit = new RecentDecisions()
  for (let n = 0; n < 100; n++)
    audit.add({
      sessionId: 'a',
      tool: 'read',
      code: 'bounded',
      decision: 'allow',
      source: 'guard',
      secret: 'never',
    } as Parameters<typeof audit.add>[0])
  assert.equal(audit.of('b').length, 0)
  assert.equal(audit.of('a').length, 32)
  assert(!JSON.stringify(audit.of('a')).includes('never'))
})
