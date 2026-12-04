import type { ClientLocaleServiceLike, LocaleSnapshotLike } from './types.ts'

export const LOCALE_NS = 'dsh-permission'

export type LocaleId = 'zh' | 'en'

export const zh = {
  'nav.title': '分级审批',
  'header.title': '分级审批',
  'header.subtitle': '常规操作按规则直接放行，越界或敏感变更交给独立模型复核或交由你决定。',
  'status.active': '当前会话已启用',
  'status.defaultOnly': '设为默认预设',
  'status.inactive': '当前会话未启用',
  'status.noSession': '全局设置',
  'preset.noticeCurrent': '当前会话正在使用「{preset}」预设；此处改动会在使用「分级审批」预设的会话中生效。',
  'preset.noticeGlobal': '当前未定位到唯一项目会话，你正在编辑全局设置；在使用「分级审批」预设的会话中生效。',

  'loading.text': '正在载入分级审批设置…',
  'error.loadFailed': '无法载入分级审批设置：{message}',
  'error.retry': '重新载入',
  'conflict.title': '设置或当前工作目录已发生变化',
  'conflict.body': '为避免覆盖其他地方的更改，你的草稿已保留。请先载入最新设置后再确认保存。',
  'conflict.reload': '载入最新设置',

  'scenario.title': '工作模式',
  'scenario.desc': '选择规则放行、模型复核与人工确认之间的平衡点。',
  'scenario.balanced.title': '常规开发',
  'scenario.balanced.badge': '推荐',
  'scenario.balanced.desc': '当前项目内读写直接放行；写入受信任目录、删除文件或访问相邻项目交由复核。',
  'scenario.multi.title': '多仓协同',
  'scenario.multi.desc': '当前项目与已信任的写入目录均直接放行，适合跨仓库联动开发；删改与越界仍受控。',
  'scenario.strict.title': '严格把关',
  'scenario.strict.desc': '仅读操作自动放行，项目内写入也会送交复核；批量改写或高风险命令仍由你确认。',
  'scenario.fast.title': '流畅开发',
  'scenario.fast.desc': '项目与可写信任目录内尽量减少打断，高风险命令、删库与越界访问仍强制确认。',
  'scenario.meter.rule': '规则',
  'scenario.meter.model': '复核',
  'scenario.meter.human': '人工',

  'reviewer.title': '独立复核模型',
  'reviewer.desc': '可选配置一个轻量快模型，仅处理中等风险判定；未配置或超时失败时自动退回人工确认。',
  'reviewer.modelLabel': '复核模型',
  'reviewer.none': '不启用独立模型（全部需复核项直接问我）',
  'reviewer.missingCurrent': '{provider} / {model}（当前目录未列出）',
  'reviewer.effortLabel': '推理强度',
  'reviewer.effortAuto': '自动（最低推理）',
  'reviewer.test': '测试连接',
  'reviewer.testing': '测试中…',
  'reviewer.refreshModels': '刷新列表',
  'reviewer.loadingModels': '正在获取可用模型…',
  'reviewer.noModels': '未发现已配置的模型提供商，可在「模型」设置中添加。',
  'reviewer.testOk': '复核模型可用，已返回有效的结构化响应。',
  'reviewer.testFailed': '测试未通过：{reason}',
  'reviewer.privacy': '数据边界：复核请求仅发送脱敏后的操作分类、边界事实，以及你在下方填写的自然语言审批偏好；绝不发送原始工具参数、文件内容、路径、命令原文或主对话历史。',

  'advanced.toggle': '高级设置',
  'advanced.summaryDirs': '{count} 个受信任目录',
  'advanced.summaryOverride': '已设置项目覆盖偏好',
  'advanced.summaryGlobalPref': '已设置全局偏好',
  'advanced.summaryGrants': '{count} 条项目已记住批准',
  'advanced.summaryDefault': '受信任目录、审批偏好与会话记录',

  'trustedDirs.title': '受信任目录',
  'trustedDirs.desc': '允许在当前项目外访问的本地绝对目录（最多 32 个），不可添加文件系统根目录。此设置仅调整分级审批的边界判定，不会扩大 DSH 原生文件或终端沙盒权限。',
  'trustedDirs.empty': '尚未添加额外的受信任目录。',
  'trustedDirs.pathLabel': '绝对目录路径',
  'trustedDirs.pathPlaceholder': '例如 /home/user/workspace/shared-lib',
  'trustedDirs.modeLabel': '访问权限',
  'trustedDirs.modeRead': '只读',
  'trustedDirs.modeWrite': '可写',
  'trustedDirs.add': '添加目录',
  'trustedDirs.remove': '移除',
  'trustedDirs.errEmpty': '请输入绝对目录路径。',
  'trustedDirs.errRelative': '必须填写以 / 开头的绝对路径或盘符绝对路径。',
  'trustedDirs.errRoot': '不能将整个文件系统根目录设为受信任目录。',
  'trustedDirs.errDuplicate': '该目录已在受信任列表中。',
  'trustedDirs.errLimit': '最多只能添加 32 个受信任目录。',
  'trustedDirs.errControl': '路径中不能包含控制字符。',

  'prefs.title': '审批偏好（自然语言）',
  'prefs.desc': '仅在进入独立模型复核分支时生效（不改变静态护栏的直接放行或拦截规则）。用简洁规则说明你希望模型重点收紧或放宽的复核情形。',
  'prefs.disclosure': '注意：此处填写的自然语言偏好会在复核阶段发送给所选模型提供商。切勿填写密码、密钥、Token 等任何凭据；过长或可疑内容会自动退回人工审批。',
  'prefs.globalLabel': '全局偏好',
  'prefs.globalPlaceholder': '例如：涉及删除或移动文件时先问我；跨相邻项目的只读查看可从宽放行。',
  'prefs.projectSectionTitle': '当前项目覆盖偏好',
  'prefs.projectPath': '当前项目：{root}',
  'prefs.projectNoSession': '打开唯一激活的项目会话后，可为单个项目配置独立的偏好覆盖。',
  'prefs.projectToggle': '为当前项目单独覆盖偏好',
  'prefs.projectInheriting': '当前继承全局偏好，不会改写或合并全局配置。',
  'prefs.projectOverrideLabel': '项目专属偏好（覆盖全局）',
  'prefs.projectOverridePlaceholder': '仅对当前项目生效；留空覆盖将向复核模型传入空偏好。',
  'prefs.charCount': '{used} / {max}',
  'prefs.errTooLong': '偏好内容不能超过 2048 个字符。',

  'grants.title': '本项目已记住的批准',
  'grants.desc': '你在审批卡片中选择「始终允许」后记录在本项目的授权条目（不显示原始路径或哈希摘要）。',
  'grants.count': '当前项目已记住 {count} 项批准',
  'grants.clear': '清除已记住批准',
  'grants.confirmPrompt': '确定清除本项目的 {count} 项已记住批准吗？清除后相关操作会重新询问。',
  'grants.confirmYes': '确认清除',
  'grants.confirmCancel': '取消',
  'grants.clearing': '清除中…',
  'grants.cleared': '已清除当前项目的记住批准。',

  'audit.title': '本会话近期判定',
  'audit.desc': '仅查看当前会话最近 32 条脱敏判定摘要。记录仅保存在宿主内存中，重启或切换会话后不保留。',
  'audit.open': '查看近期判定',
  'audit.close': '收起',
  'audit.refresh': '刷新',
  'audit.loading': '正在读取本会话记录…',
  'audit.empty': '当前会话尚无分级审批判定记录。',
  'audit.nonPersistent': '仅内存保留 · 不落盘 · 不含参数与文件路径',
  'audit.colTool': '工具',
  'audit.colDecision': '判定',
  'audit.colSource': '来源',
  'audit.colCode': '规则码',
  'audit.colTime': '时间',

  'decision.allow': '放行',
  'decision.deny': '拦截',
  'decision.cancel': '取消',
  'source.guard': '静态规则',
  'source.model': '独立模型',
  'source.human': '人工审批',
  'source.remember': '已记住批准',
  'source.transport': '通道校验',
  'source.system': '系统保护',

  'actions.unsaved': '有未保存的更改',
  'actions.saved': '设置已保存',
  'actions.discard': '放弃改动',
  'actions.save': '保存设置',
  'actions.saving': '保存中…',
} as const

