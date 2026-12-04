import { lstat, opendir, readlink, realpath } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import type { BigIntStats } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { GuardInput, GuardResult } from './guard-types.ts'
import { decision } from './guard-types.ts'

export const invalidPath = () => decision('deny', 'unresolved_path', 'The filesystem target could not be safely resolved.')
export const protectedPath = () => decision('deny', 'protected_path', 'This target is reserved for credentials, system files or control-plane state.')
export function inside(root: string, target: string): boolean {
  const rel = path.relative(root, target)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel))
}
// Only a demonstrated structural impossibility may deactivate the physical
// side of a rule. Link loops, permissions, resource limits and I/O are not it.
class NonresolvingPath extends Error {}

// Resolve symlinks component by component. A lexical
// normalize of `link/../x` before resolving `link` is not kernel traversal.
async function resolveParts(abs: string, depth = 0, forRule = false): Promise<string> {
  if (depth > 32 || abs.length > 8192) throw Error('path limit')
  const root = path.parse(abs).root
  const parts = abs.slice(root.length).split(path.sep).filter(Boolean)
  if (parts.length > 128) throw Error('path limit')
  let current = root
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!
    if (part === '.') continue
    if (part === '..') { current = path.dirname(current); continue }
    current = path.join(current, part)
    let info
    try { info = await lstat(current) } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      const suffix = parts.slice(i + 1)
      if (suffix.includes('..')) throw new NonresolvingPath('missing parent traversal')
      // A missing ancestor has no existing symlink children. Append the
      // already-bounded suffix without an ENOENT syscall per component.
      return path.join(current, ...suffix)
    }
    if (info.isSymbolicLink()) {
      const suffix = parts.slice(i + 1)
      if (suffix.includes('..')) throw Error('ambiguous traversal')
      let parent: string
      try { parent = await realpath(current) } catch (e) {
        // Operations may NEVER follow a dangling link. For a *restriction*
        // only, bind its future target too: a direct write there could make
        // the link live. Preserve physical traversal of its raw link text.
        if (!forRule || (e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
        const target = await readlink(current)
        parent = path.isAbsolute(target) ? target : `${path.dirname(current)}${path.sep}${target}`
      }
      return resolveParts([parent, ...suffix].join(path.sep), depth + 1, forRule)
    }
    if (i < parts.length - 1 && !info.isDirectory()) throw new NonresolvingPath('non-directory parent')
  }
  return current
}

function rawAbsolute(cwd: string, value: unknown): string {
  // This release certifies POSIX local paths only. Do not silently reinterpret
  // UNC, Windows drives, fs-provider URLs, tilde expansion, or control bytes.
  if (path.sep !== '/' || typeof value !== 'string' || !value.trim() || value.length > 4096 || /[\p{Cc}\p{Cf}\\]/u.test(value) || /^([a-z][\w+.-]*:|~|\/\/)/i.test(value)) throw Error('unsupported path')
  return path.isAbsolute(value) ? value : `${cwd}/${value}`
}
const sensitivePart = /^(?:\..*|node_modules|appdata|private[_-]?keys?(?:[._-].*)?|id_(?:rsa|dsa|ecdsa|ed25519).*|authorized_keys|known_hosts|kubeconfig|passwd|shadow|gshadow|keyrings?|wallet(?:\.dat)?|.*\.(?:env|pem|key|p12|pfx|kdbx|jks|keystore|ovpn)|auth\.json|(?:service[_-]account|application_default_credentials|client_secret).*\.json)$/i
const credentialWord = /(?:^|[._-])(?:credentials?|secrets?|tokens?|passwords?|api[_-]?keys?)(?:$|[._-])/i
export function sensitiveName(value: string): boolean { return value.split('/').some(p => p !== '.' && p !== '..' && (sensitivePart.test(p) || credentialWord.test(p))) }
const protectedSystems = ['/etc', '/dev', '/proc', '/sys', '/boot', '/run', '/usr', '/bin', '/sbin', '/lib', '/lib64', '/opt', '/var', '/root', '/System', '/Library']

// The bundle can be linked from a custom profile location. Discover its *own*
// package rather than assuming it lives under ~/.dsh. Pure module import: no
// profile reads/writes, observer registration or runtime service dependencies.
function packageDir(): string {
  let d = path.dirname(fileURLToPath(import.meta.url))
  while (path.dirname(d) !== d) { if (existsSync(path.join(d, 'package.json'))) return d; d = path.dirname(d) }
  return path.dirname(fileURLToPath(import.meta.url))
}

