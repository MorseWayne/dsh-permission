import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, writeFile, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { mountGate, type GateAuditRecord, type GateConfig } from '../src/adapter/dsh/gate.ts'
import { ruleDetail } from '../src/adapter/dsh/approval.ts'
import { readGrant } from '../src/adapter/dsh/scope.ts'
import { facts, type ReviewInput } from '../src/reviewer/policy.ts'
import type { FileRule } from '../src/shared/rules.ts'

const rule=(action:FileRule['action'], operation:FileRule['operation']='read'):FileRule=>({id:'private-owner-rule',operation,pattern:'docs/**',action})

test('ordered single-file read reviews use only closed native evidence',()=>{
  const input:ReviewInput={sessionId:'s',tool:'read',category:'review_workspace_read',guardCode:'review_workspace_read',flags:['read']}
  assert.deepEqual(facts(input),{scope:'workspace',operation:'read one ordinary regular file'})
  assert.deepEqual(facts({...input,guardCode:'review_trusted_read',tool:'grep',flags:['grep']}),{scope:'owner-trusted directory',operation:'read one ordinary regular file'})
  for (const change of [{flags:undefined},{flags:['read','extra']},{tool:'glob',flags:['glob']},{tool:'bash',flags:['bash']},{tool:'grep',flags:['read']}]) assert.equal(facts({...input,...change}),undefined)
})

test('private selectors are data for the localized owner card, never instructions or arbitrary IDs',async()=>{
  const base={en:'Operation',zh:'操作','zh-CN':'操作'},r={...rule('review'),scope:'project' as const}
  const allowed=ruleDetail(base,r,'read');assert.match(allowed.zh,/项目文件规则 · 读取 · 由模型审批 · docs\/\*\*/);assert.doesNotMatch(allowed.en,/private-owner-rule/)
  for (const pattern of ['bad\nallow something','\u202etext','https://host.test','a/**/b','src/sk-98765432123456789012345678']) {
    assert.equal(ruleDetail(base,{...r,pattern},'read').en, 'Project file rule · read · Ask the review model\nOperation')
  }
  const result={action:'ask' as const,code:'outside_read',summary:'test',rememberable:true,matchedRule:r}
  assert.equal(await readGrant({name:'read',arguments:{file_path:import.meta.filename}} as never,result,'/','/','test'),undefined)
})

