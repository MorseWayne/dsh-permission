// Exercise the released authentication and shared Fetch carrier entirely in-process.
import assert from 'node:assert/strict'

export async function verifySettings(ctx, root, tiered, createClient) {
  const connection=ctx.connection, handler=connection.createSharedFetchHandler('/api'), url='http://localhost/api/dsh-permission/settings'
  const owner=connection.createPeer({principal:{kind:'owner'}}), guest=connection.createPeer({principal:{kind:'guest',id:'offline-guest'}})
  const off=ctx['connection.authentication'].register({authenticate({headers}){
    const token=headers.get('authorization'); return token==='fixture-owner'?owner:token==='fixture-guest'?guest:undefined
  }})
  const post=async(credential,body,headers={})=>{
    const request=new Request(url,{method:'POST',headers:{host:'localhost',origin:'http://localhost','content-type':'application/json','x-dsh-permission':'1',authorization:credential,...headers},body:JSON.stringify(body)})
    const admission=connection.admit(request);if(!admission.peer)return new Response(null,{status:admission.rejection})
    return handler.fetch(request,admission.peer)
  }
  try {
    const load={op:'load',sessionId:root.id}
    assert.equal(handler.requestBodyMode({method:'POST',url:new URL(url)}),'streaming')
    assert.equal((await post('no-credential',load)).status,401)
    assert.equal((await post('fixture-guest',load)).status,403)
    const loaded=await post('fixture-owner',load);assert.equal(loaded.status,200)
    const state=await loaded.json();assert.equal(state.currentPreset,tiered);assert.equal(state.projectRoot,process.cwd())
    const save={op:'save',sessionId:root.id,projectRoot:state.projectRoot,revision:state.revision,config:state.config,projectPreferences:'offline API roundtrip'}
    assert.equal((await post('fixture-guest',save)).status,403)
    assert.equal((await post('fixture-owner',save,{'x-dsh-permission':''})).status,403)
    const saved=await post('fixture-owner',save);assert.equal(saved.status,200)
    assert.equal((await saved.json()).projectPreferences,'offline API roundtrip');assert.equal((await post('fixture-owner',save)).status,409)
    const audit=await post('fixture-owner',{op:'audit',sessionId:root.id});assert.equal(audit.status,200)
    const data=await audit.json();assert.ok(data.records.some(r=>r.source==='guard'&&r.decision==='deny'))
    assert.doesNotMatch(JSON.stringify(data),/DUMMY_OFFLINE_FIXTURE|workspace\/demo\.txt|\.env/)
    const client=createClient(async(relative,init)=>{
      const request=new Request(new URL(relative,'http://localhost/'),init)
      assert.equal(request.url,url);assert.equal(request.credentials,'same-origin');assert.equal(request.redirect,'error')
      request.headers.set('host','localhost');request.headers.set('authorization','fixture-owner')
      const {peer}=connection.admit(request);assert.ok(peer);return handler.fetch(request,peer)
    })
    const viaUi=await client.load(root.id);assert.equal(viaUi.projectPreferences,'offline API roundtrip')
    const newView=await client.save({...viaUi,sessionId:root.id,projectPreferences:'roundtrip from compiled client API'})
    assert.equal(newView.projectPreferences,'roundtrip from compiled client API');assert.equal(newView.revision,viaUi.revision+1)
    console.log('PASS released shared /api Fetch + authentication: owner load/save/audit, compiled Client load/save, absent credential 401, guest 403, stale revision 409; no HTTP listener')
  } finally {await off();await guest.dispose();await owner.dispose()}
}
