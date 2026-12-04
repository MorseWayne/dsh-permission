import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { checkPack, releaseChannel } from '../scripts/check-release.mjs'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

test('only exact release tags publish; prereleases never become latest', () => {
  const channel = (version: string, tag = `v${version}`) => releaseChannel(tag, { ...manifest, version })
  assert.equal(channel('0.2.0'), 'latest')
  assert.equal(channel('1.2.0-rc.1'), 'next')
  for (const v of ['01.2.0', '0.2', '0.2.0-rc.01', '1.2.3+sha', 'latest', '1.2.3\n'])
    assert.throws(() => channel(v))
  assert.throws(() => channel('0.2.0', 'v0.2.1'))
  assert.throws(() => releaseChannel('v0.2.0', { ...manifest, name: 'another-package' }))
})

test('only the checked distribution is public, with no credentials, sources or missing modules', () => {
  const files = [
    'LICENSE',
    'README.md',
    'THIRD-PARTY-NOTICES.md',
    'cordis.patch.yml',
    'dist/client.js',
    'dist/index.js',
    'icon.svg',
    'locale/en.json',
    'locale/zh.json',
    'package.json',
  ].map((path) => ({ path, size: 32 }))
  const pkg = { name: manifest.name, version: manifest.version, files }
  checkPack([pkg], manifest.version)
  for (const invalid of [
    [],
    [pkg, pkg],
    [{ ...pkg, files: files.slice(1) }],
    [{ ...pkg, files: [...files, { path: '.npmrc', size: 1 }] }],
  ])
    assert.throws(() => checkPack(invalid, manifest.version))
})
