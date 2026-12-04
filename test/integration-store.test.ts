import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { promisify } from 'node:util'
import { ConfigStore } from '../src/adapter/dsh/store.ts'

async function fixture(t: TestContext) {
  const parent = await realpath(tmpdir()), dir = await mkdtemp(join(parent, 'tiered-store-'))
  t.after(async () => {
    assert.equal(dirname(dir), parent)
    assert.ok(basename(dir).startsWith('tiered-store-'))
    await rm(dir, { recursive: true, force: true })
  })
  const root = join(dir, 'work'); await mkdir(root)
  const store = new ConfigStore(dir), file = join(store.dir, 'config.json')
  return { dir, root, store, file }
}

test('independent stores preserve project settings, exact grants, and stale-write protection across reopen', async t => {
  const { dir, root, store, file } = await fixture(t)
  const alias = join(dir, 'work-alias'); await symlink(root, alias, 'dir')
  const a = await store.load(root), b = new ConfigStore(dir)
  const updated = await store.save(alias, a.revision, { ...a.config, preferences: 'global' }, 'project')
  const original = await readFile(file)
  await assert.rejects(b.save(root, a.revision, a.config, null), { status: 409 })
  assert.deepEqual(await readFile(file), original)
  assert.deepEqual(await b.load(root), updated)
  assert.equal((await b.effective(root)).preferences, 'project')
  const other = join(dir, 'other'); await mkdir(other)
  assert.equal((await b.effective(other)).preferences, 'global')
  const digest = 'a'.repeat(64); await store.remember(root, digest)
  assert.ok(await b.hasGrant(alias, digest)); assert.equal(await b.hasGrant(other, digest), false)
  await b.clearGrants(alias, (await b.load(root)).revision)
  assert.equal(await store.hasGrant(root, digest), false)
  assert.deepEqual(await readdir(store.dir), ['config.json'])
  if (process.platform !== 'win32') {
    assert.equal((await lstat(store.dir)).mode & 0o777, 0o700)
    assert.equal((await lstat(file)).mode & 0o777, 0o600)
  }
})

test('malformed or insecure existing JSON fails closed and remains untouched', async t => {
  const { root, store, file } = await fixture(t)
  const { config } = await store.load(root)
  await mkdir(store.dir, { mode: 0o700 }); await writeFile(file, '{', { mode: 0o600 })
  await assert.rejects(store.effective(root), { status: 503 })
  await assert.rejects(store.save(root, 0, config, null), { status: 503 })
  assert.equal(await readFile(file, 'utf8'), '{')
  assert.deepEqual(await readdir(store.dir), ['config.json'])
  if (process.platform === 'win32') return
  const data = JSON.stringify({ version: 1, revision: 0, config, projects: [] })
  await writeFile(file, data); await chmod(file, 0o644)
  await assert.rejects(store.load(root), { status: 503 }); assert.equal(await readFile(file, 'utf8'), data)
})

test('independent processes writing the same revision have exactly one winner and leave no lock', async t => {
  const { dir, root, store } = await fixture(t)
  const url = new URL('../src/adapter/dsh/store.ts', import.meta.url).href
  const program = `import { ConfigStore } from ${JSON.stringify(url)};
    const [home,root,label]=process.argv.slice(1),s=new ConfigStore(home), {config}=await s.load(root);
    try {await s.save(root,0,config,label);console.log('saved')}
    catch(e){if(e.status!==409) throw e;console.log('conflict')}`
  const run = promisify(execFile)
  const results = await Promise.all(['one','two'].map(label=>run(process.execPath,['--experimental-transform-types','--input-type=module','-e',program,dir,root,label],{timeout:5000})))
  assert.deepEqual(results.map(r=>r.stdout.trim()).sort(), ['conflict','saved'])
  const view=await store.load(root);assert.equal(view.revision,1);assert.ok(['one','two'].includes(view.projectPreferences!))
  assert.deepEqual(await readdir(store.dir),['config.json'])
})

test('store refuses a linked config and does not replace or modify its referent', async t => {
  const { dir, root, store, file } = await fixture(t)
  const { config } = await store.load(root)
  await mkdir(store.dir, { mode: 0o700 }); const ref = join(dir, 'other.json')
  const original = JSON.stringify({ version: 1, revision: 0, config, projects: [] })
  await writeFile(ref, original, { mode: 0o600 }); await symlink(ref, file)
  await assert.rejects(store.load(root), { status: 503 })
  await assert.rejects(store.save(root, 0, config, null), { status: 503 })
  assert.ok((await lstat(file)).isSymbolicLink()); assert.equal(await readFile(ref, 'utf8'), original)
})
