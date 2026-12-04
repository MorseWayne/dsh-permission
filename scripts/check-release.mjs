import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const name = '@morsewayne/dsh-permission'
const publicFiles = [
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
].sort()

export function releaseChannel(tag, manifest) {
  assert.equal(manifest.name, name, 'Unexpected npm package')
  assert.equal(manifest.publishConfig?.access, 'public', 'Expected public npm access')
  assert.equal(manifest.publishConfig?.registry, 'https://registry.npmjs.org/', 'Unexpected registry')
  assert.equal(tag, `v${manifest.version}`, 'Git tag must equal v + package version')
  // Only exact SemVer versions; no build metadata (npm does not publish it as a separate version).
  const version =
    /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?$/.exec(
      manifest.version,
    )
  assert.ok(version && version[0] === manifest.version, 'Invalid release version')
  assert.ok(!version[1]?.split('.').some((id) => /^0\d+$/.test(id)), 'Invalid numeric prerelease identifier')
  return version[1] ? 'next' : 'latest'
}

export function checkPack(report, version) {
  assert.ok(Array.isArray(report) && report.length === 1, 'Expected exactly one package')
  const [pkg] = report
  assert.equal(pkg.name, name)
  assert.equal(pkg.version, version)
  assert.deepEqual(
    pkg.files.map((f) => f.path).sort(),
    publicFiles,
    'Unexpected or missing public package files',
  )
  assert.ok(
    pkg.files.every((f) => f.size > 0),
    'Empty package file',
  )
}

if (import.meta.main) {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const [, , tag, report] = process.argv
  const channel = releaseChannel(tag, manifest)
  if (report) checkPack(JSON.parse(readFileSync(report, 'utf8')), manifest.version)
  console.log(channel)
}