export type LocaleKey = keyof typeof zh

export const en: Record<LocaleKey, string> = {
  'nav.title': 'Tiered approvals',
  'header.title': 'Tiered approvals',
  'header.subtitle': 'Routine actions pass by rule; cross-boundary or sensitive edits go to an independent reviewer or ask you.',
  'status.active': 'Active in current session',
  'status.defaultOnly': 'Default preset',
  'status.inactive': 'Inactive in current session',
  'status.noSession': 'Global settings',
  'preset.noticeCurrent': 'Current session uses "{preset}". These settings apply when a session uses the Tiered approvals preset.',
  'preset.noticeGlobal': 'No single active session identified. You are editing global settings applied to Tiered approvals sessions.',

  'loading.text': 'Loading tiered approval settings…',
  'error.loadFailed': 'Could not load settings: {message}',
  'error.retry': 'Reload',
  'conflict.title': 'Settings or workspace changed',
  'conflict.body': 'Your unsaved edits were preserved to prevent overwriting newer changes. Reload the latest state before saving.',
  'conflict.reload': 'Reload latest',

  'scenario.title': 'Working posture',
  'scenario.desc': 'Choose the balance between static rules, independent model review, and human prompts.',
  'scenario.balanced.title': 'Balanced',
  'scenario.balanced.badge': 'Recommended',
  'scenario.balanced.desc': 'Allows routine reads and writes in the current project; reviews writes to trusted directories, deletes, and adjacent-project access.',
  'scenario.multi.title': 'Multi-repo',
  'scenario.multi.desc': 'Allows routine work across the current project and writable trusted directories; keeps deletes and external access gated.',
  'scenario.strict.title': 'Strict',
  'scenario.strict.desc': 'Auto-allows reads only; sends project writes to review and asks you for batch mutations or risky commands.',
  'scenario.fast.title': 'Fast flow',
  'scenario.fast.desc': 'Minimizes interruptions inside the project and writable trusted directories while still gating risky commands and outside access.',
  'scenario.meter.rule': 'Rules',
  'scenario.meter.model': 'Review',
  'scenario.meter.human': 'You',

  'reviewer.title': 'Independent reviewer model',
  'reviewer.desc': 'Optional lightweight model for medium-risk calls. Falls back to asking you if unset, busy, or timed out.',
  'reviewer.modelLabel': 'Reviewer model',
  'reviewer.none': 'Disabled (ask me for every reviewable action)',
  'reviewer.missingCurrent': '{provider} / {model} (not in active catalog)',
  'reviewer.effortLabel': 'Reasoning effort',
  'reviewer.effortAuto': 'Auto (least reasoning)',
  'reviewer.test': 'Test connection',
  'reviewer.testing': 'Testing…',
  'reviewer.refreshModels': 'Refresh list',
  'reviewer.loadingModels': 'Loading available models…',
  'reviewer.noModels': 'No configured model providers found. Add one in Models settings.',
  'reviewer.testOk': 'Reviewer responded with a valid structured verdict.',
  'reviewer.testFailed': 'Test failed: {reason}',
  'reviewer.privacy': 'Data boundary: review requests send only sanitized operation categories, boundary facts, and any natural-language preferences you enter below — never raw tool arguments, file contents or paths, commands, or conversation history.',

  'advanced.toggle': 'Advanced settings',
  'advanced.summaryDirs': '{count} trusted directories',
  'advanced.summaryOverride': 'Project preference override active',
  'advanced.summaryGlobalPref': 'Global preference set',
  'advanced.summaryGrants': '{count} remembered approvals',
  'advanced.summaryDefault': 'Trusted directories, preferences, and session audit',

  'trustedDirs.title': 'Trusted directories',
  'trustedDirs.desc': 'Additional absolute directories allowed outside the current project (up to 32). Filesystem roots cannot be added. Trusting a directory only widens Tiered approvals checks and does not expand DSH’s underlying file or shell sandbox.',
  'trustedDirs.empty': 'No additional trusted directories configured.',
  'trustedDirs.pathLabel': 'Absolute directory path',
  'trustedDirs.pathPlaceholder': 'e.g. /home/user/workspace/shared-lib',
  'trustedDirs.modeLabel': 'Access mode',
  'trustedDirs.modeRead': 'Read only',
  'trustedDirs.modeWrite': 'Read & write',
  'trustedDirs.add': 'Add directory',
  'trustedDirs.remove': 'Remove',
  'trustedDirs.errEmpty': 'Enter an absolute directory path.',
  'trustedDirs.errRelative': 'Path must be an absolute path.',
  'trustedDirs.errRoot': 'Filesystem root cannot be added as a trusted directory.',
  'trustedDirs.errDuplicate': 'This directory is already in the list.',
  'trustedDirs.errLimit': 'Up to 32 trusted directories are supported.',
  'trustedDirs.errControl': 'Path cannot contain control characters.',

  'prefs.title': 'Approval preferences (natural language)',
  'prefs.desc': 'Applies only in the independent model review lane (does not change static allow/deny guard rules). Describe what the reviewer should ask about or allow.',
  'prefs.disclosure': 'Note: preferences entered here are sent to the selected reviewer provider during review. Never enter passwords, API keys, tokens, or secrets; suspicious or oversized text falls back to asking you.',
  'prefs.globalLabel': 'Global preferences',
  'prefs.globalPlaceholder': 'e.g. Ask me before deleting or moving files; allow read-only checks in adjacent projects.',
  'prefs.projectSectionTitle': 'Project preference override',
  'prefs.projectPath': 'Current project: {root}',
  'prefs.projectNoSession': 'Open a single active project session to configure an override specific to that project.',
  'prefs.projectToggle': 'Override global preferences for this project',
  'prefs.projectInheriting': 'Inheriting global preferences. Global settings stay separate and are never merged.',
  'prefs.projectOverrideLabel': 'Project-specific preferences (overrides global)',
  'prefs.projectOverridePlaceholder': 'Applies only to this project; an empty override sends blank preferences for this project.',
  'prefs.charCount': '{used} / {max}',
  'prefs.errTooLong': 'Preferences cannot exceed 2048 characters.',

  'grants.title': 'Remembered approvals for this project',
  'grants.desc': 'Entries saved when you chose "Always allow" for this project. Raw paths and grant digests are never shown.',
  'grants.count': '{count} remembered approval(s) in this project',
  'grants.clear': 'Revoke remembered approvals',
  'grants.confirmPrompt': 'Revoke all {count} remembered approval(s) for this project? Those actions will ask again.',
  'grants.confirmYes': 'Revoke',
  'grants.confirmCancel': 'Cancel',
  'grants.clearing': 'Revoking…',
  'grants.cleared': 'Remembered approvals for this project were revoked.',

  'audit.title': 'Recent session decisions',
  'audit.desc': 'Up to 32 sanitized decision summaries from the current session. Stored in host memory only and cleared on restart.',
  'audit.open': 'Show recent decisions',
  'audit.close': 'Hide',
  'audit.refresh': 'Refresh',
  'audit.loading': 'Loading session decisions…',
  'audit.empty': 'No tiered approval decisions recorded in this session yet.',
  'audit.nonPersistent': 'In-memory only · Non-persistent · No arguments or file paths',
  'audit.colTool': 'Tool',
  'audit.colDecision': 'Decision',
  'audit.colSource': 'Source',
  'audit.colCode': 'Rule code',
  'audit.colTime': 'Time',

  'decision.allow': 'Allowed',
  'decision.deny': 'Blocked',
  'decision.cancel': 'Cancelled',
  'source.guard': 'Static rule',
  'source.model': 'Reviewer',
  'source.human': 'Human',
  'source.remember': 'Remembered',
  'source.transport': 'Transport',
  'source.system': 'System',

  'actions.unsaved': 'Unsaved changes',
  'actions.saved': 'Settings saved',
  'actions.discard': 'Discard',
  'actions.save': 'Save changes',
  'actions.saving': 'Saving…',
}

