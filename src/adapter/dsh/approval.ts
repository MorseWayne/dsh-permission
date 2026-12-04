import type { Context } from '@deepseek-ai/cordis';
import type { ToolExecution } from '@deepseek-ai/dsh-tools';
import type { ApprovalRequest, ApprovalOutcome } from '@deepseek-ai/dsh-user-approval';
import type {} from '@deepseek-ai/dsh-user-questions';
import type { GuardResult } from '../../core/guard-types.ts';
import { randomUUID } from 'node:crypto';

export function fields(input: unknown): Record<string,unknown> {
  return input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string,unknown> : {};
}

// Display only, never returned as a denial, model prompt, audit field or remembered rule.
function text(value: unknown, limit: number): string {
  if (typeof value !== 'string') return '';
  const clipped = value.slice(0, limit).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'�');
  if (/-----BEGIN [^\n]*PRIVATE KEY-----|(?:bearer\s+|(?:password|token|api[_-]?key|secret)\s*[:=]\s*)\S|(?:sk-|ghp_|github_pat_)[a-z0-9]{8}/i.test(clipped)) return '[sensitive text hidden / 已隐藏敏感内容]';
  return clipped + (value.length > limit ? ' … [truncated / 已截断]' : '');
}

function endpoint(value:unknown) {
  if(typeof value!=='string' || value.length>8192)return '[invalid endpoint / 无法显示地址]';
  try { const url=new URL(value);if(!['https:','http:'].includes(url.protocol))return '[non-HTTP endpoint]';
    return text(url.origin+url.pathname,260); // Never include username/password, fragment, or signed query parameters.
  } catch {return '[invalid endpoint / 无法显示地址]';}
}

interface Display {en:string; zh:string; 'zh-CN':string; [locale:string]:string}

/** A selector is owner-entered data, not part of a denial, audit or reviewer prompt.
 * Render only simple printable relative patterns. Unusual/control/Markdown strings,
 * URLs and token-like material collapse to the scope/action label instead. */
export function ruleDetail(view:Display,rule:NonNullable<GuardResult['matchedRule']>,tool:string,showPattern=true):Display {
  const project=rule.scope==='project';
  // Only known read operands of literal Bash commands can receive a matching
  // rule. Opaque commands cannot acquire any file rule or review privilege.
  const read=['read','read_image','grep','glob','bash'].includes(tool);
  const enAction={ask:'Ask for each call',review:'Ask the review model',allow:'Allow',deny:'Deny'}[rule.action];
  const zhAction={ask:'每次询问我',review:'由模型审批',allow:'放行',deny:'拦截'}[rule.action];
  const safe = showPattern && typeof rule.pattern==='string' && rule.pattern.length<=200 && /^[\p{L}\p{N} ._\/-]+(?:\/\*\*)?$/u.test(rule.pattern) &&
    !rule.pattern.startsWith('/') && !rule.pattern.split('/').includes('..') && !/(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|ASIA|AIza)[\w-]{5,}|[A-Za-z0-9_=-]{28,}/iu.test(rule.pattern);
  const pattern=safe ? ` · ${rule.pattern}` : '';
  const en=`${project?'Project':'Global'} file rule · ${read?'read':'write'} · ${enAction}${pattern}`;
  const zh=`${project?'项目':'全局'}文件规则 · ${read?'读取':'写入'} · ${zhAction}${pattern}`;
  return {en:`${en}\n${view.en}`,zh:`${zh}\n${view.zh}`,'zh-CN':`${zh}\n${view['zh-CN']}`};
}
const whyZh:Record<string,string> = {
  outside_read:'文件不在工作区或可信目录内。',outside_write:'此次写入超出了工作区或可信目录。',read_only_trust:'目标只被信任用于读取。',sandbox_escalation:'工具为此次操作申请更宽的文件权限；只影响本次调用。',
  unknown_tool:'未能验证此工具的静态策略，请确认其用途和影响。',unverified_execution_world:'无法确认工具来源或执行环境与本机文件系统一致。',opaque_shell:'无法证明整条命令仅执行已知的低风险操作。',
  publish_files:'此操作会向用户展示或共享文件。',batch_mutation:'此次操作会修改多项目标。',file_rule_ask:'命中的文件规则要求逐次人工确认，此次批准不会被记住。',
  restricted_read_channel:'命中的规则要求模型审批，但这种读取方式不支持单文件审批。请改用直接文件读取，或人工确认此次操作。',
  unreviewable_file_rule:'此次调用不具备单个普通文件的审批证据，需要人工确认。',
};
export function preview(exec: ToolExecution, cwd:string, summary:string, remember:boolean,segments?:string[],code='unknown_tool'): Display {
  const a = fields(exec.arguments);
  const lines = [`cwd: ${text(cwd,360)}`];
  if (a.workdir !== undefined) lines.push(`workdir: ${text(a.workdir,360)}`);
  for (const k of ['path','file_path','sandbox_permissions','provider','model','category','name','action','target','title','id','rrule']) {
    if (typeof a[k] === 'string') lines.push(`${k}: ${text(a[k],360)}`);
  }
  if(segments?.length)lines.push(`Segments / 操作分段: ${segments.slice(0,16).map(s=>text(s,40)).join(' → ')}`);
  const snippets: Record<string,string[]> = {bash:['command'],pwsh:['command'],run_code:['code'],edit:['old_string','new_string'],write:['content'],apply_patch:['input'],subagent:['description','prompt'],subagent_fork:['description','prompt'],team_route_delegate:['description','prompt'],reviewed_subagent:['description','prompt'],smart_subagent:['description','prompt'],send_message:['agent','message']};
  for (const k of snippets[exec.name] ?? []) if (typeof a[k] === 'string') lines.push(`${k}: ${text(a[k],550)}`);
  if(exec.name==='workflow') lines.push(`Workflow / 工作流: ${text(fields(a.meta).description,200)}\n${text(a.script,550)}`);
  if(exec.name==='present' && Array.isArray(a.files))for(const f of a.files.slice(0,4))lines.push(`File / 文件: ${text(fields(f).path,360)}`);
  if(exec.name==='web_fetch')lines.push(`URL: ${endpoint(a.url)}`);
  if(exec.name==='web_search' && Array.isArray(a.queries))for(const q of a.queries.slice(0,10))lines.push(`Query / 查询: ${text(q,160)}`);
  if(exec.name==='plugin_manager' && a.registry!==undefined)lines.push(`Registry / 软件源: ${endpoint(a.registry)}`);
  if(['schedule_create','schedule_edit'].includes(exec.name) && a.prompt!==undefined)lines.push(`Prompt / 将执行的指令: ${text(a.prompt,550)}`);
  if(exec.name==='subagent'||exec.name==='subagent_fork'||exec.name==='team_route_delegate') lines.push('A delegate can perform work independently. External agent runtimes may not pass their own actions through this gate. / 代理将独立执行任务；外部代理的内部操作可能不经过此审批。');
  if (exec.name === 'smart_subagent' || exec.name === 'reviewed_subagent') lines.push('Includes one router-selected native delegation for this task / 包含为本任务路由的一次原生委派');
  if (remember) lines.push('Remember: only this exact read, file version and project policy. Changes require approval again. / 记住仅限本项目、此文件版本和相同读取参数；改变后重新询问。');
  lines.push(`Tool call / 原始调用: ${text(exec.callId,96)} · Review its full arguments before approving. / 确认前请核对工具卡片中的完整参数。`);
  const hint = summary.includes('未选择审批模型')?'尚未选择审批模型。':summary.includes('模型审批超时')?'审批模型响应超时。':summary.includes('模型未能')?'审批模型未能放行该操作。':summary.includes('审批模型不可用')?'审批模型暂不可用。':'';
  const label=text(exec.name,80),zh=`${label} · ${whyZh[code]??'此次操作需要人工确认。'}${hint}\n${lines.join('\n')}`;
  return {en:`${label} · ${summary}\n${lines.join('\n')}`,zh,'zh-CN':zh};
}

