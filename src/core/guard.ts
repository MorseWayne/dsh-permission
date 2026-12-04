import { decision, stronger } from './guard-types.ts'
import type { GuardInput, GuardResult } from './guard-types.ts'
import { invalidPath, PathGate } from './paths.ts'
import type { FileTarget } from './paths.ts'
import { shellDecision } from './shell.ts'
import { FileRules } from './guard-rules.ts'

export type { GuardInput, GuardResult, GuardConfig } from './guard-types.ts'
const unknown = () => decision('ask', 'unknown_tool', 'This tool has no verified static policy; human approval is required.')
const invalid = () => decision('deny', 'unsupported_arguments', 'The call does not have a safely classifiable argument shape.')
const unsupportedSearch = () => decision('deny', 'unbounded_search', 'Search a specific ordinary file or a smaller, verified clean directory.')

type Mutation = { raw: string; remove: boolean }
function patchPaths(text: unknown): Mutation[] | undefined {
  // Accept only a strict subset of the host grammar. In particular whitespace-
  // indented headers can be operations in add/delete mode but context in an
  // update. Refuse ambiguity rather than guessing. The host still validates
  // every hunk and the actual operation; no code or patch payload is evaluated.
  if (typeof text !== 'string' || text.length > 512 * 1024 || text.includes('\0')) return
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  if (lines.shift() !== '*** Begin Patch' || lines.pop() !== '*** End Patch') return
  const all: Mutation[] = []
  let current: 'add' | 'delete' | 'update' | undefined
  for (const line of lines) {
    const m = /^\*\*\* (Add File|Update File|Delete File|Move to): (.+)$/.exec(line)
    if (m) {
      if (m[2] !== m[2]!.trim() || /[\x00-\x1f\x7f]/.test(m[2]!) || all.length >= 64) return
      if (m[1] === 'Move to') {
        if (current !== 'update') return
        all[all.length - 1]!.remove = true
      } else current = m[1] === 'Add File' ? 'add' : m[1] === 'Delete File' ? 'delete' : 'update'
      all.push({ raw: m[2]!, remove: current === 'delete' || m[1] === 'Move to' })
    } else if (!current || /^\s*\*\*\*/u.test(line) && line !== '*** End of File' || /\r/.test(line)) return
    else if (current === 'add' && !line.startsWith('+') || current === 'delete' || current === 'update' && !/^(?:$|[-+ ]|@@(?: |$)|\*\*\* End of File$)/.test(line)) return
  }
  return all.length ? all : undefined
}

async function fileDecision(paths: PathGate, t: FileTarget, input: GuardInput, write: boolean, remove = false, single = true): Promise<GuardResult> {
  if (t.kind === 'directory') return invalidPath()
  if (t.scope === 'readonly') return decision('ask', 'read_only_trust', 'The trusted directory has no automatic write permission.')
  if (t.scope === 'outside') {
    const mode = write ? 'write' : 'read'
    if (!remove && single && t.kind === 'file' && await paths.adjacentProject(t)) return decision('review', `review_outside_${mode}`, `A single ordinary file in a neighboring project is requested for ${mode} access.`)
    return decision('ask', `outside_${mode}`, `The ${mode} target is outside the configured working bounds.`, single && !remove && t.kind === 'file')
  }
  if (!write) return decision('allow', 'scoped_read', 'The file is within the configured read boundary.')
  if (remove || input.config.scenario === 'strict' || t.scope === 'trusted' && input.config.scenario === 'balanced') {
    if (!single) return decision('ask', 'batch_mutation', 'A batch mutation needs explicit human approval in this context.')
    return decision('review', `review_${t.scope}_${remove ? 'remove' : 'write'}`, 'Review a bounded file mutation inside the configured directory.')
  }
  return decision('allow', 'scoped_write', 'The file is within the configured write boundary.')
}

