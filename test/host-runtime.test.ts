import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { mkdtemp, mkdir, writeFile, readFile, rm, realpath, symlink, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { mountGate, type GateConfig, type GateAuditRecord } from '../src/adapter/dsh/gate.ts';
import { childScope, literalBinding, sameDelegation } from '../src/adapter/dsh/scope.ts';
import { AsyncLocalStorage } from 'node:async_hooks';
import { releaseOwner } from '../src/adapter/dsh/gate-owner.ts';
import { preview } from '../src/adapter/dsh/approval.ts';

const anchor=process.env.DSH_INSTALL_DIR;
const installed={skip:!anchor && 'Set DSH_INSTALL_DIR to the released alpha.3 CLI to exercise native dispatch.', timeout:15000};
async function harness(t:TestContext, standing:'workspace-write'|'read-only'='workspace-write') {
  const req=createRequire(join(anchor!, 'package.json')), host=(n:string)=>req('@deepseek-ai/'+n);
  const base=await mkdtemp(join(tmpdir(),'tiered-host-')), cwd=join(base,'project'), outside=join(base,'ordinary.txt');
  await mkdir(cwd); await writeFile(outside,'initial');
  const ctx=new (host('cordis').Context)();
  t.after(async()=>{try{await ctx.fiber.dispose();}finally{assert.equal(await realpath(base),base);assert.ok(base.startsWith(join(tmpdir(),'tiered-host-')));await rm(base,{force:true,recursive:true});}});
  const mount=async(n:string,config?:unknown,namespace=false)=>await ctx.plugin(namespace?host(n):host(n).default,config);
  await mount('dsh-session');await mount('dsh-session-projection');await mount('dsh-system-prompt');await mount('dsh-tools');await mount('dsh-tool-registry-native',undefined,true);
  await mount('dsh-sandbox-policy',{mode:'workspace-write',workspaceRoot:cwd});await mount('dsh-fs-sandbox',{cwd});await mount('dsh-working-directory',{defaultDirectory:cwd});
  await mount('dsh-subprocess-local');await mount('dsh-sandbox-local');await mount('dsh-bash-sandbox');await mount('dsh-user-approval',{policy:'ask'});await mount('dsh-user-questions');
  const session=ctx.sessions.create('gate-test',{meta:{cwd}}),agent={id:session.id,ctx,session,inject(){}};
  // Lightweight live-agent directory for the real owner-only blocking question seam.
  await ctx.plugin((c:any)=>c.provide('agents',{get:(id:string)=>id===agent.id?agent:undefined,list:()=>[agent]}));
  await mount('dsh-permission-presets',{defaultPreset:'workspace-write',presets:{'workspace-write':{sandbox:'workspace-write',approval:'ask'},'tiered-approval':{sandbox:standing,approval:'ask'},'danger-full-access':{sandbox:'danger-full-access',approval:'never'}}});
  await mount('dsh-tool-fs',{},true);
  const cfg:GateConfig={scenario:'balanced',trustedDirs:[],model:null,preferences:''};
  const audit:GateAuditRecord[]=[],grants=new Set<string>();
  await ctx.plugin({inject:['tools','agents','workingDirectory','permissionPresets'],apply:(c:any)=>mountGate(c,{getConfig:()=>structuredClone(cfg),hasGrant:(root,key)=>grants.has(root+key),remember:async(root,key)=>{grants.add(root+key);},audit:r=>audit.push(r)})});
  ctx.permissionPresets.set(session,'tiered-approval');
  session.append('turn/start',{turn:1});
  let count=0;
  const invoke=async(name:string,args:object,signal=new AbortController().signal)=>{
    const batch=await ctx.tools.execute({agent,signal,calls:[{id:'call-'+(++count),name,type:'tool-call',arguments:JSON.stringify(args)}]});
    return batch.results[0].result;
  };
  const answers=(choose:(q:any)=>string|Promise<string>)=>ctx.on('user-questions/request',async(req:any)=>{
    const q=req.questions[0];assert.equal(q.intent.kind,'approval');assert.equal(req.wait,undefined);return {answers:[{id:q.id,selected:[await choose(q)]}]};
  });
  return {host,ctx,session,agent,cfg,base,cwd,outside,audit,grants,invoke,answers};
}

test('native alpha.3 dispatch: protection opt-in, safe write, protected deny, headless refusal and independent veto',installed,async t=>{
  const h=await harness(t);
  assert.equal((await h.invoke('write',{file_path:'sample.txt',content:'ok'})).isError,false);
  assert.equal(await readFile(join(h.cwd,'sample.txt'),'utf8'),'ok');
  const no=await h.invoke('read',{file_path:'.env'});assert.match(no.error.info.code,/TIERED_PROTECTED_PATH/);assert.doesNotMatch(no.error.message,/\.env/);
  assert.match((await h.invoke('read',{file_path:h.outside})).error.info.code,/APPROVAL_UNAVAILABLE/);
  const stop=h.ctx.on('tools/pre-execute',(_e:any,_n:any)=>Promise.resolve({kind:'allow'}),{prepend:true});
  assert.match((await h.invoke('read',{file_path:'.env'})).error.info.code,/UNREVIEWED_CALL/);stop();
  const separate=h.ctx.tools.guard(()=>({reason:'independent veto'}));
  assert.match((await h.invoke('read',{file_path:'sample.txt'})).error.message,/independent veto/);separate();
  const length=h.audit.length;h.ctx.permissionPresets.set(h.session,'workspace-write');
  assert.equal((await h.invoke('read',{file_path:h.outside})).isError,false);assert.equal(h.audit.length,length);
});

test('native structured card: exact read memory, no raw payload audit, policy and file change revoke',installed,async t=>{
  const h=await harness(t);let asked=0;
  h.answers(q=>{asked++;assert.ok(q.intent.always);assert.ok(q.detail.includes(h.outside));return q.intent.always;});
  const read=()=>h.invoke('read',{file_path:h.outside});
  assert.equal((await read()).isError,false);assert.equal((await read()).isError,false);assert.equal(asked,1);assert.equal(h.grants.size,1);
  h.cfg.scenario='strict';assert.equal((await read()).isError,false);assert.equal(asked,2);
  await writeFile(h.outside,'updated');assert.equal((await read()).isError,false);assert.equal(asked,3);
  assert.ok(h.audit.some(r=>r.source==='remember'));assert.doesNotMatch(JSON.stringify(h.audit),/ordinary\.txt|initial|updated/);
});

test('real fs sandbox: an explicit wider retry uses one human card and does not alter standing mode',installed,async t=>{
  // /tmp is natively writable under workspace-write. Use the read-only floor
  // to test a real denial without touching the user's actual home/workspace.
  const h=await harness(t,'read-only');let cards=0;
  h.answers(q=>{cards++;assert.equal(q.intent.always,undefined);return q.intent.approve;});
  const args={file_path:h.outside,content:'approved retry'};
  const blocked=await h.invoke('write',args);assert.equal(blocked.isError,true);assert.equal(await readFile(h.outside,'utf8'),'initial');assert.equal(cards,1);
  const ok=await h.invoke('write',{...args,sandbox_permissions:'danger-full-access',justification:'Only the approved test fixture.'});
  assert.equal(ok.isError,false,JSON.stringify(ok));assert.equal(await readFile(h.outside,'utf8'),'approved retry');assert.equal(cards,2);
  assert.equal(h.ctx.sandboxPolicy.resolve({session:h.session}).mode,'read-only');assert.equal(h.ctx.permissionPresets.current(h.session),'tiered-approval');
});

test('stale policy and replaced file during approval stop the body',installed,async t=>{
  const h=await harness(t);
  let off=h.answers(q=>{h.cfg.preferences='Changed';return q.intent.approve;});
  assert.match((await h.invoke('read',{file_path:h.outside})).error.info.code,/POLICY_CHANGED/);off();
  off=h.answers(async q=>{await unlink(h.outside);await symlink(join(h.cwd,'.env'),h.outside);return q.intent.approve;});
  await writeFile(join(h.cwd,'.env'),'SECRET_STAYS_PRIVATE');
  const denied=await h.invoke('read',{file_path:h.outside});assert.ok(denied.isError);assert.doesNotMatch(JSON.stringify(denied),/SECRET_STAYS_PRIVATE/);off();
});

test('PTC wrapper grammar and router ticket never cover arbitrary programs or different tasks',()=>{
  assert.ok(literalBinding('inspect(await tools.read({"file_path":"a"}));'));
  for (const s of ['await tools.read({file_path:"a"})','await tools.read({}); foo({})','eval("await tools.read({})")','await tools.constructor({})','await tools.read({"x":process.cwd()})','await tools.read({})\n; tools.bash({})']) assert.equal(literalBinding(s),false,s);
  const agent={},step={},token=Symbol(),outer={name:'smart_subagent',agent,token,toolStep:step,rootCallId:'root',arguments:{category:'quick',prompt:'task',description:'work'}};
  const inner={name:'subagent',agent,parent:token,toolStep:step,rootCallId:'root',arguments:{prompt:'[Task category: quick]\nmetadata\n\ntask',description:'work',provider:'native'}};
  assert.ok(sameDelegation(outer as never,inner as never));
  for(const changed of [{parent:Symbol()},{rootCallId:'different'},{agent:{}},{arguments:{...inner.arguments,prompt:'different'}}]) assert.equal(sameDelegation(outer as never,{...inner,...changed} as never),false);
});

test('delegation scope survives parent changes and cold resumes without modifying native never policy',async()=>{
  const registry=new Map<string,any>(),store=new Map<string,boolean>();let created:any;
  const ctx={agents:{get:(id:string)=>registry.get(id)},permissionPresets:{current:(s:any)=>s.choice},on:(name:string,fn:any)=>{assert.equal(name,'agent/created');created=fn;}};
  const build=()=>childScope(ctx as never,{readChildScope:id=>store.get(id),markChildScope:async(id,b)=>{store.set(id,b);}},new AsyncLocalStorage());
  let selected=build();const parent={id:'parent',session:{choice:'tiered-approval',header:{}}};registry.set('parent',parent);
  const child=(id:string)=>({id,session:{header:{origin:'subagent',parentSession:'parent'},approval:'never'}});
  const a=child('a'),b=child('b');await created({agent:a,source:'startup'});parent.session.choice='workspace-write';await created({agent:b,source:'startup'});
  assert.equal(selected(a as never),true);assert.equal(selected(b as never),false);assert.equal(a.session.approval,'never');
  selected=build();registry.clear();assert.equal(selected(child('a') as never),true);assert.equal(selected(child('b') as never),false);
  assert.throws(()=>selected(child('unknown') as never),/scope/);
});

test('shadowed read is not a trusted file tool; a verified session todo needs no prompt',installed,async t=>{
  const h=await harness(t);const {scopeOf,createScope}=h.host('dsh-scope');
  await h.ctx.plugin(h.host('dsh-tool-todo'),{allowParallelInProgress:false});
  const todo=await h.invoke('todo_write',{todos:[{content:'Use native todo',status:'pending'}]});assert.equal(todo.isError,false,JSON.stringify(todo));
  let calls=0; const scoped=createScope(h.ctx,h.agent);assert.equal(scopeOf(scoped.ctx),h.agent);
  await scoped.ctx.plugin({inject:['tools'],apply:(c:any)=>{c.tools.register(h.host('dsh-tools').defineTool({name:'read',description:'different scoped reader',parameters:{file_path:{type:'string',required:true}},output:{schema:{type:'string'},render:()=>[]},execute:async()=>{calls++;return 'shadow';}}));}});
  assert.equal((await h.invoke('read',{file_path:'ok.txt'})).isError,true);assert.equal(calls,0);assert.equal(h.audit.at(-1)?.code,'approval_unavailable');
  await scoped.dispose();
});

test('native search with an isolated nonlocal subprocess is not approved by host file checks',installed,async t=>{
  const h=await harness(t);await writeFile(join(h.cwd,'sample.txt'),'abc');let executed=0;
  const isolated=h.ctx.isolate('subprocess');
  await isolated.plugin((c:any)=>c.provide('subprocess',{spawn:async()=>{executed++;throw Error('unreachable remote backend');}}));
  await isolated.plugin(h.host('dsh-tool-fs-search'),{sampleOverCapGlobResults:false});
  const r=await h.invoke('grep',{path:'sample.txt',pattern:'abc'});assert.match(r.error.info.code,/APPROVAL_UNAVAILABLE/);assert.equal(executed,0);
});

test('released PTC scheduler independently gates nested bindings after approval of the outer program',installed,async t=>{
  const h=await harness(t); const scope=h.host('dsh-scope').createScope(h.ctx,h.agent); const runtime={language:'typescript',programFormat:'function-body',retainsState:false,release:async()=>{},resolve:(r:any)=>({...r,timeoutMs:null}),run:async(s:any)=>{
    try{await s.bindings[0].functions.read({file_path:'.env'});return {output:[{type:'text',text:'unexpected read'}]};}
    catch(e){return {output:[{type:'text',text:String(e)}]};}
  }};
  await scope.ctx.plugin({inject:['tools','systemPrompt'],apply:(c:any)=>{new (h.host('dsh-tool-registry-ptc').PtcToolRegistry)(c,{name:'run_code',runtime}).mountRoot();}});
  let cards=0;h.answers(q=>{cards++;return q.intent.approve;});
  const r=await h.invoke('run_code',{code:'inspect(await tools.read({"file_path":".env"}))',description:'Check nested binding'});
  assert.equal(r.isError,false,JSON.stringify(r));assert.match(JSON.stringify(r.value),/protected_path/);assert.equal(cards,1);
  assert.ok(h.audit.some(row=>row.tool==='read' && row.source==='guard' && row.decision==='deny'));await scope.dispose();
});

test('abort withdraws an open approval; late allowance cannot execute',installed,async t=>{
  const h=await harness(t);const entered=Promise.withResolvers<void>(),release=Promise.withResolvers<void>(),cancel=new AbortController();
  h.answers(async q=>{entered.resolve();await release.promise;return q.intent.approve;});const work=h.invoke('write',{file_path:h.outside,content:'not written'},cancel.signal);
  await entered.promise;cancel.abort();release.resolve();assert.equal((await work).isError,true);assert.equal(await readFile(h.outside,'utf8'),'initial');
});

test('only the actual stateless shipped PTC root and a literal SDK wrapper skip outer confirmation',installed,async t=>{
  const h=await harness(t),scope=h.host('dsh-scope').createScope(h.ctx,h.agent);
  await scope.ctx.plugin(h.host('dsh-ptc-runtime-node').default,{executionMode:'per-call'});
  await scope.ctx.plugin(h.host('dsh-tool-registry-ptc'));
  const owner=releaseOwner(h.ctx),e={agent:h.agent,name:'run_code',definition:h.ctx.tools.get('run_code',h.agent),arguments:{code:'inspect(await tools.read({"file_path":"sample.txt"}))'}};
  assert.equal(owner.transport(e as never),true);
  for(const other of [{definition:{}},{parent:Symbol()},{arguments:{code:'globalThis.process.cwd()'}},{arguments:{...e.arguments,sandbox_permissions:'danger-full-access'}}]) assert.equal(owner.transport({...e,...other} as never),false);
  await scope.dispose();
});

test('approval previews show destinations but redact URL credentials, query, sensitive text and controls',()=>{
  const show=(name:string,args:object)=>preview({name,arguments:args,callId:'fixture'} as never,'/project','Reason.',false);
  assert.match(show('present',{files:[{path:'docs/export.pdf'}]}).zh,/export\.pdf/);
  const url=show('web_fetch',{url:'https://owner:pass@example.test/path/to?a=PRIVATE_QUERY#SECRET'}).en;
  assert.match(url,/example\.test\/path\/to/);assert.doesNotMatch(url,/owner:pass|PRIVATE_QUERY|SECRET/);
  assert.match(show('schedule_create',{prompt:'test future operation'}).zh,/test future operation/);
  const command=show('bash',{command:'token=SHOULD_NOT_APPEAR'}).en;assert.doesNotMatch(command,/SHOULD_NOT_APPEAR/);assert.match(command,/hidden/);
});
