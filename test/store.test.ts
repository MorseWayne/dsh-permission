import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { mkdtemp, mkdir, stat, readFile, writeFile, symlink, rm, readlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ConfigStore } from '../src/adapter/dsh/store.ts'
import { defaultPolicy } from '../src/shared/config.ts'

async function fixture(t: TestContext) {
  const home = await mkdtemp(join(tmpdir(), 'dsh-tiered-store-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const root = join(home, 'project')
  await mkdir(root)
  return { home, root, s: new ConfigStore(home) }
}
test('defaults need no disk write, save private centralized settings; canonically distinct projects inherit independently', async (t) => {
  const { home, root, s } = await fixture(t)
  const v = await s.load(root)
  assert.deepEqual(v.config, defaultPolicy())
  assert.equal(v.projectRoot, root)
  await assert.rejects(stat(s.dir), { code: 'ENOENT' })
  const alias = join(home, 'alias')
  await symlink(root, alias)
  const config = { ...v.config, preferences: 'global', trustedDirs: [{ path: alias, mode: 'read' }] }
  await s.save(alias, 0, config, 'project')
  assert.equal((await s.effective(root)).preferences, 'project')
  assert.equal((await s.effective(home)).preferences, 'global')
  assert.equal((await s.load(root)).config.trustedDirs[0].path, root)
  assert.equal((await stat(s.dir)).mode & 0o777, 0o700)
  assert.equal((await stat(join(s.dir, 'config.json'))).mode & 0o777, 0o600)
  assert.equal(await readlink(alias), root)
  assert.deepEqual(await new ConfigStore(home).load(root), await s.load(alias))
})
test('concurrent writes refuse stale versions; malformed state never silently resets', async (t) => {
  const { root, s } = await fixture(t)
  const both = await Promise.allSettled([
    s.save(root, 0, defaultPolicy(), 'one'),
    s.save(root, 0, defaultPolicy(), 'two'),
  ])
  assert.deepEqual(both.map((r) => r.status).sort(), ['fulfilled', 'rejected'])
  assert.equal((await s.load(root)).revision, 1)
  const file = join(s.dir, 'config.json')
  await writeFile(file, '{}')
  await assert.rejects(s.effective(root))
  await assert.rejects(s.save(root, 0, defaultPolicy(), null))
  assert.equal(await readFile(file, 'utf8'), '{}')
})
test('unsafe settings, unsupported keys and linked config are refused', async (t) => {
  const { home, root, s } = await fixture(t)
  for (const bad of [
    { ...defaultPolicy(), scenario: 'open' },
    { ...defaultPolicy(), extra: true },
    { ...defaultPolicy(), trustedDirs: [{ path: '/', mode: 'write' }] },
  ])
    await assert.rejects(s.save(root, 0, bad, null))
  await mkdir(s.dir, { mode: 0o700 })
  const target = join(home, 'target')
  await writeFile(target, 'private')
  await symlink(target, join(s.dir, 'config.json'))
  await assert.rejects(s.load(root))
  await assert.rejects(s.save(root, 0, defaultPolicy(), null))
  assert.equal(await readFile(target, 'utf8'), 'private')
})
test('exact grants, explicit revocation and durable child protection', async (t) => {
  const { root, home, s } = await fixture(t)
  const key = 'ab'.repeat(32)
  assert.equal(s.isProtectedChild('child'), false)
  await s.markProtectedChild('child')
  assert.equal(new ConfigStore(home).isProtectedChild('child'), true)
  assert.equal(s.isProtectedChild('other'), false)
  assert.equal(s.readChildScope('missing'), undefined)
  await s.markChildScope('ordinary', false)
  assert.equal(new ConfigStore(home).readChildScope('ordinary'), false)
  await s.markChildScope('ordinary', true)
  await s.markChildScope('ordinary', false)
  assert.equal(s.readChildScope('ordinary'), true)
  await s.remember(root, key)
  assert.equal(await s.hasGrant(root, key), true)
  assert.equal(await s.hasGrant(home, key), false)
  assert.equal((await s.clearGrants(root, 1)).grantCount, 0)
  assert.equal(await s.hasGrant(root, key), false)
  await assert.rejects(s.remember(root, 'arbitrary-text'))
})