async function classifyKnown(input: GuardInput, paths: PathGate): Promise<GuardResult> {
  const { args, tool } = input
  if (tool === 'bash' || tool === 'pwsh') return shellDecision(input, paths)
  const labelled = (r: GuardResult) => ({ ...r, segments: [tool] })
  if (tool === 'apply_patch') {
    const ops = patchPaths(args.input)
    if (!ops) return invalid()
    const checked: {t: FileTarget; baseline: GuardResult; remove: boolean}[] = []
    for (const op of ops) {
      const t = await paths.inspect(op.raw, true)
      if ('action' in t) return labelled(t)
      const baseline = await fileDecision(paths, t, input, true, op.remove, ops.length === 1)
      if (baseline.action === 'deny') return labelled(baseline)
      checked.push({t,baseline,remove:op.remove})
    }
    // Inspect every static target before reporting *any* configurable match.
    const rules = new FileRules(input.config, paths)
    let result = decision('allow', 'scoped_write', 'All patch targets are within the configured write boundary.')
    for (const {t, baseline, remove} of checked) {
      const r = await rules.decide(t, 'write', baseline, ops.length === 1, remove)
      result = result.action === r.action && !result.matchedRule && r.matchedRule ? r : stronger(result,r)
    }
    return labelled(result)
  }
  if (['read','read_image','edit','write','grep','glob'].includes(tool)) {
    const search = tool === 'grep' || tool === 'glob', write = tool === 'edit' || tool === 'write'
    const t = await paths.inspect(search ? args.path === undefined ? '.' : args.path : args.file_path, write)
    if ('action' in t) return t
    if (search && t.kind === 'directory') {
      // Only certify a prefix when there is no explicit `path`: native rg's
      // root is then exactly the session cwd, not a caller-provided path.
      // A slash-containing positive literal prefix anchors an rg --glob at
      // that root. No alternation, negation, escaping, class or glob in prefix.
      const filter = tool === 'glob' ? args.pattern : args.include
      const simple = typeof filter === 'string' ? /^(?:([a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)\/)?(?:\*\*\/)?\*\.([a-zA-Z0-9]+)$/.exec(filter) : null
      const policyBasename = typeof filter === 'string' && /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}$/.test(filter) ? filter : undefined
      const root = args.path === undefined && simple?.[1] ? await paths.inspect(simple[1]) : t
      if ('action' in root) return root
      if (root.kind !== 'directory') return unsupportedSearch()
      const rules = new FileRules(input.config, paths)
      return labelled(await paths.directoryEntries(root, true, true, { nativeGlob: tool === 'glob', suffix: simple ? '.' + simple[2] : undefined,
        policyBasename, filePolicy: rules.hasReadRestrictions() ? t => rules.restrictRead(t) : undefined }))
    }
    if (tool === 'glob' || search && t.kind !== 'file') return unsupportedSearch()
    const baseline = await fileDecision(paths, t, input, write)
    return labelled(await new FileRules(input.config, paths).decide(t, write ? 'write' : 'read', baseline, true, false))
  }
  if (tool === 'present') {
    if (!Array.isArray(args.files) || !args.files.length || args.files.length > 4) return invalid()
    for (const f of args.files) { const t = await paths.inspect(f?.path); if ('action' in t) return t }
    return decision('ask', 'publish_files', 'Publishing file contents requires explicit approval.')
  }
  return unknown()
}

/** Decide one local native call. No execution, state changes, LLM or DSH runtime imports. */
export async function classify(input: GuardInput): Promise<GuardResult> {
  try {
    if (!input.args || typeof input.args !== 'object' || Array.isArray(input.args) || !['balanced','multi','strict','fast'].includes(input.config.scenario)) return invalid()
    if (!['bash','pwsh','read','read_image','edit','write','grep','glob','apply_patch','present'].includes(input.tool)) return unknown()
    const paths = await PathGate.create(input)
    let result = await classifyKnown(input, paths)
    if (result.action !== 'deny' && Object.hasOwn(input.args, 'sandbox_permissions')) result = decision('ask', 'sandbox_escalation', 'The call explicitly requests a different sandbox mode.')
    return { ...result, scopeFingerprint: paths.fingerprint() }
  } catch { return invalidPath() }
}
