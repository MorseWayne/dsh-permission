import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { mkdtemp, mkdir, writeFile, symlink, realpath, rm } from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { classify, type GuardConfig } from '../src/core/guard.ts'
import { MAX_FILE_RULES, parseRules, validFileRulePattern, type FileRule } from '../src/shared/rules.ts'

const rule = (id: string, action: FileRule['action'], pattern = 'docs/**', operation: FileRule['operation'] = 'write'): FileRule => ({id,operation,pattern,action})
let temp: string, root: string, outside: string
before(async () => {
  temp = await mkdtemp(path.join(await realpath(tmpdir()),'dsh-file-rules-')); root = path.join(temp,'project'); outside = path.join(temp,'outside')
  for (const dir of ['docs/notes','docs2','runtime','review-only','public','locked','.dsh']) await mkdir(path.join(root,dir),{recursive:true})
  await mkdir(outside)
  for (const file of ['docs/notes/todo.md','public/info.md','locked/info.md','review-only/info.md','docs2/info.md','runtime/info.md','docs/.env']) await writeFile(path.join(root,file),'fixture')
  await writeFile(path.join(outside,'info.md'),'fixture')
  await symlink(path.join(root,'locked'),path.join(root,'public','alias'))
  await symlink(path.join(root,'public'),path.join(root,'guarded-alias'))
  await symlink(outside,path.join(root,'docs','outside'))
})
after(async () => {
  assert.equal(path.dirname(temp),await realpath(tmpdir())); assert.match(path.basename(temp),/^dsh-file-rules-[a-zA-Z0-9]+$/)
  await rm(temp,{recursive:true,force:true})
})
const call = (tool:string,args:Record<string,unknown>,projectRules:FileRule[],globalRules:FileRule[]=[],extra:Partial<GuardConfig>={}) =>
  classify({tool,args,config:{scenario:'balanced',trustedDirs:[],projectRules,globalRules,...extra},workspaceRoot:root,cwd:root,protectedWriteDirs:[path.join(root,'runtime')]})
const patch = (...lines: string[]) => ({input:['*** Begin Patch',...lines,'*** End Patch'].join('\n')})

test('parseRules accepts only bounded JSON rule rows, unique within each scope',()=>{
  const r=rule('id-1','ask','文档/设计 说明.md')
  assert.deepEqual(parseRules([r]),[r]); assert.notEqual(parseRules([r])[0],r)
  for(const pattern of ['','/abs','./a','../x','src/../x','a..b','**','/**','a/','a//b','d/**/p','d/*','a?','foo[0]','a\\b','a\nb','.dsh/x','.env','src/ x','src/x ','x'.repeat(257)]) assert.equal(validFileRulePattern(pattern),false,pattern)
  for(const x of [undefined,null,{},[r,r],Array(2),[{...r,annotation:'x'}],[{...r,id:'../x'}],[{...r,id:'a'.repeat(65)}],[{...r,operation:'bash'}],[{...r,action:'auto'}],Array.from({length:MAX_FILE_RULES+1},(_,i)=>rule('r'+i,'allow'))]) assert.throws(()=>parseRules(x),/Invalid file rule list/)
  assert.equal(parseRules(Array.from({length:MAX_FILE_RULES},(_,i)=>rule('r'+i,'ask'))).length,MAX_FILE_RULES)
})

test('ordered first match within project overrides global and scenario defaults; preview reuses classify',async()=>{
  const args={file_path:'docs/notes/todo.md'}, broad=rule('r','ask'), exact=rule('e','allow',args.file_path)
  const manual=await call('edit',args,[broad,exact],[rule('r','deny')]); assert.equal(manual.action,'ask'); assert.deepEqual(manual.matchedRule,{id:'r',scope:'project',pattern:'docs/**',action:'ask'})
  const allow=await call('write',args,[exact,broad],[rule('e','deny')],{scenario:'strict'}); assert.equal(allow.code,'file_rule_allow'); assert.equal(allow.matchedRule?.id,'e')
  const global=await call('write',args,[rule('n','allow','docs2/**')],[rule('g','deny')]); assert.equal(global.matchedRule?.scope,'global'); assert.equal(global.action,'deny')
  const sibling=await call('write',{file_path:'docs2/info.md'},[broad]); assert.equal(sibling.action,'allow'); assert.equal(sibling.matchedRule,undefined)
  assert.equal((await call('read',args,[broad])).matchedRule,undefined)
})

