import type { Context } from '@deepseek-ai/cordis';
import type { ToolExecution } from '@deepseek-ai/dsh-tools';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join } from 'node:path';
import { fields } from './approval.ts';
import { literalBinding } from './scope.ts';

const suites:Record<string,string>={read:'tool-fs',write:'tool-fs',edit:'tool-fs',apply_patch:'tool-fs',read_image:'tool-fs',grep:'tool-fs-search',glob:'tool-fs-search',bash:'tool-bash',
  list_agents:'tool-subagent-control',wait_agent:'tool-subagent-control',send_message:'tool-subagent-control',subagent:'tool-subagent',subagent_fork:'tool-subagent',list_subagent_models:'tool-subagent',
  todo_write:'tool-todo',skill:'tool-skill',ask_user_question:'tool-ask-user',timeline_tree:'timeline',timeline_tasks:'timeline',timeline_read:'timeline',timeline_pull:'timeline',timeline_reply:'timeline'};
const options:Record<string,string>={read:'read',write:'write',edit:'edit',apply_patch:'applyPatch',read_image:'readImage'};
export const orchestration=new Set(['todo_write','skill','ask_user_question','list_agents','wait_agent','list_subagent_models','timeline_tree','timeline_tasks','timeline_read','timeline_pull','timeline_reply']);

/** alpha.3 has no public tool registration origin getter. Direct registrations in
 * a scope are unique (duplicates fail activation). A live official plugin whose
 * config MUST register this name therefore identifies the exact definition in its
 * OWN layer, not a shadow, an arbitrary inclusion, or another tool on a PTC root. */
