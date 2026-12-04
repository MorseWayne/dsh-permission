import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, symlink, unlink, rename, realpath, rm } from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { linkedBundleRoots } from '../src/core/linked-roots.ts'
import { classify } from '../src/core/guard.ts'

test('protect direct linked runtime roots, refresh replaced manifests and symlinks without granting their parent', async t => {
  const temp = await mkdtemp(path.join(await realpath(tmpdir()),'dsh-linked-roots-'))
  t.after(async()=>{assert.equal(path.dirname(temp),await realpath(tmpdir())); assert.match(path.basename(temp),/^dsh-linked-roots-[a-zA-Z0-9]+$/); await rm(temp,{recursive:true,force:true})})
  const profile=path.join(temp,'profile'), ws=path.join(temp,'work'), live=path.join(ws,'team-router'), other=path.join(ws,'ordinary'), extra=path.join(ws,'extra link')
  const mods=path.join(profile,'node_modules'), manifest=path.join(profile,'package.json')
  for(const p of [mods,live,other,extra]) await mkdir(p,{recursive:true})
  const config=(deps:Record<string,string>)=>JSON.stringify({dependencies:deps})
  await writeFile(manifest,config({'team-router':'link:../work/team-router','registry-only':'^1.2.0'}))
  await symlink(live,path.join(mods,'team-router'))
  await writeFile(path.join(live,'index.ts'),'export const value = 1')
  const decide = async (tool:string,args:Record<string,unknown>)=> classify({tool,args,cwd:ws,workspaceRoot:ws,config:{scenario:'fast',trustedDirs:[]},protectedDirs:[profile],protectedWriteDirs:await linkedBundleRoots(profile)})
  const guard = (file_path:string) => decide('write',{file_path})
  assert.deepEqual(await linkedBundleRoots(profile),[live]); assert.equal((await guard('team-router/new.ts')).code,'linked_runtime_write'); assert.equal((await guard('ordinary/new.ts')).action,'allow')
  assert.equal((await decide('read',{file_path:'team-router/index.ts'})).action,'allow')
  assert.equal((await decide('grep',{path:'team-router',pattern:'value'})).action,'allow')
  assert.equal((await decide('read',{file_path:'team-router/.env'})).code,'protected_path')
  assert.equal((await decide('read',{file_path:manifest})).code,'protected_path')
  assert.equal((await decide('bash',{command:'echo changed > team-router/index.ts'})).code,'linked_runtime_write')
  assert.equal((await decide('apply_patch',{input:'*** Begin Patch\n*** Update File: ordinary/readme\n*** Move to: team-router/index.ts\n@@\n x\n*** End Patch'})).code,'linked_runtime_write')
  const tmp=path.join(profile,'new-manifest'); await writeFile(tmp,config({'team-router':'link:../work/team-router','extra':pathToFileURL(extra).href}))
  assert.equal(path.dirname(tmp),profile);assert.equal(manifest,path.join(profile,'package.json')); await rename(tmp,manifest)
  assert.deepEqual(await linkedBundleRoots(profile),[live,extra].sort()); assert.equal((await guard('extra link/new.ts')).code,'linked_runtime_write')
  // An installed symlink retargeted independently of the manifest must also
  // be protected before dispatch. Reusing a manifest signature alone is unsafe.
  const installed=path.join(mods,'team-router'); assert.equal(path.dirname(installed),mods); await unlink(installed); await symlink(other,installed)
  assert.equal((await guard('ordinary/new.ts')).code,'linked_runtime_write')

  assert.deepEqual(await linkedBundleRoots(null),[])
  const neverExpose='PRIVATE_FIXTURE_NOT_A_TOKEN'
  for(const body of [neverExpose,config({'bad':'link:missing'}),JSON.stringify({dependencies:[]}),config({'../outside':'link:../work'}),config({'remote':'file://example.invalid/not-local'}),' '.repeat(128*1024+1)]){
    await writeFile(manifest,body)
    await assert.rejects(linkedBundleRoots(profile),{message:'Linked bundle protection inventory is unavailable.'})
  }
  await assert.rejects(linkedBundleRoots(path.join(temp,'missing-profile')),{message:'Linked bundle protection inventory is unavailable.'})
})