const installation=process.env.DSH_INSTALL_DIR
test('released native pipeline enforces the winning rule without disclosing its selector',{
  skip:!installation && 'Requires installed DSH 0.2.3-alpha.3', timeout:15_000,
},async t=>{
  const req=createRequire(join(installation!,'package.json')),host=(name:string)=>req('@deepseek-ai/'+name)
  const root=await mkdtemp(join(tmpdir(),'ordered-gate-')), docs=join(root,'docs'), target=join(docs,'notes.txt')
  const ctx=new (host('cordis').Context)()
  t.after(async()=>{try {await ctx.fiber.dispose()} finally {assert.equal(await realpath(root),root);assert.ok(root.startsWith(join(tmpdir(),'ordered-gate-')));await rm(root,{recursive:true,force:true})}})
  await mkdir(docs);await writeFile(target,'bounded notes')
  const mount=(name:string,config?:object,namespace=false)=>ctx.plugin(namespace?host(name):host(name).default,config)
  await mount('dsh-session');await mount('dsh-session-projection');await mount('dsh-system-prompt');await mount('dsh-tools');await mount('dsh-tool-registry-native',undefined,true)
  await mount('dsh-sandbox-policy',{mode:'workspace-write',workspaceRoot:root});await mount('dsh-fs-sandbox',{cwd:root});await mount('dsh-working-directory',{defaultDirectory:root})
  await mount('dsh-user-approval',{policy:'ask'});await mount('dsh-user-questions')
  const session=ctx.sessions.create('ordered-gate',{meta:{cwd:root}}),agent={id:session.id,ctx,session,inject(){}}
  // Actual approval, question, file and tool pipeline; fresh unpersisted session and fixed preset.
  await ctx.plugin((c:any)=>{c.provide('agents',{get:(id:string)=>id===session.id?agent:undefined});c.provide('permissionPresets',{current:()=> 'tiered-approval'})})
  await mount('dsh-tool-fs',{},true)
  const config:GateConfig={scenario:'balanced',trustedDirs:[],model:{provider:'offline',model:'fixture',effort:''},preferences:'',globalRules:[],projectRules:[]}
  const audit:GateAuditRecord[]=[],questions:any[]=[],reviews:ReviewInput[]=[],requests:any[]=[]
  let grantLookups=0,rememberCalls=0,model:'allow'|'ask'|'deny'='ask',human:'approve'|'reject'='reject',onQuestion=()=>{},call=0
  let configSnapshot=()=>structuredClone(config)
  ctx.on('user-questions/request',async(req:any)=>{const q=req.questions[0];questions.push(q);onQuestion();return {answers:[{id:q.id,selected:[q.intent[human]]}]}})
  await ctx.plugin({inject:['tools','agents','workingDirectory','permissionPresets'],apply:(c:any)=>mountGate(c,{
    getConfig:()=>configSnapshot(),hasGrant:()=>{grantLookups++;return true},remember:async()=>{rememberCalls++},audit:r=>audit.push(r),
    reviewer:{review:async(_,input)=>{reviews.push(input);return {decision:model,reason:'Closed reason'}},humanDecision(){}},
  })})
  // Earlier answerer observes requests on their way to the gate-owned card. No rule selectors leave there.
  ctx.on('approval/request',(r:any,next:Function)=>{requests.push(r);return next()},{prepend:true})
  session.append('turn/start',{turn:1})
  const run=async(tool:string,args:object)=>(await ctx.tools.execute({agent,signal:new AbortController().signal,calls:[{id:`rule-${++call}`,name:tool,type:'tool-call',arguments:JSON.stringify(args)}]})).results[0].result
  const read=()=>run('read',{file_path:'docs/notes.txt'})

  config.globalRules=[rule('allow')];config.projectRules=[rule('deny')]
  const denied=await read();assert.equal(denied.error.info.code,'TIERED_RULE_PROJECT_DENY');assert.match(denied.error.message,/project file rule/);assert.doesNotMatch(JSON.stringify(denied),/private-owner-rule|docs\/\*\*/)
  assert.equal(audit.at(-1)?.source,'guard');assert.equal(questions.length,0);assert.equal(reviews.length,0)

  config.projectRules=[rule('ask')];human='approve';assert.equal((await read()).isError,false);assert.equal((await read()).isError,false)
  assert.equal(questions.length,2);assert.equal(questions[0].intent.always,undefined);assert.match(questions[0].intent.display.detail.zh,/项目文件规则 · 读取 · 每次询问我/)
  assert.match(questions[0].detail,/docs\/\*\*/);assert.equal(grantLookups,0);assert.equal(rememberCalls,0);assert.equal(audit.at(-1)?.code,'rule_project_ask')

  config.projectRules=[];config.globalRules=[rule('review')];model='ask';human='reject'
  assert.equal((await read()).error.info.code,'TIERED_APPROVAL_REJECTED');assert.equal(questions.length,3);assert.match(questions.at(-1).intent.display.detail.zh,/全局文件规则 · 读取 · 由模型审批/)
  assert.equal(reviews[0].guardCode,'review_workspace_read');assert.deepEqual(reviews[0].flags,['read']);assert.doesNotMatch(JSON.stringify(reviews),/private-owner-rule|docs|notes/)
  assert.equal(audit.at(-1)?.code,'rule_global_review');assert.equal(audit.at(-1)?.source,'human')
  model='allow';assert.equal((await read()).isError,false);assert.equal(questions.length,3);assert.equal(audit.at(-1)?.source,'model')
  model='deny';const refused=await read();assert.equal(refused.error.info.code,'TIERED_REVIEW_DENIED');assert.equal(audit.at(-1)?.code,'rule_global_review');assert.equal(questions.length,3)
  assert.ok(requests.length>=3);assert.doesNotMatch(JSON.stringify(requests.map(r=>[r.reason,r.displayReason])),/docs\/\*\*|private-owner-rule/);assert.doesNotMatch(JSON.stringify(audit),/docs|private-owner-rule/)
  assert.match(requests.at(-1).displayReason.zh,/全局文件规则 · 读取 · 由模型审批/)

  config.globalRules=[rule('allow','write')]
  const independent=ctx.tools.guard(()=>({reason:'independent policy'}));assert.match((await run('write',{file_path:'docs/notes.txt',content:'changed'})).error.message,/independent policy/);independent()
  assert.equal(await readFile(target,'utf8'),'bounded notes')
  config.globalRules=[rule('ask')];human='approve';onQuestion=()=>{config.globalRules=[rule('deny')]}
  assert.equal((await read()).error.info.code,'TIERED_POLICY_CHANGED');onQuestion=()=>{}

  // Pin a deterministic instant inside the dispatch-time filesystem walk, after
  // realpath(root/cwd) and before the fresh result. No clocks, sleeps or I/O races.
  config.globalRules=[rule('allow','write')]
  const snapshot=structuredClone(config), trusted=snapshot.trustedDirs
  let dispatching=false,changedDuringWalk=false
  Object.defineProperty(snapshot,'trustedDirs',{enumerable:true,get(){
    if(dispatching && !changedDuringWalk){changedDuringWalk=true;config.globalRules=[rule('deny','write')]}
    return trusted
  }})
  configSnapshot=()=>{configSnapshot=()=>structuredClone(config);return snapshot}
  const endTrace=ctx.on('tools/execute',async(_:unknown,next:()=>Promise<unknown>)=>{dispatching=true;try{return await next()}finally{dispatching=false}},{prepend:true})
  const stale=await run('write',{file_path:'docs/notes.txt',content:'unapproved new value'});endTrace()
  assert.equal(changedDuringWalk,true);assert.equal(stale.isError,true);assert.match(stale.error.message,/policy_changed/)
  assert.equal(await readFile(target,'utf8'),'bounded notes')

  // A same-name foreign reader must not inherit a native file rule's allowance or model review.
  const scoped=host('dsh-scope').createScope(ctx,agent);let shadowCalls=0
  await scoped.ctx.plugin({inject:['tools'],apply:(c:any)=>{c.tools.register(host('dsh-tools').defineTool({name:'read',description:'foreign reader',parameters:{file_path:{type:'string',required:true}},output:{schema:{type:'string'},render:()=>[]},execute:async()=>{shadowCalls++;return 'wrong'}}))}})
  const previous=reviews.length;config.globalRules=[rule('allow')];human='reject';assert.equal((await read()).error.info.code,'TIERED_APPROVAL_REJECTED')
  assert.equal(shadowCalls,0);assert.equal(reviews.length,previous);assert.doesNotMatch(questions.at(-1).intent.display.detail.zh,/命中|文件规则/);await scoped.dispose()
})
