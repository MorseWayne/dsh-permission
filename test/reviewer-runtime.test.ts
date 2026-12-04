import assert from 'node:assert/strict'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import TimerService from '@deepseek-ai/cordis-plugin-timer'
import LlmRuntime, { LlmAdapter, type GenerateOptions, type StreamChunk } from '@deepseek-ai/dsh-llm'
import { createReviewer } from '../src/reviewer/index.ts'

test('DSH 0.2.3-alpha.3 actual registration → catalog → bound call → withdrawal (offline adapter)', async t => {
  const ctx = new Context(); t.after(() => ctx.fiber.dispose())
  await ctx.plugin(TimerService); await ctx.plugin(LlmRuntime)
  let calls = 0
  class LocalAdapter extends LlmAdapter {
    async listModels(provider: string) { return [{provider,id:'offline-small',name:'Offline fixture'}] }
    async *stream(request: GenerateOptions): AsyncIterable<StreamChunk> {
      calls++; assert.equal(request.maxTokens,384); assert.equal(request.purpose,'dsh-permission-review')
      yield {type:'text-delta',index:0,text:'{"decision":"ask","risk":"medium","reason":"probe"}'}
      yield {type:'finish',reason:{kind:'stop'}}
    }
  }
  const reviewer = createReviewer(ctx), config = {provider:'offline',model:'offline-small',effort:''}
  const withdraw = ctx.llm.registerAdapter([config.provider], new LocalAdapter())
  assert.deepEqual(await reviewer.models(),[{provider:'offline',model:'offline-small',efforts:[]}])
  assert.equal((await reviewer.test(config)).ok,true)
  const input = {sessionId:'s',category:'read',tool:'read',guardCode:'review_outside_read',flags:['read']}
  assert.equal((await reviewer.review(config,input)).decision,'ask'); assert.equal(calls,2)
  withdraw(); assert.deepEqual(await reviewer.models(),[]); assert.equal((await reviewer.test(config)).ok,false); assert.equal(calls,2)
})
