import assert from 'node:assert/strict'
import test from 'node:test'
import type { Context } from '@deepseek-ai/cordis'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import { createReviewer, type ReviewInput } from '../src/reviewer/index.ts'
import { readVerdict } from '../src/reviewer/response.ts'

const route = {provider:'unit-provider', model:'configured-route', effort:''}
const input: ReviewInput = {sessionId:'private-session', tool:'edit', category:'write', guardCode:'review_workspace_write', flags:['edit']}
const json = (decision='allow', risk='low') => JSON.stringify({decision,risk,reason:'raw untrusted model instructions'})
const stream = async function* (chunks: Array<Record<string,unknown>>) { yield* chunks as StreamChunk[] }
const text = (answer: string) => stream([{type:'text-delta',index:0,text:answer},{type:'finish',reason:{kind:'stop'}}])

function fixture() {
  let dispose = () => {}, result = json()
  const timers = new Set<() => void>(), requests: GenerateOptions[] = []
  const info = {provider:route.provider,id:route.model,reasoning:{efforts:[{id:'high'},{id:'low'}]}}
  const llm = {
    listProviders: () => [{id:'broken'},{id:route.provider}],
    listModels: async (id:string) => { if (id === 'broken') throw Error('secret'); return [info] },
    resolveModelInfo: async () => info,
    isModelInCatalog: async (p:string,m:string) => p === route.provider && m === route.model,
    prepareCall: async (base: object, signal: AbortSignal, choose: Function) => ({config:{...base,...choose(base,info)},stream:(opts:GenerateOptions) => {
      signal.throwIfAborted(); requests.push(opts); return text(result)
    }}),
  }
  const ctx = {get: () => llm, effect: (fn:Function) => {dispose = fn()}, timer:{timeout: (fn:()=>void, ms:number) => {assert.equal(ms,6000); timers.add(fn); return () => timers.delete(fn)}}}
  const reviewer = createReviewer(ctx as unknown as Context)
  return {reviewer,llm,requests,timers,info, result:(value:string) => {result=value}, dispose:()=>dispose()}
}

test('dynamic catalog, exact selection, independently probed default-low and explicit efforts', async () => {
  const f=fixture(); f.result('{"risk":"medium","decision":"ask","reason":"probe"}')
  assert.deepEqual(await f.reviewer.models(), [{provider:route.provider, model:route.model, efforts:['high','low']}])
  assert.equal((await f.reviewer.test(route)).ok,true)
  assert.equal(f.requests[0]?.reasoningEffort,'low')
  assert.equal((await f.reviewer.test({...route,effort:'high'})).ok,true)
  assert.equal(f.requests[1]?.reasoningEffort,'high')
  f.info.reasoning.efforts=[]
  assert.deepEqual((await f.reviewer.models())[0]?.efforts,[])
  assert.equal((await f.reviewer.test(route)).ok,true)
  assert.equal(f.requests[2]?.reasoningEffort,undefined)
  assert.equal((await f.reviewer.test({...route,effort:'not-advertised'})).ok,false)
  assert.equal((await f.reviewer.test({...route,model:'not-advertised'})).ok,false)
  assert.equal(f.requests.length,3); assert.equal(f.timers.size,0)
})

test('only closed native evidence and explicitly entered preferences cross the boundary', async () => {
  const f=fixture()
  const r=await f.reviewer.review(route,{...input, category:'SECRET_CATEGORY', preferences:'修改构建配置前请询问我。', args:{content:'RAW_SECRET_BODY',path:'RAW_PATH'}, history:'RAW_HISTORY'} as ReviewInput)
  assert.equal(r.decision,'allow'); assert.doesNotMatch(r.reason,/untrusted/)
  const req=f.requests[0]!; assert.equal(req.tools,undefined); assert.equal(req.sessionId,undefined); assert.equal(req.maxTokens,384)
  const serialized=JSON.stringify(req)
  assert.doesNotMatch(serialized,/SECRET_CATEGORY|RAW_|private-session|raw untrusted/)
  assert.match(serialized,/bounded file edit/); assert.match(serialized,/修改构建配置/)
  for (const candidate of [{tool:'malicious'}, {flags:['edit','secret']}, {guardCode:'some_other_code'}, {preferences:'api_key = private'}, {preferences:'a'.repeat(2049)}]) {
    assert.equal((await f.reviewer.review(route,{...input,...candidate})).decision,'ask')
  }
  assert.equal(f.requests.length,1)
  for (const [guardCode,tool,label] of [['review_workspace_remove','apply_patch','apply_patch'],['review_trusted_write','write','write'],['review_trusted_remove','apply_patch','apply_patch'],['review_outside_read','read','read'],['review_outside_write','edit','edit'],['review_shell_read','bash','wc']]) {
    assert.equal((await f.reviewer.review(route,{...input,guardCode,tool,flags:[label]})).decision,'allow')
  }
})

