// Non-mutating. Read only the composed profile through the CLI; never print the full
// configuration (it can contain unrelated credentials). No network or Session log scan.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { join, isAbsolute } from 'node:path'

const profile = process.argv[2] || process.env.DSH_PROFILE
const install = process.env.DSH_INSTALL_DIR
if (!profile || !/^[a-z0-9_-]+$/i.test(profile) || !install || !isAbsolute(install)) {
  console.error('Run in a DSH session with DSH_INSTALL_DIR set: node scripts/check-profile.mjs <profile>')
  process.exit(2)
}
const req = createRequire(join(install, 'package.json'))
try {
  if (req('./package.json').version !== '0.2.3-alpha.3') throw Error()
  const data = execFileSync('dsh', ['--profile', profile, '--dump-config'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 16 * 1024 * 1024,
    timeout: 20000,
  })
  const doc = req('yaml').parseDocument(data, { logLevel: 'silent' })
  if (doc.errors.length) throw Error()
  let permission,
    legacyBundle = false
  function visit(v) {
    if (!v || typeof v !== 'object') return
    if (v.id === 'permission' && v.name === '@deepseek-ai/dsh-permission-presets') permission = v
    if (v.name === '@mrweicodes/dsh-permgate' && !v.disabled) legacyBundle = true
    for (const x of Object.values(v)) visit(x)
  }
  visit(doc.toJS({ maxAliasCount: 300 }))
  if (!permission || permission.disabled || !permission.config?.presets) throw Error()
  const { presets, defaultPreset } = permission.config
  const stock = {
    'read-only': ['read-only', 'ask'],
    'workspace-write': ['workspace-write', 'ask'],
    'danger-full-access': ['danger-full-access', 'never'],
  }
  const unexpected = Object.entries(presets)
    .filter(([k, v]) => {
      if (k === 'tiered-approval')
        return v.sandbox !== 'workspace-write' || v.approval !== 'ask' || v.name !== '分级审批'
      if (k === 'custom-review' && legacyBundle)
        return v.sandbox !== 'workspace-write' || v.approval !== 'ask' || v.name !== '自定义审查'
      return (
        !Object.hasOwn(stock, k) ||
        !v ||
        v.sandbox !== stock[k][0] ||
        v.approval !== stock[k][1] ||
        Object.keys(v).some((f) => f !== 'sandbox' && f !== 'approval')
      )
    })
    .map(([k]) => k)
  console.log(
    `Profile: ${profile}\nPermission presets: ${Object.keys(presets).join(', ')}\nDefault: ${defaultPreset ?? '(inferred)'}\nLegacy gateway active: ${legacyBundle ? 'yes' : 'no'}`,
  )
  if (
    unexpected.length ||
    defaultPreset === 'custom-review' ||
    (defaultPreset && !Object.hasOwn(stock, defaultPreset) && defaultPreset !== 'tiered-approval')
  ) {
    console.error(
      'STOP: changing bundles may discard a custom preset/default. Review the effective table before installation.',
    )
    process.exitCode = 1
  } else if (legacyBundle && Object.hasOwn(presets, 'tiered-approval')) {
    console.error('STOP: both permission gateways appear to be enabled.')
    process.exitCode = 1
  } else
    console.log(
      'Preset-table check passed. This does not attest gate health or check whether other sessions still use the old mode.',
    )
} catch {
  console.error('Could not verify the effective permission table; do not switch bundles automatically.')
  process.exitCode = 2
}