export function releaseOwner(ctx:Context) {
  const sources=[createRequire(import.meta.url)];
  const profile=ctx.get('profileContext') as {installAnchor?:string;dir?:string}|undefined;
  if(profile?.installAnchor && isAbsolute(profile.installAnchor))sources.push(createRequire(profile.installAnchor));
  if(process.env.DSH_INSTALL_DIR && isAbsolute(process.env.DSH_INSTALL_DIR))sources.push(createRequire(join(process.env.DSH_INSTALL_DIR,'package.json')));
  const modules=new Map<string,Array<{mod:any;require:NodeJS.Require}>>();
  const load=(name:string)=>{
    let found=modules.get(name);if(found)return found;
    found=[];modules.set(name,found);
    for(const require of sources)try{const pkg=`@deepseek-ai/dsh-${name}`;if(require(`${pkg}/package.json`).version==='0.2.3-alpha.3'){const mod=require(pkg);if(!found.some(m=>m.mod===mod))found.push({mod,require});}}catch{/* optional */}
    return found;
  };
  const released=(obj:unknown,id:string,key:string)=>!!obj && typeof obj==='object' && load(id).some(({mod})=>Object.getPrototypeOf(obj)===mod[key]?.prototype);
  function owner(exec:ToolExecution):Context|undefined {
    const suite=suites[exec.name];if(!suite || !exec.definition || !exec.agent)return;
    for(const {mod,require} of load(suite))try{
      const {scopeOf,scopeChainOf}=require('@deepseek-ai/dsh-scope');
      for(const fiber of ctx.registry.get(mod)?.fibers??[]){
        if(fiber.state!==2)continue;
        const c=fiber.ctx,cfg=fields(fiber.effectiveConfig),scope=scopeOf(c);
        if(scope!==undefined && !scopeChainOf(exec.agent).includes(scope))continue;
        const layers=(c.get('tools') as any)?.layers;
        if(!layers || layers!==(ctx.tools as any).layers)continue;
        if((scope===undefined?layers.global:layers.peek(scope))?.tools.get(exec.name)!==exec.definition)continue;
        if(suite==='tool-fs' && (cfg[options[exec.name]]===false || (exec.name==='apply_patch' && cfg.applyPatch===undefined && cfg.edit===false) || (exec.name==='read_image' && !c.get('attachments')))) continue;
        if(exec.name==='list_subagent_models' && cfg.modelDiscovery!==true)continue;
        if(exec.name==='subagent' || exec.name==='subagent_fork') {
          if((cfg.toolName??'subagent')!==exec.name || typeof cfg.provider!=='string')continue;
          // dsh-tool-subagent registers the name only while its configured provider exists.
          // Only return a local producer; external providers are never de-duplicated.
          const subs=c.get('subagents'), registered=subs?.getProvider(cfg.provider);
          if(!registered || !['spawn','fork'].some(n=>load(`subagent-${n}-in-process`).some(({mod:backend})=>[...(ctx.registry.get(backend)?.fibers??[])].some(f=>f.state===2 && fields(f.effectiveConfig).providerName===cfg.provider && f.ctx.get('subagents')?.getProvider(cfg.provider as string)===registered)))) continue;
        }
        return c;
      }
    }catch{/* Unknown fiber/module layout => human only. */}
  }
  return {
    protectedDirs: [profile?.dir,profile?.installAnchor && dirname(profile.installAnchor),(ctx.get('shellEnv') as {dshHome?:string}|undefined)?.dshHome].filter((p):p is string=>typeof p==='string' && isAbsolute(p)),
    owner,
    nativeModel(c:Context,provider:unknown) {
      if(typeof provider!=='string')return false;
      const adapter=(c.get('llm') as any)?.registration?.(provider)?.adapter;
      return released(adapter,'llm-pi-ai','PiAiAdapter') || released(adapter,'llm-deepseek','DeepSeekAdapter');
    },
    local(exec:ToolExecution){
      if(!['tool-fs','tool-fs-search','tool-bash'].includes(suites[exec.name]??''))return true;
      const c=owner(exec);if(!c)return false;
      const wd=c.get('workingDirectory'), agent=exec.agent!;
      if(!released(wd,'working-directory','WorkingDirectoryService') || wd?.get(agent.session)!==ctx.workingDirectory.get(agent.session))return false;
      const proc=(x:Context)=>released(x.get('subprocess'),'subprocess-local','LocalSubprocessRuntime');
      if(suites[exec.name]==='tool-fs-search')return proc(c);
      if(exec.name==='bash'){
        const sh=c.get('shell') as any;
        // ShellExecutor resolves subprocess and sandbox at *its* service boundary.
        // Inspect both use/definition site contexts conservatively in isolated compositions.
        return released(sh,'bash-sandbox','SandboxBashExecutor') && released(c.get('shellEnv'),'shell-env','ShellEnvRegistry') && proc(c) && proc(sh.ctx) && released(sh.ctx.get('sandbox'),'sandbox-local','LocalSandboxProvider');
      }
      return released(c.get('fs'),'fs-sandbox','SandboxedFileSystem') || released(c.get('fs'),'fs-local','LocalFileSystem');
    },
    transport(exec:ToolExecution){
      if(exec.name!=='run_code'||exec.parent!==undefined||!exec.agent||!exec.definition||!literalBinding(fields(exec.arguments).code)||fields(exec.arguments).sandbox_permissions!==undefined)return false;
      const root=(ctx.tools as any).selectRoot?.(exec.agent);
      if(!released(root,'tool-registry-ptc','PtcToolRegistry')||root.get('run_code')!==exec.definition)return false;
      // For a fixed runtime the original constructor captures its reference in a
      // closure. Accept only the stock mounted root, which has no fixed runtime.
      if(root.options?.runtime!==undefined || !load('tool-registry-ptc').some(({mod})=>[...(ctx.registry.get(mod)?.fibers??[])].some(f=>f.state===2 && f.ctx===root.ctx)))return false;
      const rt=root.ctx.get('ptcRuntime');
      return released(rt,'ptc-runtime-node','NodePtcRuntime') && rt.retainsState===false;
    },
  };
}