test('bounded custom reviewer uses only closed codes and tool labels, not the pattern or id',async()=>{
  for(const tool of ['read','read_image','grep','edit','write','apply_patch']){
    const read=['read','read_image','grep'].includes(tool), name='public/info.md'
    const args=tool==='apply_patch'?patch('*** Update File: '+name,'@@',' fixture'):tool==='grep'?{path:name,pattern:'fixture'}:{file_path:name}
    const r=await call(tool,args,[rule('private-id','review','public/**', read?'read':'write')])
    assert.equal(r.action,'review',tool); assert.equal(r.code,`review_workspace_${read?'read':'write'}`); assert.deepEqual(r.segments,[tool]); assert.equal(r.rememberable,false)
    assert.doesNotMatch(r.summary,/private-id|public|info\.md/); assert.equal(r.matchedRule?.id,'private-id')
  }
  const tr=await call('read',{file_path:'review-only/info.md'},[rule('x','review','review-only/**','read')],[],{trustedDirs:[{path:path.join(root,'review-only'),mode:'read'}]}); assert.equal(tr.code,'review_trusted_read')
})

test('baseline hard denials, scope, escalation, read-only trust and destructive floors win',async()=>{
  for(const p of ['docs/.env','.dsh/new','runtime/info.md']){ const r=await call('write',{file_path:p},[rule('yes','allow',p.startsWith('runtime')?'runtime/**':'docs/**')]); assert.equal(r.action,'deny'); assert.equal(r.matchedRule,undefined) }
  const escalated=await call('write',{file_path:'docs/new',sandbox_permissions:'danger-full-access'},[rule('yes','allow')]); assert.equal(escalated.code,'sandbox_escalation'); assert.equal(escalated.matchedRule,undefined)
  const readonly=await call('write',{file_path:'review-only/info.md'},[rule('yes','allow','review-only/**')],[],{trustedDirs:[{path:path.join(root,'review-only'),mode:'read'}]}); assert.equal(readonly.code,'read_only_trust'); assert.equal(readonly.matchedRule,undefined)
  const escaped=await call('write',{file_path:'docs/outside/info.md'},[rule('yes','allow')]); assert.equal(escaped.action,'ask'); assert.equal(escaped.matchedRule,undefined)
  const del=await call('apply_patch',patch('*** Delete File: docs/notes/todo.md'),[rule('rule','allow')]); assert.equal(del.code,'review_workspace_remove'); assert.equal(del.matchedRule,undefined)
  const deny=await call('apply_patch',patch('*** Delete File: docs/notes/todo.md'),[rule('rule','deny')]); assert.equal(deny.action,'deny'); assert.equal(deny.matchedRule?.id,'rule')
})

test('patch decisions cover all files and both move endpoints; cannot certify a batch from one match',async()=>{
  const batch=patch('*** Add File: public/new.md','+fixture','*** Add File: docs/new.md','+fixture')
  const deny=await call('apply_patch',batch,[rule('public','allow','public/**'),rule('d','deny')]); assert.equal(deny.action,'deny'); assert.equal(deny.matchedRule?.id,'d')
  assert.equal((await call('apply_patch',batch,[rule('r','review')])).action,'ask')
  assert.equal((await call('apply_patch',batch,[rule('a','allow')],[],{scenario:'strict'})).code,'batch_mutation')
  const move=patch('*** Update File: public/info.md','*** Move to: docs/relocated.md','@@',' fixture')
  for (const p of ['public/**','docs/**']) assert.equal((await call('apply_patch',move,[rule('m','deny',p)])).matchedRule?.id,'m')
  const hard=await call('apply_patch',patch('*** Add File: docs/a.md','+a','*** Add File: docs/.env','+b'),[rule('d','deny')]); assert.equal(hard.code,'protected_path'); assert.equal(hard.matchedRule,undefined)
})

