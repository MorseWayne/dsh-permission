import path from 'node:path'
import { access, realpath } from 'node:fs/promises'
import { constants } from 'node:fs'
import { decomposeCommand, isDestructiveSegment } from './vendor/permgate.mjs'
import { PathGate, protectedPath, sensitiveName } from './paths.ts'
import type { GuardInput, GuardResult } from './guard-types.ts'
import { decision, stronger } from './guard-types.ts'
import { FileRules } from './guard-rules.ts'

const opaque = () => decision('ask', 'opaque_shell', 'The command has unbounded effects; explicit human approval is required.')
const destructive = () => decision('deny', 'dangerous_shell', 'A destructive, privileged, or remote execution operation was identified.')
const safe = () => decision('allow', 'literal_shell', 'Every segment is a bounded local operation.')
const builtins = new Set(['pwd', 'true', 'false', 'echo'])
const external = new Set(['cat', 'wc', 'ls', 'git'])

async function standardExecutable(name: string): Promise<boolean> {
  if (['BASH_ENV','ENV','LD_PRELOAD','LD_AUDIT','LD_LIBRARY_PATH','SHELLOPTS','BASHOPTS'].some(k => process.env[k]) || Object.keys(process.env).some(k => k.startsWith('BASH_FUNC_') || k.startsWith('DYLD_'))) return false
  if (builtins.has(name)) return true
  // No arbitrary absolute paths, local shims, or cwd-dependent PATH entries.
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!path.isAbsolute(dir)) return false
    const executable = path.join(dir, name)
    try {
      await access(executable, constants.X_OK)
      return ['/bin/' + name, '/usr/bin/' + name].includes(await realpath(executable))
    } catch (e) { if (!['ENOENT','EACCES','ENOTDIR'].includes((e as NodeJS.ErrnoException).code ?? '')) return false }
  }
  return false
}