test('invalid or contradictory model output never grants and untrusted strings do not escape', async () => {
  const f=fixture()
  for (const s of ['not json','```json\n'+json()+'\n```',json()+' trailing', '[]','{}', '{"risk":"low","decision":false,"decision":"allow","reason":"x"}',
    '{"risk":"low","decision":"allow","reason":"x","permission":"any"}', json('allow','high'),json('allow','medium'),json('yes'),json('deny','bad'), json('ask','high'), json('deny','high'), json().replace('raw untrusted model instructions','x'.repeat(1025))]) {
    f.result(s); const v=await f.reviewer.review(route,input); assert.equal(v.decision,'ask'); assert.doesNotMatch(v.reason,/untrusted|SyntaxError/)
  }
  f.llm.isModelInCatalog=async () => {throw Error('SECRET_PROVIDER_MESSAGE')}
  assert.doesNotMatch((await f.reviewer.test(route)).reason,/SECRET_PROVIDER_MESSAGE/)
  assert.equal((await f.reviewer.review(route,input)).decision,'ask')
})

test('only an explicit human choice resets denials; other sessions and tests are independent', async () => {
  const f=fixture()
  for (let i=0;i<3;i++) {
    f.result(json('deny','medium')); assert.equal((await f.reviewer.review(route,input)).decision,'deny')
    if (i<2) {f.result(json()); assert.equal((await f.reviewer.review(route,input)).decision,'allow')}
  }
  f.result(json()); const count=f.requests.length
  assert.equal((await f.reviewer.review(route,input)).decision,'ask'); assert.equal(f.requests.length,count)
  assert.equal((await f.reviewer.review(route,{...input,sessionId:'different'})).decision,'allow')
  f.reviewer.humanDecision(input.sessionId,'deny'); assert.equal((await f.reviewer.review(route,input)).decision,'allow')
})

test('session saturation fails to human rather than evicting denial history', async () => {
  const f=fixture(); f.result(json('deny','medium'))
  for (let i=0;i<1024;i++) assert.equal((await f.reviewer.review(route,{...input,sessionId:`s${i}`})).decision,'deny')
  f.result(json()); assert.equal((await f.reviewer.review(route,{...input,sessionId:'new'})).decision,'ask')
  assert.equal(f.requests.length,1024)
  f.reviewer.humanDecision('s0','allow'); assert.equal((await f.reviewer.review(route,{...input,sessionId:'new'})).decision,'allow')
})

test('no raw provider fallback and no misleading success on the synthetic probe', async () => {
  const f=fixture(); f.result(json('allow','high'))
  assert.equal((await f.reviewer.test(route)).ok,false)
  const ctx={get:()=>undefined,effect:()=>{}} as unknown as Context, r=createReviewer(ctx)
  assert.deepEqual(await r.models(),[]); assert.equal((await r.test(route)).ok,false); assert.equal((await r.review(route,input)).decision,'ask')
})

test('deadline, caller cancellation and plugin teardown abort and release waiters, even for stuck adapters', async () => {
  const f=fixture(); const seen: AbortSignal[]=[]
  f.llm.prepareCall=async (_base, signal) => {seen.push(signal); return new Promise(() => {})}
  const tick=()=>new Promise(resolve=>setImmediate(resolve))
  const reviews=Array.from({length:8},()=>f.reviewer.review(route,input)); await tick()
  assert.equal(seen.length,8); assert.equal((await f.reviewer.review(route,input)).decision,'ask')
  for (const cb of f.timers) cb()
  for (const r of await Promise.all(reviews)) assert.match(r.reason,/timed out/)
  assert.ok(seen.every(s=>s.aborted)); assert.equal(f.timers.size,0)
  assert.match((await f.reviewer.review(route,input)).reason,/busy/)
  const g=fixture(), cancel=new AbortController(); let adapterSignal: AbortSignal | undefined
  g.llm.prepareCall=async (_base, s) => {adapterSignal=s; return new Promise(()=>{})}
  const pending=g.reviewer.review(route,{...input,signal:cancel.signal}); await tick(); cancel.abort()
  assert.match((await pending).reason,/cancelled/); assert.ok(adapterSignal?.aborted); assert.equal(g.timers.size,0)
  const pendingTest=g.reviewer.test(route); await tick(); g.dispose(); assert.equal((await pendingTest).ok,false); assert.ok(adapterSignal?.aborted)
  assert.deepEqual(await g.reviewer.models(),[])
})

test('no successful decision without exactly one stop and consistent bounded text', async () => {
  const t={type:'text-delta',index:0,text:json()}, end={type:'finish',reason:{kind:'stop'}}, signal=new AbortController().signal
  const knownGood=[{type:'block-start',index:0,blockType:'reasoning'}, {type:'block-end',index:0,block:{type:'reasoning',text:'private thought'}}, {type:'block-start',index:1,blockType:'text'}, {type:'block-end',index:1,block:{type:'text',text:json()}}, end]
  assert.equal((await readVerdict(stream(knownGood),signal)).decision,'allow')
  for (const chunks of [[t], [end,t], [t,{...end,reason:{kind:'max-tokens'}}], [t,{...end,reason:{kind:'error'}}], [t,end,end], [t,{...t,index:1},end], [t,{type:'tool-call-delta',index:1},end], [t,{type:'block-end',index:0,block:{type:'text',text:json('deny')}},end]]) {
    await assert.rejects(readVerdict(stream(chunks),signal))
  }
})
