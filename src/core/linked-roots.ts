import { constants, type BigIntStats } from 'node:fs'
import { lstat, open, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const MAX_BYTES = 128 * 1024
const MAX_ENTRIES = 2048
const MAX_ROOTS = 48 // Leave space in the guard's 64-entry host reserve.
const unavailable = () => new Error('Linked bundle protection inventory is unavailable.')
const signature = (s: BigIntStats) => [s.dev, s.ino, s.size, s.ctimeNs, s.mtimeNs].join(':')
type Link = { name: string; target: string; file: boolean }
// Cache only the extracted direct references, not the raw profile manifest or
// resolved roots. A source symlink or installed link can change independently.
let cache: { manifest: string; signature: string; refs: Link[] } | undefined

function object(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

function extract(data: unknown, dir: string): Link[] {
  if (!object(data)) throw unavailable()
  const refs = new Map<string, Link>()
  let count = 0
  for (const field of ['dependencies','optionalDependencies','devDependencies','peerDependencies']) {
    const deps = data[field]
    if (deps === undefined) continue
    if (!object(deps)) throw unavailable()
    for (const [name, spec] of Object.entries(deps)) {
      if (++count > MAX_ENTRIES || typeof spec !== 'string') throw unavailable()
      if (!/^(?:link|file):/i.test(spec)) continue
      if (!/^(?:@[A-Za-z0-9_~-][\w.~-]*\/)?[A-Za-z0-9_~-][\w.~-]*$/.test(name) || name.length > 214) throw unavailable()
      const file = /^file:/i.test(spec), raw = spec.slice(5)
      // No network authority, environment/shell expansion, query or fragment.
      // Plain paths (including spaces) are anchored at the owning profile.
      if (!raw || raw.length > 4096 || /[\p{Cc}\\?#]/u.test(raw) || raw.startsWith('~')) throw unavailable()
      let target: string
      if (raw.startsWith('//')) {
        const url = new URL(spec)
        if (!file || url.hostname || !raw.startsWith('///')) throw unavailable()
        target = fileURLToPath(url)
      } else {
        // Non-URL percent escaping is interpreted inconsistently across package
        // managers. Refuse it rather than protect the wrong spelling.
        if (raw.includes('%') || /^[A-Za-z][\w.-]*:/.test(raw)) throw unavailable()
        // Preserve physical parent traversal across symlinks for realpath.
        target = path.isAbsolute(raw) ? raw : `${dir}${path.sep}${raw}`
      }
      refs.set(JSON.stringify([name, target]), {name, target, file})
      if (refs.size > MAX_ROOTS) throw unavailable()
    }
  }
  return [...refs.values()]
}

async function readRefs(manifest: string, dir: string, sig: string): Promise<Link[]> {
  if (cache?.manifest === manifest && cache.signature === sig) return cache.refs
  // Never follow a replacement symlink, block on a FIFO, or read more than the
  // maximum even if the file grows between metadata check and read.
  const fd = await open(manifest, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW)
  try {
    const st = await fd.stat({bigint:true})
    if (!st.isFile() || signature(st) !== sig || st.size > BigInt(MAX_BYTES)) throw unavailable()
    const bytes = Buffer.alloc(Number(st.size) + 1)
    let offset = 0
    while (offset < bytes.length) {
      const { bytesRead } = await fd.read(bytes, offset, bytes.length - offset, offset)
      if (!bytesRead) break
      offset += bytesRead
    }
    if (offset !== Number(st.size) || signature(await fd.stat({bigint:true})) !== sig) throw unavailable()
    const refs = extract(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0, offset))), dir)
    cache = { manifest, signature: sig, refs }
    return refs
  } finally { await fd.close() }
}

/** Local direct package roots only. No profile = no additional roots; a declared
 * but unreadable/inconsistent profile rejects. Callers MUST NOT convert that
 * rejection to an empty inventory. Never use model arguments as profileDir. */
export async function linkedBundleRoots(profileDir: string | null | undefined = process.env.DSH_PROFILE_DIR): Promise<string[]> {
  if (profileDir == null) return []
  try {
    if (!path.isAbsolute(profileDir) || profileDir.length > 4096) throw unavailable()
    const dir = await realpath(profileDir), manifest = path.join(dir, 'package.json')
    const mst = await lstat(manifest, {bigint:true}), sig = signature(mst)
    if (!mst.isFile() || mst.size > BigInt(MAX_BYTES)) throw unavailable()
    const roots = new Set<string>()
    const add = (p: string) => { if (p === path.parse(p).root) throw unavailable(); roots.add(p); if (roots.size > MAX_ROOTS) throw unavailable() }
    for (const {name,target,file} of await readRefs(manifest, dir, sig)) {
      const installedPath = path.join(dir,'node_modules',name)
      let installed = false
      try { await lstat(installedPath); installed = true } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }
      if (installed) {
        const p = await realpath(installedPath) // An existing but dangling link is not 'absent'.
        if (!(await stat(p)).isDirectory()) throw unavailable()
        add(p)
      }
      const declared = await realpath(target), st = await stat(declared)
      if (st.isDirectory()) add(declared)
      // file: tarball packages run from the installed package, NOT the parent
      // directory of the archive. Never trust an unresolved installed target.
      else if (!(file && st.isFile() && /\.(?:tgz|tar\.gz)$/i.test(declared) && installed)) throw unavailable()
    }
    if (await realpath(profileDir) !== dir || signature(await lstat(manifest, {bigint:true})) !== sig) throw unavailable()
    return [...roots].sort()
  } catch { throw unavailable() } // Never propagate manifest values, paths or parser excerpts.
}
