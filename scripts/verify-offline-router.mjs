// Optional integration with the separately distributed, real team-router bundle (inherited category route).
import assert from 'node:assert/strict'

export async function verifyTeam(ctx, req, root, call, answers) {
  assert.ok(ctx.tools.get('team_route_status',root),'actual team-router status tool mounted')
  const assertOk=r=>assert.equal(r.isError,false,JSON.stringify(r))
  const rejected=r=>{assert.equal(r.isError,true);assert.match(JSON.stringify(r),/approval_rejected/i)}
  const task={category:'quick',description:'Verify an isolated child',prompt:'Finish the fixture.',name:'offline-routed'}
  answers(false);rejected(await call(root,'team_route_status',{}))
  answers(true);assertOk(await call(root,'team_route_status',{}))
  answers(false);rejected(await call(root,'team_route_delegate',task))
  // This is only an offline transport, not a reviewer or evaluator. No credentials are present.
  const {LlmAdapter}=req('@deepseek-ai/dsh-llm')
  class FixtureAdapter extends LlmAdapter {
    async listModels(provider) {return [{provider,id:'none',name:'Offline fixture',inputModalities:['text']}]}
    async resolveModel(provider) {return {...(await this.listModels(provider))[0],context:{contextWindow:65536}}}
    async *stream() {
      yield {type:'block-start',index:0,blockType:'text'};yield {type:'text-delta',index:0,text:'Done.'}
      yield {type:'block-end',index:0,block:{type:'text',text:'Done.'}};yield {type:'finish',reason:{kind:'stop'}}
    }
  }
  ctx.llm.registerAdapter(['offline'],new FixtureAdapter())
  const checked=[]
  ctx.on('agent/created',async({agent})=>{
    if(agent.session.header.parentSession!==root.id) return
    // At this publication boundary the real native manager has already composed the child and seeded approval=never.
    assert.equal(ctx.approval.overrideOf(agent.session),'never')
    const result=await call(agent,'read',{file_path:'.env'})
    assert.equal(result.isError,true);assert.match(JSON.stringify(result),/protected_path/i)
    checked.push(agent.id)
  })
  answers(true); const receipt=await call(root,'team_route_delegate',task);assertOk(receipt);answers(false)
  assert.equal(receipt.value.kind,'activation');assert.equal(receipt.value.category,task.category)
  assert.equal(checked.length,1,'positive router receipt must correspond to one protected native child')
  console.log('PASS optional real team-router: status approval, rejected delegation, approved inherited route creates one protected native child (offline transport)')
}