interface Pending { detail:Display; remember:boolean; chosen?:'once'|'remember'|'reject' }

/** Keep the native policy, audit and cancellation seam. The richer blocking card is an
 * answerer ONLY for an exact request object we created. No remote decision endpoint. */
export function humanApprover(ctx:Context) {
  const pending = new WeakMap<ApprovalRequest,Pending>();
  ctx.on('approval/request',async (req,next):Promise<ApprovalOutcome> => {
    const p = pending.get(req);
    if (!p) return next();
    const ui = ctx.get('userQuestions');
    if (!ui) return next();
    const id = randomUUID(), approve = 'Allow once', reject = 'Reject', always = 'Remember this exact read';
    try {
      const reply = await ui.ask({agent:req.agent,signal:req.signal,questions:[{id,
        question:'Allow this operation?', detail:p.detail.en,
        options:[{label:reject},{label:approve},...(p.remember ? [{label:always}] : [])],
        intent:{kind:'approval',approve,reject,...(p.remember ? {always}:{}), subject:{name:'Tiered approval / 分级审批'},
          display:{detail:p.detail,question:{en:'Allow this operation?',zh:'允许这次操作吗？','zh-CN':'允许这次操作吗？'},approve:{en:approve,zh:'仅允许这一次','zh-CN':'仅允许这一次'}}},
      }]});
      if (req.signal?.aborted) return 'cancelled';
      const a = reply.answers?.[0];
      if (reply.answers.length !== 1 || a?.id !== id || a.custom !== undefined || a.selected?.length !== 1) return 'rejected';
      if (a.selected[0] === approve) { p.chosen='once'; return 'allowed-once'; }
      if (p.remember && a.selected[0] === always) { p.chosen='remember'; return 'allowed-once'; }
      if (a.selected[0] === reject) p.chosen='reject';
      return 'rejected';
    } catch (err) {
      if (req.signal?.aborted) return 'cancelled';
      // Only a missing UI (not a rejection, malformed reply or lost connection) may
      // delegate to the installation's native ACP/Web/terminal one-shot answerer.
      if (fields(err).code === 'NO_PROVIDER') return next();
      return 'unavailable';
    }
  },{prepend:true});
  return async (exec:ToolExecution,code:string,detail:Display,remember:boolean,signal:AbortSignal,rule?:GuardResult['matchedRule']) => {
    const service = ctx.get('approval');
    if (!service || !exec.agent) return {outcome:'unavailable' as const};
    const req:ApprovalRequest = {agent:exec.agent,toolName:exec.name,callId:exec.callId,
      reason:`Tiered approval: ${code}`,displayReason:rule ? ruleDetail(detail,rule,exec.name,false) : detail,signal};
    // Omit owner selectors from the request passed to channel-neutral approval
    // answerers (they may be machine-backed). Only the blocking owner card gets one.
    const p:Pending = {detail:rule ? ruleDetail(detail,rule,exec.name) : detail,remember};
    pending.set(req,p);
    try { const outcome = await service.request(req); return {outcome,chosen:p.chosen}; }
    finally { pending.delete(req); }
  };
}