test('symlink spellings cannot outrank a restriction or enlarge a strict-mode allow',async()=>{
  const target='public/alias/info.md', deny=rule('real','deny','locked/**'), allow=rule('alias','allow','public/**')
  const both=await call('edit',{file_path:target},[allow],[deny]); assert.equal(both.code,'file_rule_deny'); assert.equal(both.matchedRule?.id,'real')
  const wrong=await call('write',{file_path:'public/alias/new.md'},[allow],[],{scenario:'strict'}); assert.equal(wrong.code,'review_workspace_write'); assert.equal(wrong.matchedRule,undefined)
  const viaDirect=await call('edit',{file_path:'public/info.md'},[rule('alias-deny','deny','guarded-alias/**')]); assert.equal(viaDirect.code,'file_rule_deny')
  const realAllow=await call('edit',{file_path:'guarded-alias/info.md'},[rule('public','allow','public/**')],[rule('lexical-deny','deny','guarded-alias/**')]); assert.equal(realAllow.code,'file_rule_deny')
  const byCwd = {scenario:'balanced' as const,trustedDirs:[],projectRules:[rule('public','allow','public/**','read')],globalRules:[rule('lexical-deny','deny','guarded-alias/**','read')]}
  assert.equal((await classify({tool:'read',args:{file_path:'info.md'},cwd:path.join(root,'guarded-alias'),workspaceRoot:root,config:byCwd})).code,'file_rule_deny')
  assert.equal((await classify({tool:'bash',args:{command:'cat info.md',workdir:'guarded-alias'},cwd:root,workspaceRoot:root,config:byCwd})).code,'file_rule_deny')
})

test('certified equivalent reads cannot silently bypass a restrictive native file rule', async()=>{
  const r=rule('custom','deny','review-only/**','read')
  for(const [tool,args] of [['grep',{path:'review-only/info.md',pattern:'x'}],['grep',{path:'review-only',pattern:'x'}],['glob',{path:'review-only',pattern:'*.md'}],['bash',{command:'cat review-only/info.md'}],['bash',{command:'wc -l review-only/info.md'}]] as const){
    assert.equal((await call(tool,args,[r])).code,'file_rule_deny')
    assert.equal((await call(tool,args,[{...r,action:'ask'}])).action,'ask')
  }
  for(const [tool,args] of [['grep',{path:'review-only',pattern:'x'}],['glob',{path:'review-only',pattern:'*.md'}],['bash',{command:'cat review-only/info.md'}]] as const) assert.equal((await call(tool,args,[{...r,action:'review'}])).code,'restricted_read_channel')
  assert.equal((await call('glob',{path:'review-only',pattern:'*.ts'},[r])).action,'allow','suffix-pruned file must not block a search')
  assert.equal((await call('bash',{command:'pwd'},[r])).matchedRule,undefined)
})

test('shell, directory search, unknown tools and rejected patch grammars cannot borrow file-rule allows',async()=>{
  const r=rule('custom','allow','review-only/**','read')
  for(const [tool,args] of [['grep',{path:'review-only',pattern:'x'}],['glob',{path:'review-only',pattern:'*.md'}],['bash',{command:'cat review-only/info.md'}],['mcp.read',{file_path:'review-only/info.md'}]] as const){ assert.equal((await call(tool,args,[r])).matchedRule,undefined) }
  assert.equal((await call('apply_patch',{input:'not a patch'},[rule('ok','allow')])).code,'unsupported_arguments')
  assert.equal((await call('write',{file_path:'docs/new'},[{...rule('fail','allow'),pattern:'**'}])).action,'deny')
})