export async function shellDecision(input: GuardInput, paths: PathGate): Promise<GuardResult> {
  const source = input.args.command
  if (typeof source !== 'string' || !source.trim() || source.length > 8192 || source.includes('\0')) return opaque()
  const dialect = input.tool === 'pwsh' ? 'pwsh' : 'bash'
  const parsed = decomposeCommand(source, dialect)
  if (!parsed.ok || parsed.segments.length > 16) return opaque()
  const wd = await paths.inspect(input.args.workdir === undefined ? '.' : input.args.workdir)
  if ('action' in wd) return wd
  const carriers = new Set(['cat','wc','ls','head','tail','less','more','cp','mv','install','tee','sed','awk','grep','rg'])
  const fetch = parsed.segments.some(s => ['curl','wget'].includes(path.basename(s.words[0] ?? '')))
  if (fetch && parsed.segments.some(s => ['sh','bash','zsh','python','python3','node','eval'].includes(path.basename(s.words[0] ?? '')))) return destructive()

  // Positive identification of risk is independent of the auto-allow grammar.
  // Inspect *every* parsed segment (never stop after the first unknown one).
  for (const s of parsed.segments) {
    if (isDestructiveSegment(s.words, dialect)) return destructive()
    if ([...s.words, ...s.writeTargets, ...s.readTargets].some(w => sensitiveName(w.split('=').at(-1)!))) return protectedPath()
    const [exe, op] = s.words
    if (['printenv','env','set','export','declare'].includes(exe ?? '') && (!op || op === '-p' || op === '-x' || exe === 'printenv') || /\$(?:\{)?[A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY|CREDENTIAL)[A-Z0-9_]*/.test(s.text)) return protectedPath()
    const operands = carriers.has(path.basename(exe ?? '')) ? s.words.slice(1).filter(w => !w.startsWith('-') && /^[a-zA-Z0-9_./ -]+$/.test(w)) : []
    if (operands.length + s.writeTargets.length + s.readTargets.length > 32) return opaque()
    for (const t of [...s.writeTargets, ...s.readTargets, ...operands]) {
      const checked = await paths.inspect(t, s.writeTargets.includes(t), wd.abs)
      if ('action' in checked) return checked
    }
    if (['sudo','su','doas','pkexec','ssh','scp','sftp','rsync'].includes(path.basename(exe ?? '')) ||
      (exe === 'git' && ['push','reset','clean'].includes(op ?? ''))) return destructive()
  }

  // The lexer supports a much bigger language than the proven fast path.
  // The allow grammar deliberately has NO quoting, expansion, redirection,
  // subshell, comment, backgrounding, glob, continuation, or pipe semantics.
  // Validate the *raw* grammar as well as the parsed result: parsing away a
  // token can never accidentally turn an opaque command into a safe one.
  const literal = /^[A-Za-z0-9_./+-]+(?:[ \t]+[A-Za-z0-9_./+-]+)*$/
  if (dialect !== 'bash' || input.args.run_in_background === true || /[^\x20-\x7e\t]/.test(source)) return opaque()
  const raw = source.split('&&').map(s => s.trim())
  if (raw.length !== parsed.segments.length || !raw.every(s => literal.test(s))) return opaque()
  if (wd.kind !== 'directory' || wd.scope === 'outside' || !await standardExecutable('bash')) return opaque()
  const labels: string[] = []
  let result = safe()
  let rules: FileRules | undefined
  for (const [i, s] of parsed.segments.entries()) {
    if (s.opaque || s.dynamic || s.readTargets.length || s.writeTargets.length || s.op !== (i ? '&&' : 'start')) return opaque()
    const [name, ...args] = s.words
    if (!name || s.words.join(' ') !== raw[i]!.split(/[ \t]+/).join(' ') || (!builtins.has(name) && !external.has(name)) || !await standardExecutable(name)) return opaque()
    labels.push(name)
    if (name === 'echo') continue // literal argv only
    if (name === 'pwd' || name === 'true' || name === 'false') { if (args.length) return opaque(); continue }
    if (name === 'git') {
      if (args.length === 1 && args[0] === '--version') continue
      // No git status/diff/log blanket rules: fsmonitor, filters, signature
      // verification or partial-clone fetch may run subprocesses. These two
      // discovery queries neither materialize objects nor inspect worktree data.
      if (args.length !== 2 || args[0] !== 'rev-parse' || !['--show-toplevel','--is-inside-work-tree'].includes(args[1]!) ||
        Object.keys(process.env).some(k => k.startsWith('GIT_') && k !== 'GIT_PAGER')) return opaque()
      continue
    }
    if (name === 'ls') {
      const flag = args[0]?.startsWith('-') ? args.shift()! : ''
      if (!['','-l','-a','-la','-al','-1','-d'].includes(flag) || args.length > 1 || args[0]?.startsWith('-')) return opaque()
      const t = await paths.inspect(args[0] ?? '.', false, wd.abs)
      if ('action' in t) return t
      if (t.scope === 'outside') return opaque()
      if (t.kind === 'directory' && flag !== '-d') {
        result = stronger(result, await paths.directoryEntries(t, flag.includes('a'), false))
        if (result.action === 'deny') return result
      }
      continue
    }
    if (name === 'wc' && ['-l', '-c', '-w'].includes(args[0] ?? '')) args.shift()
    if (args.length !== 1 || args[0]!.startsWith('-')) return opaque()
    const t = await paths.inspect(args[0], false, wd.lexical)
    if ('action' in t) return t
    if (t.kind !== 'file') return opaque()
    rules ??= new FileRules(input.config, paths)
    const restriction = await rules.restrictRead(t)
    if (restriction?.action === 'deny') return restriction
    if (restriction) result = stronger(result, restriction)
    if (t.scope === 'outside') {
      const gray = raw.length === 1 && await paths.adjacentProject(t)
      result = stronger(result, gray ? decision('review', 'review_shell_read', 'Read one ordinary file in a neighboring project with a bounded command.') : opaque())
    }
  }
  if (input.config.scenario !== 'fast' && labels.length > 2 && result.action === 'allow') return opaque()
  return { ...result, segments: labels }
}
