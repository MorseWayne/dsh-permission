// Run after `pnpm build`: DSH_INSTALL_DIR=/path/to/@deepseek-ai/dsh node scripts/verify-offline.mjs
// Optional: DSH_TEST_TEAM_ROUTER=/path/to/built/dsh-team-router. No installation, HTTP server, or real model.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { existsSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(import.meta.url), pkgRoot = dirname(dirname(here))
const pkg = '@morsewayne/dsh-permission', tiered = 'tiered-approval', version = '0.2.3-alpha.3'
const nativeDefault = 'workspace-write', profileName = 'offline-check'
function installation() {
  if (process.env.DSH_INSTALL_DIR) return realpathSync(process.env.DSH_INSTALL_DIR)
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const bin = join(dir, 'dsh'); if (existsSync(bin)) return dirname(dirname(realpathSync(bin)))
  }
  throw Error('Set DSH_INSTALL_DIR to an installed DSH 0.2.3-alpha.3 CLI directory.')
}
async function fixture() {
  const install = installation(), manifest = JSON.parse(await readFile(join(install,'package.json'),'utf8'))
  assert.equal(manifest.name,'@deepseek-ai/dsh'); assert.equal(manifest.version,version)
  const parent = await realpath(tmpdir()), tmp = await mkdtemp(join(parent,'tiered-offline-'))
  try {
    const profile = join(tmp,'dsh-home','profiles',profileName), work = join(tmp,'workspace')
    const localManifest=JSON.parse(await readFile(join(pkgRoot,'package.json'),'utf8'))
    const bundles = ['@deepseek-ai/dsh-base', pkg], dependencies = { [pkg]: localManifest.version }
    const target = join(profile,'node_modules',pkg)
    await mkdir(target,{recursive:true}); await mkdir(work); await mkdir(join(tmp,'home'))
    for (const f of ['package.json','cordis.patch.yml','dist','locale','icon.svg']) await cp(join(pkgRoot,f),join(target,f),{recursive:true})
    const router = process.env.DSH_TEST_TEAM_ROUTER
    if (router) {
      const r = JSON.parse(await readFile(join(router,'package.json'),'utf8')); assert.equal(r.name,'dsh-team-router')
      const into = join(profile,'node_modules',r.name); await mkdir(into)
      for (const f of ['package.json','cordis.patch.yml','lib','locale','icon.svg']) await cp(join(router,f),join(into,f),{recursive:true})
      bundles.push(r.name); dependencies[r.name]=r.version
    }
    await writeFile(join(profile,'package.json'),JSON.stringify({private:true,dependencies,dsh:{profile:{bundles}}}))
    await writeFile(join(work,'demo.txt'),'offline body ran\n'); await writeFile(join(work,'.env'),'DUMMY_OFFLINE_FIXTURE=1\n')
    // Released v1 state includes real preferences and a harmless inert grant to detect migration data loss.
    const stateDir=join(tmp,'dsh-home','dsh-permission'); await mkdir(stateDir,{mode:0o700})
    await writeFile(join(stateDir,'config.json'),JSON.stringify({version:1,revision:17,
      config:{scenario:'balanced',model:null,trustedDirs:[],preferences:'existing global preference'},
      projects:[{root:work,preferences:'existing project preference',grants:['1'.repeat(64)]}]}),{mode:0o600})
    // No inherited DSH_*, credential or proxy environment. Both HOME and cwd are disposable.
    const env={PATH:process.env.PATH,HOME:join(tmp,'home'),DSH_HOME:join(tmp,'dsh-home'),DSH_INSTALL_DIR:install,DSH_TELEMETRY_DISABLED:'1',DSH_OFFLINE_ROUTER:router?'1':'0'}
    for(const phase of ['native','ptc']) {
      const disabled = ['hmr','llm-pi-ai','llm-deepseek','llm-deepseek-account','plugin-package-inventory-deepseek','session-title-llm']
      const overlays = [{insert:[{id:'offline-connection',name:'@deepseek-ai/dsh-client-connection'}]},...disabled.map(id=>({id,disabled:true})),...(phase==='ptc'?[
        {id:'tool-registry-native',disabled:true},{id:'tool-registry-ptc',disabled:false},{id:'ptc-runtime',config:{executionMode:'per-call'}}
      ]:[]),...(router?[{id:'agent-team',config:{defaultEnabled:true}}]:[])]
      // JSON is a YAML subset. Overlay changes test seams, not the permission table or the plugin's Loader entry.
      await writeFile(join(profile,'cordis.patch.yml'),JSON.stringify(overlays))
      const p=spawnSync(process.execPath,[here,'--child',phase],{cwd:work,env,encoding:'utf8',timeout:45_000,killSignal:'SIGKILL',maxBuffer:4*1024*1024})
      process.stdout.write(p.stdout??''); process.stderr.write(p.stderr??'')
      if(p.error) throw p.error; assert.equal(p.status,0,`${phase} failed (signal ${p.signal})`)
    }
    if(!router) console.log('Not exercised: optional real team-router. Set DSH_TEST_TEAM_ROUTER to its built package.')
  } finally {
    assert.equal(dirname(tmp),parent); assert.ok(basename(tmp).startsWith('tiered-offline-'))
    await rm(tmp,{recursive:true,force:true})
  }
}