export type FileTarget = { abs: string; lexical: string; kind: 'file' | 'directory' | 'absent'; scope: 'workspace' | 'trusted' | 'readonly' | 'outside' }
export class PathGate {
  readonly cwd: string
  readonly root: string
  private readonly sourceCwd: string
  private readonly sourceRoot: string
  readonly trusted: { path: string; mode: 'read' | 'write' }[]
  readonly reserved: string[]
  readonly writeReserved: string[]
  private readonly scopeHash = createHash('sha256')
  private constructor(cwd: string, root: string, trusted: PathGate['trusted'], reserved: string[], writeReserved: string[], sourceCwd: string, sourceRoot: string) {
    this.cwd = cwd; this.root = root; this.trusted = trusted; this.reserved = reserved; this.writeReserved = writeReserved
    this.sourceCwd = sourceCwd; this.sourceRoot = sourceRoot
    this.scopeHash.update(JSON.stringify([cwd, root, trusted, reserved, writeReserved, sourceCwd, sourceRoot]))
  }
  fingerprint(): string { return this.scopeHash.copy().digest('hex') }
  private record(p: string, st?: BigIntStats): void {
    this.scopeHash.update(JSON.stringify([p, ...(st ? [st.dev, st.ino, st.ctimeNs, st.size].map(String) : ['absent'])]))
  }
  static async create(input: GuardInput): Promise<PathGate> {
    if (!path.isAbsolute(input.workspaceRoot) || !path.isAbsolute(input.cwd)) throw Error('missing workspace')
    const cwd = await realpath(rawAbsolute('/', input.cwd)), root = await realpath(rawAbsolute('/', input.workspaceRoot))
    if (!(await lstat(cwd)).isDirectory() || !(await lstat(root)).isDirectory()) throw Error('invalid workspace')
    const trusted = []
    if (!Array.isArray(input.config.trustedDirs) || input.config.trustedDirs.length > 64) throw Error('invalid trust list')
    for (const t of input.config.trustedDirs) {
      if (!t || !path.isAbsolute(t.path) || !['read','write'].includes(t.mode)) throw Error('invalid trust entry')
      // An alias changed since configuration must not automatically trust a new tree.
      const p = rawAbsolute('/', t.path), canon = await resolveParts(p)
      if (path.normalize(p) !== canon || canon === '/') continue
      try { if (!(await lstat(canon)).isDirectory()) continue }
      catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; if (t.mode === 'write') continue }
      trusted.push({ path: canon, mode: t.mode })
    }
    trusted.sort((a, b) => b.path.length - a.path.length || Number(a.mode === 'write') - Number(b.mode === 'write'))
    const hostDirs = input.protectedDirs ?? [], writeDirs = input.protectedWriteDirs ?? []
    for (const list of [hostDirs, writeDirs]) {
      if (!Array.isArray(list) || list.length > 64 || list.some(p => typeof p !== 'string' || !path.isAbsolute(p) || path.resolve(p) === '/')) throw Error('invalid host control directories')
    }
    const dirs = [packageDir(), ...hostDirs, process.env.DSH_HOME, process.env.DSH_PROFILE_DIR, process.env.DSH_INSTALL_DIR,
      path.dirname(process.execPath), ...((process.env.PATH ?? '').split(path.delimiter))].filter((v): v is string => !!v && path.isAbsolute(v) && v !== '/')
    const reserved = new Set(protectedSystems), writeReserved = new Set<string>()
    for (const [list, out] of [[dirs, reserved], [writeDirs, writeReserved]] as const) {
      for (const d of list) { out.add(path.resolve(d)); try { out.add(await realpath(d)) } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e } }
    }
    return new PathGate(cwd, root, trusted, [...reserved], [...writeReserved], input.cwd, path.resolve(input.workspaceRoot))
  }

  async inspect(raw: unknown, write = false, cwd = this.sourceCwd): Promise<FileTarget | GuardResult> {
    let abs: string
    try {
      const literal = rawAbsolute(cwd, raw)
      abs = await resolveParts(literal)
      for (const p of [path.resolve(literal), abs]) {
        if (p === '/' || sensitiveName(p) || this.reserved.some(d => inside(d, p))) return protectedPath()
        if (write && this.writeReserved.some(d => inside(d, p))) return decision('deny', 'linked_runtime_write', 'This directory supplies code to the active profile. Its source may be inspected, but changing live runtime code is blocked.')
      }
      let kind: FileTarget['kind'] = 'absent'
      try {
        const info = await lstat(abs, { bigint: true })
        this.record(abs, info)
        if (info.isFile() && info.nlink === 1n) kind = 'file'
        else if (info.isDirectory()) kind = 'directory'
        else return protectedPath() // Hard links and special files do not have a safe, unique name.
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
        this.record(abs)
        let parent = path.dirname(abs)
        while (true) {
          try { this.record(parent, await lstat(parent, { bigint: true })); break }
          catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT' || parent === '/') throw e; parent = path.dirname(parent) }
        }
      }
      const t = this.trusted.find(d => inside(d.path, abs))
      const scope = t ? write && t.mode === 'read' ? 'readonly' : 'trusted' : inside(this.root, abs) ? 'workspace' : 'outside'
      const spelled = path.resolve(literal)
      const lexical = inside(this.sourceRoot,spelled) ? path.join(this.root,path.relative(this.sourceRoot,spelled)) : spelled
      return { abs, lexical, scope, kind }
    } catch { return invalidPath() }
  }

  // `prefix` is a validated workspace-relative rule prefix, never raw args.
  // Capture its target to bind restrictions across symlink aliases, including
  // a nonexistent leaf below an existing linked directory.
  async resolveRuleAnchor(prefix: string): Promise<string | undefined> {
    try { return await resolveParts(path.join(this.root, prefix), 0, true) }
    catch (e) {
      if (e instanceof NonresolvingPath || (e as NodeJS.ErrnoException).code === 'ENOTDIR') return undefined
      throw e
    }
  }

  // A narrowly defined review lane: a visible, normal, single project file in
  // a neighboring repository. Never let a model authorize arbitrary $HOME or
  // system paths based on an agent-authored filename/description.
  async adjacentProject(t: FileTarget): Promise<boolean> {
    if (path.dirname(this.root) === '/' || !/\.(?:[cm]?[jt]sx?|py|rs|go|java|c|h|cc|cpp|hpp|css|html|md|rst|txt|png|jpe?g|webp)$/i.test(t.abs)) return false
    const rel = path.relative(path.dirname(this.root), t.abs).split('/')
    if (rel.length < 2 || rel[0] === '..' || rel[0] === path.basename(this.root)) return false
    const marker = path.join(path.dirname(this.root), rel[0]!, '.git')
    try { const st = await lstat(marker, { bigint: true }); this.record(marker, st); return st.isDirectory() } catch { return false }
  }

  async directoryEntries(t: FileTarget, includeHidden: boolean, recursive: boolean, options: { nativeGlob?: boolean; suffix?: string; policyBasename?:string; filePolicy?: (target:FileTarget) => Promise<GuardResult | undefined> } = {}): Promise<GuardResult> {
    const unbounded = () => decision('deny', 'unbounded_search', 'Search a specific ordinary file or a smaller, verified clean directory.')
    if (t.scope === 'outside') return unbounded()
    const todo = [t.abs], end = performance.now() + 250
    let count = 0
    const checked: FileTarget[] = []
    while (todo.length) {
      const d = todo.pop()!
      this.record(d, await lstat(d, { bigint: true }))
      for await (const child of await opendir(d)) {
        if (++count > 384 || performance.now() > end) return unbounded()
        if (!includeHidden && child.name.startsWith('.')) continue
        // The pinned glob tool appends unoverrideable exclusions for these
        // names AFTER the user pattern. grep does not: ignore files can even
        // *re-include* hidden .git/.env paths in a default rg content search.
        if (options.nativeGlob && ['.git','.svn','.hg','.bzr','.jj','.sl'].includes(child.name)) continue
        if (child.isFile() && options.suffix && !child.name.endsWith(options.suffix)) continue
        const p = path.join(d, child.name)
        // A plain `ls` of a project can show the existence of its dependency
        // directory without being permitted to descend into it or show secrets.
        if (sensitiveName(child.name) && !(child.name === 'node_modules' && child.isDirectory() && !recursive) || this.reserved.includes(p)) return protectedPath()
        if (child.isDirectory()) { if (recursive) todo.push(p) }
        else if (!child.isFile()) return unbounded()
        else {
          const st = await lstat(p, { bigint: true }); if (!st.isFile() || st.nlink !== 1n) return unbounded(); this.record(p, st)
          // Native --glob=<simple literal basename> selects this exact leaf
          // at any depth. Narrow *only rule candidates*, not the hard scan.
          if (options.filePolicy && (!options.policyBasename || child.name === options.policyBasename)) checked.push({abs:p, lexical:path.join(t.lexical, path.relative(t.abs,p)), kind:'file', scope:t.scope})
        }
      }
    }
    // Hard checks across the whole tree precede any custom decision. Only the
    // same actual candidate files admitted by traversal (never merely names
    // in an ignored directory or a suffix-pruned leaf) participate.
    let restriction: GuardResult | undefined
    if (options.filePolicy) for (const file of checked) {
      const r = await options.filePolicy(file)
      if (r?.action === 'deny') return {...r,summary:'A file rule denies this directory search. Search a permitted file directly or use a narrower literal filter.'}
      if (r?.action === 'ask' && !restriction) restriction = r
    }
    if (restriction) return restriction
    return decision('allow', 'bounded_search', 'The search is confined to checked entries without recognized sensitive names.')
  }
}
