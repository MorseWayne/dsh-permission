import { constants as fs, lstatSync, closeSync, openSync, fstatSync } from 'node:fs'
import { lstat, mkdir, open, realpath, rename, stat, unlink } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { isAbsolute, join, normalize, parse } from 'node:path'
import {
  defaultPolicy,
  exact,
  invalid,
  object,
  parsePolicy,
  preference,
  SettingsError,
  type Policy,
} from '../../shared/config.ts'

interface Project {
  root: string
  preferences: string | null
  grants: string[]
}
interface State {
  version: 1
  revision: number
  config: Policy
  projects: Project[]
}
const blank = (): State => ({ version: 1, revision: 0, config: defaultPolicy(), projects: [] })
const MAX_BYTES = 2 * 1024 * 1024
const digest = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s)
const missing = (e: unknown, code = 'ENOENT') => (e as NodeJS.ErrnoException)?.code === code
function readState(v: unknown): State {
  if (
    !object(v) ||
    !exact(v, ['version', 'revision', 'config', 'projects']) ||
    v.version !== 1 ||
    !Number.isSafeInteger(v.revision) ||
    Number(v.revision) < 0 ||
    !Array.isArray(v.projects) ||
    v.projects.length > 256
  )
    return invalid()
  const projects = v.projects.map((p) => {
    if (
      !object(p) ||
      !exact(p, ['root', 'preferences', 'grants']) ||
      typeof p.root !== 'string' ||
      !isAbsolute(p.root) ||
      normalize(p.root) !== p.root ||
      p.root.length > 4096 ||
      !Array.isArray(p.grants) ||
      p.grants.length > 128 ||
      !p.grants.every(digest)
    )
      return invalid()
    return {
      root: p.root,
      preferences: p.preferences === null ? null : preference(p.preferences),
      grants: p.grants as string[],
    }
  })
  if (new Set(projects.map((p) => p.root)).size !== projects.length) return invalid()
  const config = parsePolicy(v.config)
  for (const d of config.trustedDirs)
    if (!isAbsolute(d.path) || normalize(d.path) !== d.path || parse(d.path).root === d.path) return invalid()
  return { version: 1, revision: Number(v.revision), config, projects }
}
function privateNode(st: { mode: number; uid: number }, kind: 'file' | 'dir') {
  if (
    (st.mode & fs.S_IFMT) !== (kind === 'dir' ? fs.S_IFDIR : fs.S_IFREG) ||
    (typeof process.getuid === 'function' && (st.uid !== process.getuid() || (st.mode & 0o077) !== 0))
  )
    throw new SettingsError('权限配置的所有者、类型或读写权限不安全，请检查后重试。', 503)
}
async function canonicalRoot(root: string) {
  if (!isAbsolute(root)) return invalid()
  const resolved = await realpath(root)
  if (!(await stat(resolved)).isDirectory()) return invalid()
  return resolved
}
async function normalizeTrusted(config: Policy) {
  const roots = new Set<string>()
  for (const d of config.trustedDirs) {
    try {
      d.path = await canonicalRoot(d.path)
    } catch {
      throw new SettingsError('受信任目录必须是已存在的绝对目录。')
    }
    if (d.path === parse(d.path).root || roots.has(d.path))
      throw new SettingsError('不能信任整个文件系统，也不能重复添加同一目录。')
    roots.add(d.path)
  }
}
function project(s: State, root: string): Project {
  let p = s.projects.find((p) => p.root === root)
  if (!p) {
    if (s.projects.length >= 256) throw new SettingsError('项目数量已达上限。')
    p = { root, preferences: null, grants: [] }
    s.projects.push(p)
  }
  return p
}
export class ConfigStore {
  readonly dir: string
  #queue = Promise.resolve()
  constructor(home: string = process.env.DSH_HOME || join(homedir(), '.dsh')) {
    if (!isAbsolute(home)) throw new Error('DSH_HOME must be absolute')
    this.dir = join(home, 'dsh-permission')
  }
  private async directory(create: boolean) {
    if (create) {
      await mkdir(this.dir, { mode: 0o700 }).catch((e) => {
        if (!missing(e, 'EEXIST')) throw e
      })
    }
    privateNode(await lstat(this.dir), 'dir')
  }
  private async read(): Promise<State> {
    try {
      await this.directory(false)
      const h = await open(join(this.dir, 'config.json'), fs.O_RDONLY | fs.O_NOFOLLOW | fs.O_NONBLOCK)
      try {
        const st = await h.stat()
        privateNode(st, 'file')
        if (st.size > MAX_BYTES) return invalid()
        return readState(JSON.parse(await h.readFile('utf8')))
      } finally {
        await h.close()
      }
    } catch (e) {
      if (missing(e)) return blank()
      throw new SettingsError('无法安全读取分级审批配置，已停止使用该配置。', 503)
    }
  }
  private change(f: (s: State) => void | Promise<void>) {
    const write = async () => {
      await this.directory(true)
      const lock = join(this.dir, 'config.lock')
      const lh = await open(lock, 'wx', 0o600).catch((e) => {
        if (missing(e, 'EEXIST')) throw new SettingsError('配置正在被其他进程写入，请稍后重试。', 409)
        throw e
      })
      const tmp = join(this.dir, `config.${randomUUID()}.tmp`)
      try {
        const state = await this.read()
        await f(state)
        state.revision++
        readState(state)
        const json = JSON.stringify(state, null, 2) + '\n'
        if (Buffer.byteLength(json) > MAX_BYTES) throw new SettingsError('配置已达容量上限。')
        const out = await open(tmp, 'wx', 0o600)
        try {
          await out.writeFile(json)
          await out.sync()
        } finally {
          await out.close()
        }
        await rename(tmp, join(this.dir, 'config.json'))
        return state
      } finally {
        await unlink(tmp).catch((e) => {
          if (!missing(e)) throw e
        })
        await lh.close()
        await unlink(lock)
      }
    }
    const result = this.#queue.then(write)
    this.#queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
  private view(s: State, root: string | null) {
    const p = s.projects.find((p) => p.root === root)
    return {
      revision: s.revision,
      config: s.config,
      projectRoot: root,
      projectPreferences: p?.preferences ?? null,
      grantCount: p?.grants.length ?? 0,
    }
  }
  async load(root: string | null) {
    return this.view(await this.read(), root === null ? null : await canonicalRoot(root))
  }
  async effective(root: string) {
    const v = await this.load(root)
    return { ...v.config, preferences: v.projectPreferences ?? v.config.preferences }
  }
  async save(root: string | null, revision: number, value: unknown, override: unknown) {
    const config = parsePolicy(value)
    await normalizeTrusted(config)
    const canonical = root === null ? null : await canonicalRoot(root)
    const pref = override === null ? null : preference(override)
    if (canonical === null && pref !== null) throw new SettingsError('当前没有可保存项目偏好的会话。')
    const s = await this.change((s) => {
      this.checkRevision(s, revision)
      s.config = config
      if (canonical !== null && (pref !== null || s.projects.some((p) => p.root === canonical)))
        project(s, canonical).preferences = pref
    })
    return this.view(s, canonical)
  }
  private checkRevision(s: State, revision: number) {
    if (s.revision !== revision) throw new SettingsError('设置已在另一处更改，请重新载入后再保存。', 409)
  }
  async hasGrant(root: string, key: string) {
    if (!digest(key)) return false
    const real = await canonicalRoot(root)
    return (await this.read()).projects.find((p) => p.root === real)?.grants.includes(key) ?? false
  }
  async remember(root: string, key: string) {
    if (!digest(key)) return invalid()
    const real = await canonicalRoot(root)
    await this.change((s) => {
      const p = project(s, real)
      p.grants = [...p.grants.filter((k) => k !== key).slice(-127), key]
    })
  }
  async clearGrants(root: string, revision: number) {
    const real = await canonicalRoot(root)
    const s = await this.change((s) => {
      this.checkRevision(s, revision)
      const p = s.projects.find((p) => p.root === real)
      if (p) p.grants = []
    })
    return this.view(s, real)
  }
  private marker(id: string) {
    if (typeof id !== 'string' || id.length === 0 || id.length > 1024) return invalid()
    return join(this.dir, 'children', createHash('sha256').update(id).digest('hex'))
  }
  private markerExists(file: string) {
    try {
      privateNode(lstatSync(this.dir), 'dir')
      privateNode(lstatSync(join(this.dir, 'children')), 'dir')
      const fd = openSync(file, fs.O_RDONLY | fs.O_NOFOLLOW | fs.O_NONBLOCK)
      try {
        privateNode(fstatSync(fd), 'file')
        return true
      } finally {
        closeSync(fd)
      }
    } catch (e) {
      if (missing(e)) return false
      throw e
    }
  }
  readChildScope(id: string): boolean | undefined {
    const base = this.marker(id)
    if (this.markerExists(base)) return true
    if (this.markerExists(base + '.ordinary')) return false
    return undefined
  }
  isProtectedChild(id: string) {
    return this.readChildScope(id) === true
  }
  markProtectedChild(id: string) {
    return this.markChildScope(id, true)
  }
  async markChildScope(id: string, active: boolean) {
    const file = this.marker(id) + (active ? '' : '.ordinary')
    await this.directory(true)
    const dir = join(this.dir, 'children')
    await mkdir(dir, { mode: 0o700 }).catch((e) => {
      if (!missing(e, 'EEXIST')) throw e
    })
    privateNode(await lstat(dir), 'dir')
    if (this.readChildScope(id) === true || this.markerExists(file)) return
    const h = await open(file, 'wx', 0o600).catch((e) => {
      if (missing(e, 'EEXIST') && this.markerExists(file)) return null
      throw e
    })
    if (h) {
      try {
        await h.sync()
      } finally {
        await h.close()
      }
    }
  }
}