async function exercise(phase) {
  // Reject direct child-mode use unless every writable boundary is inside the owned fixture.
  assert.ok(phase==='native'||phase==='ptc');assert.ok(process.env.DSH_HOME)
  const tmp=dirname(process.env.DSH_HOME); assert.equal(dirname(tmp),await realpath(tmpdir()))
  assert.ok(/^tiered-offline-[a-zA-Z0-9]+$/.test(basename(tmp))); assert.equal(await realpath(tmp),tmp)
  assert.equal(process.cwd(),join(tmp,'workspace'));assert.equal(process.env.HOME,join(tmp,'home'));assert.equal(process.env.DSH_HOME,join(tmp,'dsh-home'))
  const req=createRequire(join(installation(),'package.json'))
  const { runProfile }=req('@deepseek-ai/dsh/profile-boot'), {loadLayeredEnv}=req('@deepseek-ai/dsh-app-boot')
  // Protect the test from accidental HTTP even if a new plugin starts using fetch on boot.
  const requests=[]; globalThis.fetch=async()=>{requests.push('network');throw Error('Network is not part of this test')}
  const {ctx}=await runProfile({profile:profileName,patchFiles:[],args:[],environment:loadLayeredEnv('dsh')})
  const handles=[]
  try {
    const {ToolStep}=req('@deepseek-ai/dsh-tools/pipeline')
    const presets=ctx.permissionPresets
    const catalog=presets.catalog(), names=['read-only',nativeDefault,tiered,'danger-full-access']
    assert.deepEqual(catalog.options.map(x=>x.value),names); assert.deepEqual(catalog.defaultOptions.map(x=>x.value),names)
    assert.equal(catalog.defaultPreset,nativeDefault); assert.equal(catalog.options.find(x=>x.value===tiered).name,'分级审批')
    const endAuto=presets.registerAuto(()=>{}); assert.ok(presets.catalog().options.some(x=>x.value==='auto')); assert.ok(!presets.catalog().defaultOptions.some(x=>x.value==='auto')); await endAuto()
    const create=async (id,opts={})=>{const h=await ctx.agents.create({sessionId:id,agentOptions:{provider:'offline',model:'none'},meta:{cwd:process.cwd()},...opts});handles.push(h);return h.agent}
    const call=async(agent,name,args)=>{
      // Enclose approval audit pairs in durable turns, as the model loop would.
      const turn=1+agent.session.snapshotEvents().filter(e=>e.type==='turn/start').length; agent.session.append('turn/start',{turn})
      try {
        const batch=await ctx.tools.execute({agent,toolStep:ToolStep.capture(ctx.tools,agent),signal:AbortSignal.timeout(5000),calls:[{type:'tool-call',id:`offline-${turn}`,name,arguments:JSON.stringify(args)}]})
        assert.equal(batch.results.length,1); return batch.results[0].result
      } finally {agent.session.append('turn/end',{turn,reason:{kind:'blocked'}})}
    }
    const success=r=>assert.equal(r.isError,false,JSON.stringify(r)), denied=(r,code)=>{assert.equal(r.isError,true,JSON.stringify(r));assert.match(JSON.stringify(r),code)}
    const asks=[]; let allow=false
    ctx.on('user-questions/request',async (request,next)=>{
      const [q]=request.questions; assert.equal(q.intent.kind,'approval'); asks.push(q.detail)
      if(allow===null) return next() // deliberately no human answer provider
      return {answers:[{id:q.id,selected:[allow?q.intent.approve:q.intent.reject]}]}
    })
    if (phase==='native') {
      const root=await create('offline-root'); assert.equal(presets.current(root.session),nativeDefault)
      await ctx.settings.update('permission',{defaultPreset:tiered})
      assert.equal(presets.current((await create('new-default')).session),tiered)
      assert.equal(presets.current(root.session),nativeDefault,'changing a future default must not switch a live session')
      await ctx.settings.update('permission',{defaultPreset:nativeDefault})
      // The sentinel is dummy text in this test workspace; stock plugin behavior is unchanged.
      success(await call(root,'read',{file_path:'.env'})); presets.set(root.session,tiered)
      const good=await call(root,'read',{file_path:'demo.txt'});success(good);assert.match(JSON.stringify(good),/offline body ran/)
      success(await call(root,'write',{file_path:'result.txt',content:'accepted write'}));assert.equal(await readFile('result.txt','utf8'),'accepted write')
      denied(await call(root,'write',{file_path:'.env',content:'not dispatched'}),/protected_path/i);assert.equal(await readFile('.env','utf8'),'DUMMY_OFFLINE_FIXTURE=1\n')
      const bad=await call(root,'read',{file_path:'.env'});denied(bad,/protected_path/i);assert.doesNotMatch(JSON.stringify(bad),/DUMMY_OFFLINE_FIXTURE/)
      assert.equal(asks.length,0)
      // A bounded, existing ordinary file beside another git project is a review lane. No configured model -> human.
      const adjacent=join(dirname(process.cwd()),'neighbor');await mkdir(join(adjacent,'.git'),{recursive:true});const neighbor=join(adjacent,'notes.md');await writeFile(neighbor,'neighbor sentinel')
      denied(await call(root,'read',{file_path:neighbor}),/approval_rejected/i);assert.equal(asks.length,1)
      allow=true; const accepted=await call(root,'read',{file_path:neighbor});success(accepted);assert.match(JSON.stringify(accepted),/neighbor sentinel/);assert.equal(asks.length,2);allow=false
      // Use the same public delegation capture/append functions as the native manager, but never launch an LLM turn.
      const {appendDelegatedPolicyOverrides,captureDelegatedPolicyOverrides}=req('@deepseek-ai/dsh-subagent')
      const childOfRoot=id=>create(id,{meta:{cwd:process.cwd(),origin:'subagent',parentSession:root.id,delegationDepth:1},setup:(_ctx,agent)=>appendDelegatedPolicyOverrides(agent.session,captureDelegatedPolicyOverrides(root))})
      const child=await childOfRoot('offline-child')
      assert.notEqual(presets.current(child.session),tiered); assert.equal(ctx.approval.overrideOf(child.session),'never')
      presets.set(root.session,nativeDefault); denied(await call(child,'read',{file_path:'.env'}),/protected_path/i)
      success(await call(root,'read',{file_path:'.env'})); assert.equal(asks.length,2)
      const ordinary=await childOfRoot('ordinary-child');presets.set(root.session,tiered)
      success(await call(ordinary,'read',{file_path:'.env'}))
      console.log('PASS installed DSH Loader: catalog/default/Auto, opt-in/out, static native read, protected read, no-reviewer human reject/allow, child scope pinned')
      const {verifyClient}=await import('./verify-offline-client.mjs')
      const {verifySettings}=await import('./verify-offline-settings.mjs')
      const controls={call:(name,args)=>call(root,name,args),answer:choice=>{allow=choice},questionCount:()=>asks.length,
        lastQuestion:()=>asks.at(-1),LlmAdapter:req('@deepseek-ai/dsh-llm').LlmAdapter}
      await verifyClient(req,createRequire(join(process.env.DSH_HOME,'profiles',profileName,'package.json')),pkg,createClient=>verifySettings(ctx,root,tiered,createClient,controls))
      if(process.env.DSH_OFFLINE_ROUTER==='1') {
        presets.set(root.session,tiered)
        const {verifyTeam}=await import('./verify-offline-router.mjs')
        await verifyTeam(ctx,req,root,call,choice=>{allow=choice})
      }
    } else {
      // Read the same JSONL from a fresh DSH process: parent is deliberately not resumed.
      const h=await ctx.agents.resume({resumeSessionId:'offline-child',agentOptions:{provider:'offline',model:'none'}}); handles.push(h)
      const child=h.agent
      const {checkRestoredRules}=await import('./verify-offline-rules.mjs');await checkRestoredRules(ctx,child.id)
      assert.deepEqual(ToolStep.capture(ctx.tools,child).declarations.map(x=>x.name),['run_code'])
      const run=code=>call(child,'run_code',{description:'Check isolated fixture',code})
      const good=await run('inspect(await tools.read({"file_path":"demo.txt"}))');success(good);assert.match(JSON.stringify(good),/offline body ran/)
      const bad=await run('inspect(await tools.read({"file_path":".env"}))');assert.match(JSON.stringify(bad),/protected_path/i);assert.doesNotMatch(JSON.stringify(bad),/DUMMY_OFFLINE_FIXTURE/)
      // The root's one-shot write and its JS identity are long gone. The restored child's
      // native approval policy is still never; its ordinary-file write must now hit the saved rule.
      const inheritedRule=await run('inspect(await tools.write({"file_path":"deploy/foo","content":"must not run after restart"}))')
      assert.match(JSON.stringify(inheritedRule),/approval_rejected/i);assert.equal(await readFile('deploy/foo','utf8'),'authorized release payload')
      const opaque=await run('inspect(42)');denied(opaque,/approval_rejected/i);assert.equal(asks.length,0)
      const plain=await ctx.agents.resume({resumeSessionId:'ordinary-child',agentOptions:{provider:'offline',model:'none'}});handles.push(plain)
      assert.equal(ctx.approval.overrideOf(plain.agent.session),'never')
      const unaffected=await call(plain.agent,'run_code',{description:'Read dummy fixture in original mode',code:'inspect(await tools.read({"file_path":".env"}))'})
      success(unaffected);assert.match(JSON.stringify(unaffected),/DUMMY_OFFLINE_FIXTURE/)
      console.log('PASS fresh-process JSONL restore without resident parent: protected and ordinary children keep distinct scope; per-call PTC safe binding, protected nested read, opaque program fail-closed')
    }
    assert.deepEqual(requests,[],'fixture attempted network fetch')
  } finally {
    for(const h of handles.reverse()) await h.dispose()
    await ctx.fiber.dispose()
  }
}
if(process.argv[2]==='--child') await exercise(process.argv[3]); else await fixture()
