// v1 owner settings -> unsaved preview -> persisted rule -> real native dispatch -> fresh process.
// No model or shell is needed. All paths are under verify-offline's disposable workspace/home.
import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const globalRules = [
  {id:'global-deploy', operation:'write', pattern:'deploy/**', action:'allow'},
  {id:'review-note', operation:'write', pattern:'review-me.txt', action:'review'},
]
const projectRules = [{id:'ask-deploy', operation:'write', pattern:'deploy/foo', action:'ask'}]
const draftRules = {globalRules, projectRules}
const assertRules = view => {
  assert.deepEqual(view.globalRules,globalRules); assert.deepEqual(view.projectRules,projectRules)
}
const assertWinner = (response, rule, scope) => {
  assert.equal(response.action,rule.action,JSON.stringify(response))
  assert.equal(typeof response.code,'string'); assert.notEqual(response.code,'')
  assert.deepEqual(response.matchedRule,{id:rule.id,scope,pattern:rule.pattern,action:rule.action})
}

export async function checkFileRules({ctx,root,client,post,view,configFile,controls}) {
  const projectRoot=process.cwd(),sessionId=root.id
  const params={sessionId,projectRoot,revision:view.revision,config:view.config,...draftRules}
  const file=join(projectRoot,'deploy','foo'), protectedFile=join(projectRoot,'deploy','.env')
  const sentinel='DUMMY_PROTECTED_RULE_FIXTURE', content='authorized release payload'
  await mkdir(join(projectRoot,'deploy')); await writeFile(protectedFile,sentinel)
  const beforePreview=await client.load(sessionId), configBytes=await readFile(configFile)
  const auditBefore=await client.audit(sessionId), questions=controls.questionCount()
  let toolCalls=0, modelStreams=0, modelLookups=0
  // A real, registered route: even a reviewer that checks availability and then gives up
  // without streaming would be observable. Never use or resolve operator credentials.
  class PreviewSentinel extends controls.LlmAdapter {
    async listModels(){modelLookups++;return []}
    async resolveModel(){modelLookups++;throw Error('preview must not resolve models')}
    async *stream(){modelStreams++;throw Error('preview must not invoke models')}
  }
  const offAdapter=ctx.llm.registerAdapter(['dry-run-sentinel'],new PreviewSentinel())
  const offTool=ctx.on('tools/pre-execute',(_exec,next)=>{ toolCalls++;return next() },{prepend:true})
  const offModel=ctx.on('llm/stream',(_options,next)=>{ modelStreams++;return next() },{prepend:true})
  try {
    const preview=(path,extra={})=>client.preview({...params,operation:'write',path,...extra})
    const matched=await preview('deploy/foo'); assertWinner(matched,projectRules[0],'project')
    assert.equal(matched.modelConfigured,false)
    assertWinner(await preview('deploy/other'),globalRules[0],'global')
    const review=await preview('review-me.txt');assertWinner(review,globalRules[1],'global');assert.equal(review.modelConfigured,false,'a static review is still a review without a configured model')
    const withModel=await preview('review-me.txt',{config:{...params.config,model:{provider:'dry-run-sentinel',model:'not-invoked',effort:''}}})
    assertWinner(withModel,globalRules[1],'global');assert.equal(withModel.modelConfigured,true)
    const protectedPreview=await preview('deploy/.env');assert.equal(protectedPreview.action,'deny');assert.equal(protectedPreview.matchedRule,undefined)
    const deniedPeer=await post('fixture-guest',{op:'preview',...params,operation:'write',path:'deploy/foo'});assert.equal(deniedPeer.status,403)
    assert.equal(toolCalls,0,'a dry-run must not enter the real tool pipeline');assert.equal(modelStreams,0,'a static preview must never call the model');assert.equal(modelLookups,0,'dry-run must not contact even the provider catalog')
    assert.deepEqual(await client.audit(sessionId),auditBefore);assert.equal(controls.questionCount(),questions)
    assert.deepEqual(await readFile(configFile),configBytes,'preview wrote settings');assert.deepEqual(await client.load(sessionId),beforePreview)
    assert.deepEqual(await readdir(join(projectRoot,'deploy')),['.env']);assert.equal(await readFile(protectedFile,'utf8'),sentinel)
  } finally { await offTool();await offModel();await offAdapter() }

  const saved=await client.save({...params,projectPreferences:view.projectPreferences})
  assertRules(saved);assert.equal(saved.revision,view.revision+1);assert.equal(saved.grantCount,1)
  assert.equal(JSON.parse(await readFile(configFile,'utf8')).version,2,'the rule-bearing state is in v2')
  const globalOnly=await client.load(null);assert.deepEqual(globalOnly.globalRules,globalRules);assert.deepEqual(globalOnly.projectRules,[])
  // A released 0.1 client does not know either rule field; omission is not an instruction to clear rules.
  const legacy={op:'save',sessionId,projectRoot,revision:saved.revision,config:view.config,projectPreferences:'legacy update after rule save'}
  const oldSave=await post('fixture-owner',legacy);assert.equal(oldSave.status,200)
  const reopened=await client.load(sessionId);assertRules(reopened);assert.equal(reopened.projectPreferences,legacy.projectPreferences);assert.equal(reopened.grantCount,1)

  const call=next=>controls.call('write',{file_path:file,content:next})
  controls.answer(null)
  let attempt=await call(content);assert.equal(attempt.isError,true);assert.match(JSON.stringify(attempt),/approval_unavailable/i)
  await assert.rejects(readFile(file),{code:'ENOENT'}); const afterUnavailable=controls.questionCount()
  controls.answer(true)
  try {
    attempt=await call(content);assert.equal(attempt.isError,false,JSON.stringify(attempt));assert.equal(controls.questionCount(),afterUnavailable+1)
    assert.match(controls.lastQuestion(),/project file rule/i)
    assert.equal(await readFile(file,'utf8'),content)
    const beforeHardGuard=controls.questionCount()
    attempt=await controls.call('write',{file_path:protectedFile,content:'must not be dispatched'});assert.equal(attempt.isError,true);assert.match(JSON.stringify(attempt),/protected_path/i)
    assert.equal(controls.questionCount(),beforeHardGuard,'a protected path must not prompt for override');assert.equal(await readFile(protectedFile,'utf8'),sentinel)
  } finally {controls.answer(false)}
  attempt=await call('not a remembered grant');assert.equal(attempt.isError,true);assert.match(JSON.stringify(attempt),/approval_rejected/i)
  assert.equal(await readFile(file,'utf8'),content)
  console.log('PASS rule workbench: compiled client reads v1, previews scope/precedence/review without effects, saves v2; legacy save preserves rules; real required one-shot approval and protected deny')
}

export async function checkRestoredRules(ctx,sessionId) {
  // A second Loader process already reopened this workspace and restored the Agent from native JSONL.
  const handler=ctx.connection.createSharedFetchHandler('/api')
  const response=await handler.fetch(new Request('http://localhost/api/dsh-permission/settings',{method:'POST',
    headers:{'content-type':'application/json','x-dsh-permission':'1'},body:JSON.stringify({op:'load',sessionId})}),ctx.connection.browserPeer)
  assert.equal(response.status,200);const state=await response.json();assertRules(state)
  assert.equal(state.projectPreferences,'legacy update after rule save');assert.equal(state.grantCount,1)
  console.log('PASS fresh Loader settings route reopens persisted global/project rules, v1 grant and legacy preference update')
}