export const DICTIONARIES: Record<LocaleId, Record<LocaleKey, string>> = { zh, en }

export function resolveLocaleId(snapshot: LocaleSnapshotLike | string | undefined): LocaleId {
  const raw =
    typeof snapshot === 'string'
      ? snapshot
      : snapshot?.active ??
        snapshot?.id ??
        snapshot?.locale ??
        (typeof navigator !== 'undefined' ? navigator.language : 'zh')
  return raw.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

export function formatMessage(
  locale: LocaleId,
  key: LocaleKey,
  params?: Record<string, string | number>,
): string {
  const template = DICTIONARIES[locale][key] ?? DICTIONARIES.en[key] ?? key
  if (!params) return template
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, token: string) =>
    Object.hasOwn(params, token) ? String(params[token]) : `{${token}}`,
  )
}

export function readCurrentLocale(service: ClientLocaleServiceLike | undefined): LocaleId {
  if (!service) return resolveLocaleId(undefined)
  const snapshot = service.getLocale?.() ?? service.getSnapshot?.()
  return resolveLocaleId(snapshot)
}

export function translateTestReason(locale: LocaleId, reason: string): string {
  if (locale === 'en') return reason
  const map: Record<string, string> = {
    'The reviewer returned a valid structured response.': '复核模型已返回有效的结构化响应。',
    'Select a configured reviewer provider and model.': '请先选择已配置的提供商和模型。',
    'The selected reviewer model is not in the active catalog.': '所选模型不在当前可用模型目录中。',
    'The selected effort is not supported by this reviewer model.': '所选推理强度不被该模型支持。',
    'The reviewer timed out. Request human review.': '复核模型响应超时。',
    'The reviewer is busy. Request human review.': '复核通道繁忙，请稍后再试。',
    'Review was cancelled.': '测试已取消。',
    'The reviewer is unavailable or returned an invalid response. Request human review.':
      '复核模型不可用或返回了无效响应。',
  }
  return map[reason] ?? reason
}
