import type { Context } from '@deepseek-ai/cordis';
import type { PreToolDecision, ToolExecution } from '@deepseek-ai/dsh-tools';
import type {} from '@deepseek-ai/dsh-working-directory';
import type { GuardConfig, GuardResult } from '../../core/guard-types.ts';
import { classify } from '../../core/guard.ts';
import type { ReviewInput, ReviewerConfig, Verdict } from '../../reviewer/index.ts';
import { AsyncLocalStorage } from 'node:async_hooks';
import { isAbsolute } from 'node:path';
import { fields, humanApprover, preview } from './approval.ts';
import { childScope, digest, readGrant, sameDelegation, type ChildMarkers } from './scope.ts';
import { orchestration, releaseOwner } from './gate-owner.ts';

export interface GateConfig extends GuardConfig {model:ReviewerConfig|null; preferences:string;protectedWriteDirs?:string[]}
type Source = 'guard'|'model'|'human'|'remember'|'transport'|'system';
export interface GateAuditRecord { sessionId:string;callId:string;tool:string;code:string;decision:'allow'|'deny'|'cancel';source:Source }
export interface GateDependencies extends ChildMarkers {
  getConfig(projectRoot:string):GateConfig|Promise<GateConfig>;
  protectedDirs?:string[];
  reviewer?:{review(config:ReviewerConfig,input:ReviewInput):Promise<Verdict>;humanDecision(sessionId:string,decision:'allow'|'deny'):void};
  hasGrant?(projectRoot:string,digest:string):boolean|Promise<boolean>;
  remember?(projectRoot:string,digest:string):Promise<void>;
  audit?(record:GateAuditRecord):void;
}

function refuse(code:string):Extract<PreToolDecision,{kind:'deny'}> {
  const rule=/^rule_(project|global)_deny$/.exec(code);
  const reason=rule ? `An ordered ${rule[1]} file rule denies this operation. Its body did not run. Choose a permitted file or ask the owner to review their file rules; do not bypass this decision.` : `Tiered approval blocked this operation (${code}). Its body did not run. Narrow the request or ask the user; do not bypass the decision.`;
  return {kind:'deny',reason,info:{name:'TieredApprovalError',code:`TIERED_${code.toUpperCase()}`}};
}

/** Closed public vocabulary. Never put the user-defined id/pattern in a log,
 * rejection string or reviewer evidence. Only the effective winning rule is named. */
function ruleCode(rule:GuardResult['matchedRule']) {
  if(!rule)return undefined;
  if(!['project','global'].includes(rule.scope) || !['allow','ask','deny','review'].includes(rule.action))throw Error('Invalid rule evidence');
  return `rule_${rule.scope}_${rule.action}`;
}

// These local classifiers use the host filesystem. Do not certify an unrelated
// SSH/container/external shell or PTC provider from plausible-looking path strings.
const fileTools=new Set(['read','read_image','write','edit','apply_patch','glob','grep','bash']);
const recognised = new Set([...fileTools,...orchestration,'run_code','smart_subagent','reviewed_subagent','team_route_delegate','subagent','subagent_fork','send_message','workflow','pwsh','present','cordis_inspect','web_search','web_fetch']);

type Body = {exec:ToolExecution; ended?:boolean; nestedUsed?:boolean; escalationUsed?:boolean; authorizedEscalation?:boolean; valid():Promise<boolean>};
type Receipt = {valid():Promise<boolean>; human:boolean; nested:boolean};

/** A release-pinned tool pipeline adapter. Never rewrites tool args, session sandbox
 * mode, native grants, permission presets, or another plugin's decision. */