test('a dangling rule anchor or file parent is local, not a workspace-wide denial', async()=>{
  await symlink('future-source',path.join(root,'dormant-link'))
  for (const mode of ['read','write'] as const) {
    const rules = [rule('link','deny','dormant-link/nested/**',mode),rule('not-a-dir','deny','public/info.md/child',mode),rule('other','deny','locked/**',mode)]
    assert.equal((await call(mode,{file_path:'public/info.md'},rules)).action,'allow')
    assert.equal((await call(mode,{file_path:'locked/info.md'},rules)).code,'file_rule_deny')
    assert.equal((await call(mode,{file_path:'public/info.md/child'},rules)).code,'unresolved_path')
    assert.equal((await call(mode,{file_path:'dormant-link/nested/file.md'},rules)).code,'unresolved_path')
    // A direct write could create the missing referent. Keep the projected
    // future path protected, without authorizing operations through the link.
    assert.equal((await call(mode,{file_path:'future-source/nested/file.md'},rules)).code,'file_rule_deny')
  }
  await mkdir(path.join(root,'future-source','nested'),{recursive:true})
  const enabled=[rule('link','deny','dormant-link/nested/**')]
  for(const file_path of ['future-source/nested/file.md','dormant-link/nested/file.md']) assert.equal((await call('write',{file_path},enabled)).code,'file_rule_deny')
})

test('future nested anchors stay effective and ambiguous anchor resolutions fail closed', async()=>{
  const missing = Array.from({length:40},(_,i)=>`p${i}`).join('/')
  const rules=[rule('future','ask',`${missing}/**`)]
  assert.equal((await call('write',{file_path:`${missing}/deep/new.md`},rules)).code,'file_rule_ask')
  assert.equal((await call('write',{file_path:'public/new.md'},rules)).action,'allow')
  await symlink('loop-b',path.join(root,'loop-a')); await symlink('loop-a',path.join(root,'loop-b'))
  assert.equal((await call('write',{file_path:'public/info.md'},[rule('uncertain','deny','loop-a/**')])).code,'unresolved_path')
})

test('directory literal basename filters prune only custom rule candidates, not protected entries', async()=>{
  await mkdir(path.join(root,'guides','sub'),{recursive:true}); await writeFile(path.join(root,'guides','README.md'),'fixture'); await writeFile(path.join(root,'guides','sub','NOTES.md'),'fixture')
  const rules=[rule('notes','deny','guides/sub/NOTES.md','read')]
  for(const tool of ['glob','grep']) {
    const search=(basename:string)=>call(tool,{path:'guides',...(tool==='grep'?{pattern:'fixture',include:basename}:{pattern:basename})},rules)
    assert.equal((await search('README.md')).action,'allow')
    assert.equal((await search('NOTES.md')).code,'file_rule_deny')
    assert.equal((await search('notes.md')).action,'allow')
  }
  await writeFile(path.join(root,'guides','.env'),'fixture')
  assert.equal((await call('glob',{path:'guides',pattern:'README.md'},rules)).code,'protected_path')
})

test('a restrictive rule on an outside alias prevents remembering or reusing an outside grant',async()=>{
  for(const op of ['read','write'] as const) {
    const args={file_path:'docs/outside/info.md'}
    assert.equal((await call(op,args,[])).rememberable,true)
    const r=await call(op,args,[rule('needs-review','review','docs/**',op)])
    assert.equal(r.action,'ask'); assert.equal(r.code,`outside_${op}`); assert.equal(r.rememberable,false); assert.equal(r.matchedRule,undefined)
    const esc=await call(op,{...args,sandbox_permissions:'danger-full-access'},[rule('needs-review','review','docs/**',op)])
    assert.equal(esc.code,'sandbox_escalation'); assert.equal(esc.rememberable,false)
  }
})
