import type { Context } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
import type {} from '@deepseek-ai/dsh-permission-presets';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { isAbsolute, sep } from 'node:path';
import type { GuardResult } from '../../core/guard-types.ts';
import type { ToolExecution } from '@deepseek-ai/dsh-tools';
import { fields } from './approval.ts';

export const PRESET = 'tiered-approval';
export const digest = (data:unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
export interface ChildMarkers {
  isProtectedChild?(sessionId:string):boolean;
  markProtectedChild?(sessionId:string):Promise<void>;
  readChildScope?(sessionId:string):boolean|undefined;
  markChildScope?(sessionId:string,active:boolean):Promise<void>;
}

export function childScope(ctx:Context, markers:ChildMarkers, body:AsyncLocalStorage<{exec:ToolExecution}>) {
  const pinned = new WeakMap<Agent,boolean>();
  function selected(agent:Agent):boolean {
    if (agent.session.header.origin !== 'subagent') return ctx.permissionPresets.current(agent.session) === PRESET;
    const known = pinned.get(agent);
    if (known !== undefined) return known;
    const recorded=markers.readChildScope?.(agent.id) ?? (markers.isProtectedChild?.(agent.id) ? true:undefined);
    if(recorded!==undefined){pinned.set(agent,recorded);return recorded;}
    // A lazy/hot-loaded child has no creation snapshot. Use the parent's recorded
    // selection at creation, not today's selection (nor a historical fork seed).
    const seen = new Set<Agent>();
    let child = agent;
    while (child.session.header.origin === 'subagent') {
      if (seen.has(child)) throw Error('Unknown delegation lineage');
      seen.add(child);
      const id = child.session.header.parentSession;
      const parent = id ? ctx.agents.get(id) : undefined;
      if (!parent) throw Error('Cannot establish delegation scope');
      if (pinned.get(parent) || markers.isProtectedChild?.(parent.id)) return true;
      if (parent.session.header.origin !== 'subagent') {
        // Scan only on hot install/restore without a positive marker, never on ordinary calls.
        let tiered = false, wasTieredAtBoundary = false;
        for (const e of parent.session.snapshotEvents()) {
          if (e.time > child.session.header.createdAt) break;
          if (e.type === 'permission/preset') tiered = e.data.preset === PRESET;
          if (e.time === child.session.header.createdAt && tiered) wasTieredAtBoundary = true;
        }
        const answer = tiered || wasTieredAtBoundary;
        pinned.set(agent,answer); return answer;
      }
      child = parent;
    }
    throw Error('Unknown delegation lineage');
  }
  ctx.on('agent/created',async ({agent,source}) => {
    if (agent.session.header.origin !== 'subagent') return;
    const id = agent.session.header.parentSession;
    const parent = id ? ctx.agents.get(id) : undefined;
    const recorded=markers.readChildScope?.(agent.id) ?? (markers.isProtectedChild?.(agent.id)?true:undefined);
    const active = recorded ?? (source === 'startup' && parent
      ? body.getStore()?.exec.agent === parent || selected(parent) : selected(agent));
    if(markers.markChildScope && recorded===undefined) await markers.markChildScope(agent.id,active);
    else if (active && recorded===undefined) {
      // DSH seeds approval=never for native children but discards custom preset identity.
      // Never modify that knob. Publication waits for our marker, including nested forks.
      if (!markers.markProtectedChild) throw Error('Delegation policy storage unavailable');
      await markers.markProtectedChild(agent.id);
    }
    pinned.set(agent,Boolean(active));
  });
  return selected;
}

export async function readGrant(exec:ToolExecution,result:GuardResult,cwd:string,root:string,policyHash:string) {
  const a=fields(exec.arguments);
  if (result.matchedRule || exec.agent?.session.header.origin === 'subagent' || exec.name !== 'read' || result.action !== 'ask' || result.code !== 'outside_read' || !result.rememberable || typeof a.file_path !== 'string' || Object.keys(a).some(k=>!['file_path','offset','limit'].includes(k))) return;
  try {
    const absolute = isAbsolute(a.file_path) ? a.file_path : `${cwd}${sep}${a.file_path}`;
    const physical = await realpath(absolute);
    const s = await stat(physical,{bigint:true});
    if (!s.isFile() || s.nlink !== 1n) return;
    return digest(['exact-read-v1',root,cwd,physical,exec.name,a.file_path,a.offset??null,a.limit??null,s.dev.toString(),s.ino.toString(),s.ctimeNs.toString(),s.size.toString(),policyHash]);
  } catch { return; }
}

/** Never execute a JS parser/evaluator to inspect an SDK wrapper. Each runnable literal
 * must round-trip through JSON. All other JS (including retained bindings) is opaque. */
export function literalBinding(code:unknown):boolean {
  if (typeof code !== 'string' || code.length>64_000) return false;
  const m = /^\s*(inspect\(\s*)?await tools\.([a-z][a-z0-9_]*)\((\{[\s\S]*\})\)\s*(\))?;?\s*$/.exec(code);
  if (!m || Boolean(m[1]) !== Boolean(m[4]) || ['constructor','prototype'].includes(m[2])) return false;
  try { const value=JSON.parse(m[3]); return !Object.hasOwn(value,'__proto__'); } catch { return false; }
}

export function sameDelegation(outer:ToolExecution,inner:ToolExecution):boolean {
  if (inner.agent!==outer.agent || !inner.parent || inner.parent!==outer.token || !outer.toolStep || inner.toolStep!==outer.toolStep || inner.rootCallId!==outer.rootCallId || !['smart_subagent','reviewed_subagent'].includes(outer.name) || !['subagent','team_route_delegate'].includes(inner.name)) return false;
  const a=fields(outer.arguments), b=fields(inner.arguments);
  if (typeof a.prompt!=='string' || !a.prompt || typeof a.category!=='string' || a.name!==b.name || a.description!==b.description) return false;
  if (inner.name==='team_route_delegate') return Object.keys(b).every(k=>['name','description','prompt','category'].includes(k)) && b.prompt === a.prompt && b.category===a.category;
  const target=fields(a.requestedTarget);
  if (a.requestedTarget!==undefined && (b.provider!==target.provider || b.model!==target.model || b.reasoning_effort!==target.reasoningEffort)) return false;
  return Object.keys(b).every(k=>['name','description','prompt','provider','model','reasoning_effort'].includes(k)) && typeof b.prompt === 'string' && (b.prompt===a.prompt || (b.prompt.startsWith(`[Task category: ${a.category}]\n`) && b.prompt.endsWith('\n\n'+a.prompt)));
}