export function mountGate(ctx:Context,deps:GateDependencies):void {
  const body=new AsyncLocalStorage<Body>(), selected=childScope(ctx,deps,body);
  const lifetime=new AbortController(), receipts=new WeakMap<ToolExecution,Receipt>();
  const owner=releaseOwner(ctx), ask=humanApprover(ctx);
  ctx.effect(()=>()=>{lifetime.abort();});
  const audit=(exec:ToolExecution,code:string,decision:GateAuditRecord['decision'],source:Source) => {
    try { deps.audit?.({sessionId:String(exec.agent!.id),callId:String(exec.callId),tool:recognised.has(exec.name)?exec.name:'other',code,decision,source}); } catch { /* diagnostic only, never a permission mechanism */ }
  };
  // Never issue a blanket 'yes' to the native escalation seam. Only consume the
  // redundant request from the already human-approved exact native invocation.
  ctx.on('approval/request',async(req,next)=>{
    const b=body.getStore();
    if (!b?.authorizedEscalation || b.ended || b.escalationUsed || req.agent!==b.exec.agent || req.callId!==b.exec.callId || req.toolName!==b.exec.name || req.signal!==b.exec.signal) return next();
    const a=fields(b.exec.arguments);
    if (!['write','edit','apply_patch','bash'].includes(req.toolName) || !['danger-full-access','workspace-write'].includes(String(a.sandbox_permissions)) || typeof a.justification!=='string' || req.reason!==`escalate sandbox to ${a.sandbox_permissions}: ${a.justification}`) return next();
    b.escalationUsed=true;
    return !req.signal?.aborted && await b.valid() ? 'allowed-once' : 'rejected';
  },{prepend:true});

  ctx.on('tools/pre-execute',async(exec,next):Promise<PreToolDecision>=>{
    const agent=exec.agent;
    if(!agent) return next();
    const signal=AbortSignal.any([exec.signal,lifetime.signal]);
    const deny=(code:string,source:Source,auditCode=code):PreToolDecision=>{audit(exec,auditCode,'deny',source);return refuse(code);};
    const cancel=():PreToolDecision=>{audit(exec,'cancelled','cancel','system');return {kind:'cancel'};};
    let covered:boolean;
    try {covered=selected(agent);} catch {return deny('scope_unavailable','system');}
    if(!covered) return next();
    try {
      if(signal.aborted) return cancel();
      const cwd=await ctx.workingDirectory.ensure(agent,signal), root=cwd;
      if(!isAbsolute(cwd)) return deny('workspace_unavailable','system');
      const config=await deps.getConfig(root), hash=digest(config);
      const a=fields(exec.arguments), local=owner.local(exec), producer=owner.owner(exec), transparent=owner.transport(exec);
      const protectedDirs=[...owner.protectedDirs,...deps.protectedDirs??[]];
      const activeModel=(who:typeof agent)=> who.model?.current()?.provider ?? who.session.requestHeader()?.config.provider;
      const delegation=()=>!!producer && ['subagent','subagent_fork'].includes(exec.name) && a.agent_preset===undefined && typeof a.provider==='string' && a.provider===activeModel(agent) && owner.nativeModel(producer,a.provider) && !!(deps.markChildScope || deps.markProtectedChild);
      const destination=async()=>{
        if(!producer || exec.name!=='send_message' || typeof a.agent!=='string')return;
        const subs=producer.get('subagents');
        if(!subs)return;
        try{const id=await subs.resolveName(agent,a.agent,signal);const member=ctx.agents.get(id);
          if(member && subs.rootOf(member)===subs.rootOf(agent) && selected(member) && owner.nativeModel(producer,activeModel(member)))return member;
        }catch{/* cold, missing, external or unverified member: human only */}
      };
      const target=await destination(), managed=delegation();
      const fact=async():Promise<GuardResult>=>{
        const input={tool:exec.name,args:a,cwd,workspaceRoot:root,config,protectedDirs,protectedWriteDirs:config.protectedWriteDirs};
        const r=await classify(input);
        return !local && r.action!=='deny' ? {action:'ask',code:'unverified_execution_world',summary:'The producer or execution filesystem is not verified as local.'} : r;
      };
      const raw=await fact();
      const rule=raw.matchedRule, matched=ruleCode(rule);
      if(raw.action==='deny') return deny(matched??raw.code,'guard');
      let action=raw.action, source:Source='guard', code=matched??raw.code, explanation=raw.summary;
      const parent=body.getStore();
      const nested=Boolean(parent && producer && !parent.ended && !parent.nestedUsed && sameDelegation(parent.exec,exec));
      if(!rule && nested && parent && owner.nativeModel(producer!,a.provider)) {
        parent.nestedUsed=true;
        if(!await parent.valid()) return deny('stale_delegation','system');
        action='allow';source='transport';code='same_delegation';
      } else if(!rule && transparent) { action='allow';source='transport';code='ptc_literal_binding'; }
      else if(!rule && producer && orchestration.has(exec.name)) { action='allow';code='native_coordination'; }
      else if(!rule && (target || managed)) {action='allow';code='protected_native_delegation';}
      const grant=!rule && local && deps.hasGrant && deps.remember ? await readGrant(exec,raw,cwd,root,hash) : undefined;
      if(action==='ask' && grant && await deps.hasGrant?.(root,grant)) {action='allow';source='remember';}
      if(action==='review') {
        source='model';
        try {
          const v=config.model && deps.reviewer && await deps.reviewer.review(config.model,{sessionId:agent.id,category:raw.code,guardCode:raw.code,tool:exec.name,flags:raw.segments,preferences:config.preferences,signal});
          if(v?.decision==='deny') return deny('review_denied','model',matched);
          action=v?.decision==='allow'?'allow':'ask';
          if(action==='ask') explanation += !config.model?' No review model selected. / 未选择审批模型。':v?.reason?.includes('timed out')?' Review timed out. / 模型审批超时。':' The reviewer could not approve this operation. / 模型未能批准此操作。';
        } catch {action='ask';explanation+=' Model unavailable. / 审批模型不可用。';}
      }
      if(signal.aborted) return cancel();
      // Independent gates keep their veto/approval requirements. A gate that
      // short-circuits this one never gets a dispatch receipt (checked by guard).
      const downstream=await next();
      if(downstream.kind==='deny' || downstream.kind==='cancel') return downstream;
      const liveScope=()=>!signal.aborted && selected(agent) && ctx.workingDirectory.get(agent.session)===cwd &&
        owner.owner(exec)===producer && owner.transport(exec)===transparent && owner.local(exec)===local && delegation()===managed &&
        (!target || (ctx.agents.get(target.id)===target && selected(target) && !!producer && owner.nativeModel(producer,activeModel(target))));
      const valid=async()=>{
        if(!liveScope() || await destination()!==target) return false;
        const current=await fact();
        if(digest(current)!==digest(raw)) return false;
        if(grant && (await readGrant(exec,current,cwd,root,hash)!==grant || (source==='remember' && !await deps.hasGrant?.(root,grant)))) return false;
        // The filesystem walk and grant check can outlive a rule edit. Read the
        // effective policy last; no further async work before checking live scope.
        return digest(await deps.getConfig(root))===hash && liveScope();
      };
      let human=false, persist=false;
      if(action==='ask') {
        if(!await valid()) return deny('policy_changed','system');
        source='human';
        const details=preview(exec,cwd,explanation,!!grant,raw.segments,raw.code);
        const decision=await ask(exec,code,details,!!grant,signal,rule);
        if(signal.aborted || decision.outcome==='cancelled') return cancel();
        if(decision.chosen==='once'||decision.chosen==='remember'||decision.chosen==='reject') deps.reviewer?.humanDecision(agent.id,decision.chosen==='reject'?'deny':'allow');
        if(decision.outcome!=='allowed-once') return deny(decision.outcome==='rejected'?'approval_rejected':'approval_unavailable','human',matched);
        human=true; persist=decision.chosen==='remember';
      }
      if(!await valid()) return signal.aborted?cancel():deny('policy_changed','system');
      if(persist && grant) await deps.remember!(root,grant);
      receipts.set(exec,{valid,human,nested}); audit(exec,code,'allow',source);
      return downstream;
    } catch { return signal.aborted ? cancel() : deny('gate_unavailable','system'); }
  },{prepend:true});

  ctx.tools.guard(exec=>{
    try {if(!exec.agent || !selected(exec.agent) || receipts.has(exec)) return;}
    catch {return refuse('scope_unavailable');}
    return refuse('unreviewed_call');
  });
  ctx.on('tools/execute',async(exec,next)=>{
    if(!exec.agent) return next();
    const receipt=receipts.get(exec);
    let run=false;
    try { if(!receipt && !selected(exec.agent)) return next(); run=!!receipt && await receipt.valid(); } catch { /* safe rejection */ }
    if(!run || !receipt) {audit(exec,'policy_changed','deny','system');throw Error(refuse('policy_changed').reason);}
    receipts.delete(exec);
    const context:Body={exec,valid:receipt.valid,authorizedEscalation:receipt.human && fields(exec.arguments).sandbox_permissions!==undefined && !!owner.owner(exec) && owner.local(exec)};
    try{return await body.run(context,next);}finally{context.ended=true;}
  });
}
