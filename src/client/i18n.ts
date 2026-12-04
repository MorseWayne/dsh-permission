import type { ClientLocaleServiceLike, LocaleSnapshotLike } from './types.ts'

export const LOCALE_NS = 'dsh-permission'

export type LocaleId = 'zh' | 'en'

export const zh = {
  'nav.title': '分级审批',
  'header.title': '分级审批',
  'header.subtitle': '按边界决定自动放行、模型复核、询问确认或直接拦截。',
  'status.active': '当前会话已启用',
  'status.defaultOnly': '设为默认预设',
  'status.inactive': '当前会话未启用',
  'status.noSession': '全局设置',
  'preset.noticeCurrent':
    '当前会话正在使用「{preset}」预设；此处改动会在使用「分级审批」预设的会话中生效。',
  'preset.noticeGlobal':
    '未定位到唯一项目会话，正在编辑全局设置；改动将在使用「分级审批」预设的会话中生效。',

  'tabs.label': '设置视图',
  'tabs.simple': '简洁',
  'tabs.advanced': '高级',

  'loading.text': '正在载入分级审批设置…',
  'error.loadFailed': '无法载入分级审批设置：{message}',
  'error.retry': '重新载入',
  'conflict.title': '设置或工作目录已发生变化',
  'conflict.body': '为避免覆盖其他地方的更改，你的草稿已保留，保存已暂停。请确认重新载入最新设置后再保存。',
  'conflict.reload': '重新载入最新设置',
  'conflict.confirmPrompt': '重新载入将放弃当前未保存的草稿（模式、文件规则、受信任目录与偏好），无法撤销。确定继续吗？',
  'conflict.confirmYes': '放弃草稿并重新载入',
  'conflict.confirmCancel': '保留草稿',
  'conflict.reloading': '正在载入最新设置…',
  'conflict.reloadFailed': '重新载入失败：{message}。你的草稿仍已保留，可稍后重试。',

  'scenario.title': '工作模式',
  'scenario.desc': '决定日常读写自动放行的范围；敏感路径与高风险命令始终受护栏保护。',
  'scenario.balanced.title': '常规开发',
  'scenario.balanced.badge': '默认',
  'scenario.balanced.short': '项目内放行，越界复核',
  'scenario.balanced.desc': '当前项目内读写直接放行；写入可写信任目录、删除文件或访问相邻项目交由复核。',
  'scenario.multi.title': '多仓协同',
  'scenario.multi.short': '含可写信任目录放行',
  'scenario.multi.desc': '当前项目与可写信任目录均直接放行，适合跨仓库联动开发；删改与越界仍受控。',
  'scenario.strict.title': '严格把关',
  'scenario.strict.short': '仅读取自动放行',
  'scenario.strict.desc': '仅读取自动放行，所有写入均送交复核；批量改写或高风险命令交由你确认。',
  'scenario.fast.title': '流畅开发',
  'scenario.fast.short': '减少打断，守住底线',
  'scenario.fast.desc': '项目与可写信任目录内尽量减少打断，允许较长的基础只读命令链，底线护栏不变。',

  'summary.title': '我的工作会如何处理',
  'summary.outcome.allow': '直接放行',
  'summary.outcome.review': '模型复核',
  'summary.outcome.reviewFallback': '转人工问你',
  'summary.outcome.ask': '先问我',
  'summary.outcome.deny': '始终拦截',

  'summary.allow.balanced': '当前项目内读写、只读信任目录读取，以及基础只读命令（如 ls、cat）。',
  'summary.allow.multi': '当前项目与可写信任目录读写、只读信任目录读取，以及基础只读命令。',
  'summary.allow.strict': '仅当前项目与受信任目录内读取，以及基础只读命令；写入不自动放行。',
  'summary.allow.fast': '当前项目与可写信任目录读写，以及较长的基础只读命令链。',

  'summary.review.balanced': '写入可写信任目录、单文件删除，以及相邻项目的单文件读写。',
  'summary.review.multi': '单文件删除，以及相邻项目的单文件读写。',
  'summary.review.strict': '当前项目与可写信任目录内的单文件写入、单文件删除，以及相邻项目单文件访问。',
  'summary.review.fast': '单文件删除，以及相邻项目的单文件读写。',
  'summary.review.noModelHint': '未配置复核模型时，以上操作将直接弹窗询问你。',

  'summary.ask.body':
    '写入只读信任目录（询问而非拦截）、工作区外文件、批量改写或删除、一般终端命令与发布文件。',
  'summary.deny.body':
    '凭据与密钥（.env、SSH 密钥、Token）、系统与 DSH 控制目录、危险终端命令及运行中插件源码写入。',

  'summary.rulesCountBoth': '自定义文件规则：全局 {global} 条，本项目 {project} 条',
  'summary.rulesCountGlobal': '自定义文件规则：全局 {global} 条',
  'summary.rulesCountNone': '自定义文件规则：未配置',
  'summary.manageRules': '管理规则',
  'summary.detailsToggle': '示例与规则说明',
  'summary.detailsHide': '收起说明',

  'summary.examplesTitle': '常见操作示例',
  'summary.examplesNote': '示例为场景默认；有文件规则请到高级页试测。',
  'summary.exReadWorkspace': '读取当前项目文件（src/index.ts）',
  'summary.exWriteWorkspace': '编辑当前项目文件（src/index.ts）',
  'summary.exWriteReadonlyDir': '写入只读信任目录文件',
  'summary.exRunShell': '运行构建或测试命令（npm test）',
  'summary.exSecret': '读取密钥或执行危险命令（.env / rm -rf）',
  'summary.precedenceTitle': '规则生效边界',
  'summary.precedenceScope':
    '自定义文件规则主要针对可验证的文件读写，不是任意终端命令的过滤器。',
  'summary.precedenceOrder':
    '项目规则优先于全局规则；受保护路径、敏感凭据与 DSH 原生沙盒始终优先，不会被规则绕过。',

  'reviewer.title': '独立复核模型',
  'reviewer.desc': '可选配置一个轻量快模型处理中等风险判定；留空、超时或异常时自动退回人工询问。',
  'reviewer.modelLabel': '复核模型',
  'reviewer.none': '不启用（所有复核项直接问我）',
  'reviewer.missingCurrent': '{provider} / {model}（当前目录未列出）',
  'reviewer.effortLabel': '推理强度',
  'reviewer.effortAuto': '自动（最低推理）',
  'reviewer.test': '测试连接',
  'reviewer.testing': '测试中…',
  'reviewer.refreshModels': '刷新列表',
  'reviewer.loadingModels': '载入中…',
  'reviewer.noModels': '未发现已配置的模型提供商，可在「模型」设置中添加。',
  'reviewer.testOk': '复核模型可用，已返回有效的结构化响应。',
  'reviewer.testFailed': '测试未通过：{reason}',
  'reviewer.privacy':
    '数据边界：复核请求仅发送脱敏后的操作分类、边界事实，以及你在高级设置中填写的自然语言审批偏好；绝不发送原始工具参数、文件内容、路径、命令原文或主对话历史。',

  'rules.title': '自定义文件规则',
  'rules.scopeNote':
    '适用范围：自定义文件规则主要针对可验证的文件读写，不是任意终端命令的过滤器，也无法绕过凭据保护或原生沙盒。',

  'trustedDirs.title': '受信任目录',
  'trustedDirs.desc':
    '在当前项目外额外放宽边界的本地绝对目录（最多 32 个，不可添加根目录）。只读信任会自动放行读取，写入仍会询问你而非直接拦截。此设置不会扩大 DSH 原生文件或终端沙盒权限。',
  'trustedDirs.empty': '尚未添加额外的受信任目录。',
  'trustedDirs.pathLabel': '绝对目录路径',
  'trustedDirs.pathPlaceholder': '例如 /home/user/workspace/shared-lib',
  'trustedDirs.modeLabel': '访问权限',
  'trustedDirs.modeRead': '只读信任',
  'trustedDirs.modeWrite': '可写信任',
  'trustedDirs.add': '添加目录',
  'trustedDirs.remove': '移除',
  'trustedDirs.errEmpty': '请输入绝对目录路径。',
  'trustedDirs.errRelative': '必须填写以 / 开头的绝对路径或盘符绝对路径。',
  'trustedDirs.errRoot': '不能将整个文件系统根目录设为受信任目录。',
  'trustedDirs.errDuplicate': '该目录已在受信任列表中。',
  'trustedDirs.errLimit': '最多只能添加 32 个受信任目录。',
  'trustedDirs.errControl': '路径中不能包含控制字符。',

  'prefs.title': '给模型的补充偏好',
  'prefs.desc':
    '仅在进入独立模型复核分支时生效（不改变静态护栏与自定义文件规则的直接判定）。用简短语句说明希望模型重点收紧或放宽的情形。',
  'prefs.disclosure':
    '此处内容会在复核阶段发送给所选模型提供商。切勿填写密码、密钥、Token 等任何凭据；过长或可疑内容会自动退回人工审批。',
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
  'grants.desc': '你在审批弹窗中选择「始终允许」后记录在本项目的授权条目（不显示原始路径或哈希摘要）。',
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
  'audit.nonPersistent': '仅内存保留，不落盘，不含原始参数与文件路径',
  'audit.colTool': '工具',
  'audit.colDecision': '判定',
  'audit.colSource': '来源',
  'audit.colCode': '规则码',
  'audit.colTime': '时间',
  'audit.ruleCode': '{scope}：{action}',
  'audit.ruleScope.project': '项目规则',
  'audit.ruleScope.global': '全局规则',
  'audit.ruleAction.allow': '直接放行',
  'audit.ruleAction.review': '模型复核',
  'audit.ruleAction.ask': '先问我',
  'audit.ruleAction.deny': '始终拦截',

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
  'actions.unsavedBlockedConflict': '存在版本冲突，需重新载入最新设置后才能保存',
  'actions.unsavedBlockedRuleForm': '请先提交或取消正在编辑的文件规则表单后再保存',
  'actions.saved': '设置已保存',
  'actions.discard': '放弃改动',
  'actions.save': '保存更改',
  'actions.saving': '保存中…',
} as const

export type LocaleKey = keyof typeof zh

export const en: Record<LocaleKey, string> = {
  'nav.title': 'Tiered approvals',
  'header.title': 'Tiered approvals',
  'header.subtitle': 'Control what runs automatically, goes to a reviewer model, asks you, or stays blocked.',
  'status.active': 'Active in this session',
  'status.defaultOnly': 'Default preset',
  'status.inactive': 'Inactive in this session',
  'status.noSession': 'Global settings',
  'preset.noticeCurrent':
    'Current session uses "{preset}". These settings take effect in sessions using the Tiered approvals preset.',
  'preset.noticeGlobal':
    'No single active session detected. You are editing global settings for Tiered approvals sessions.',

  'tabs.label': 'Settings view',
  'tabs.simple': 'Simple',
  'tabs.advanced': 'Advanced',

  'loading.text': 'Loading tiered approval settings…',
  'error.loadFailed': 'Could not load settings: {message}',
  'error.retry': 'Reload',
  'conflict.title': 'Settings or workspace changed',
  'conflict.body': 'Your draft is preserved and saving is paused to avoid overwriting newer changes. Reload the latest settings before saving.',
  'conflict.reload': 'Reload latest settings',
  'conflict.confirmPrompt': 'Reloading will discard your unsaved draft (mode, file rules, trusted directories, and preferences). Continue?',
  'conflict.confirmYes': 'Discard draft & reload',
  'conflict.confirmCancel': 'Keep draft',
  'conflict.reloading': 'Reloading latest settings…',
  'conflict.reloadFailed': 'Reload failed: {message}. Your draft is still preserved.',

  'scenario.title': 'Working mode',
  'scenario.desc': 'Sets how freely routine reads and edits run; protected paths and dangerous commands remain guarded.',
  'scenario.balanced.title': 'Balanced',
  'scenario.balanced.badge': 'Default',
  'scenario.balanced.short': 'Project open, edges reviewed',
  'scenario.balanced.desc': 'Allows reads and writes in the current project; reviews writes to writable trusted dirs, deletes, and adjacent projects.',
  'scenario.multi.title': 'Multi-repo',
  'scenario.multi.short': 'Project & writable dirs open',
  'scenario.multi.desc': 'Allows routine work across the current project and writable trusted directories; keeps deletes and external access gated.',
  'scenario.strict.title': 'Strict',
  'scenario.strict.short': 'Reads only auto-allowed',
  'scenario.strict.desc': 'Auto-allows reads only; sends single-file writes to review and asks you for batch mutations or risky commands.',
  'scenario.fast.title': 'Fast flow',
  'scenario.fast.short': 'Fewer prompts, keep guardrails',
  'scenario.fast.desc': 'Minimizes interruptions inside the project and writable trusted dirs, allowing longer safe read-only shell chains.',

  'summary.title': 'What happens to my work',
  'summary.outcome.allow': 'Auto-allow',
  'summary.outcome.review': 'Model review',
  'summary.outcome.reviewFallback': 'Asks you',
  'summary.outcome.ask': 'Ask me',
  'summary.outcome.deny': 'Always block',

  'summary.allow.balanced': 'Current project reads & writes, read-only trusted dir reads, and basic read-only shell commands (ls, cat).',
  'summary.allow.multi': 'Current project & writable trusted dir reads/writes, read-only trusted dir reads, and basic read-only shell.',
  'summary.allow.strict': 'Reads in the current project and trusted dirs plus basic read-only shell; no writes auto-allowed.',
  'summary.allow.fast': 'Current project & writable trusted dir reads/writes, plus longer safe read-only shell chains.',

  'summary.review.balanced': 'Writes to writable trusted dirs, single-file deletes, and single-file access in adjacent projects.',
  'summary.review.multi': 'Single-file deletes and single-file reads or writes in adjacent projects.',
  'summary.review.strict': 'Single-file writes in the project or writable trusted dirs, deletes, and adjacent-project file access.',
  'summary.review.fast': 'Single-file deletes and single-file reads or writes in adjacent projects.',
  'summary.review.noModelHint': 'Without a reviewer model configured, these actions ask you directly.',

  'summary.ask.body':
    'Writes to read-only trusted dirs (asks rather than blocks), files outside the workspace, batch edits/deletes, general shell commands, and publishing files.',
  'summary.deny.body':
    'Credentials & secrets (.env, SSH keys, tokens), system & DSH control dirs, destructive or remote shell commands, and writes to live linked plugin code.',

  'summary.rulesCountBoth': 'Custom file rules: {global} global, {project} in this project',
  'summary.rulesCountGlobal': 'Custom file rules: {global} global',
  'summary.rulesCountNone': 'Custom file rules: none configured',
  'summary.manageRules': 'Manage rules',
  'summary.detailsToggle': 'Examples & details',
  'summary.detailsHide': 'Hide details',

  'summary.examplesTitle': 'Examples under this mode',
  'summary.examplesNote': 'Examples show mode defaults; test paths in Advanced when custom file rules apply.',
  'summary.exReadWorkspace': 'Read a project file (src/index.ts)',
  'summary.exWriteWorkspace': 'Edit a project file (src/index.ts)',
  'summary.exWriteReadonlyDir': 'Edit a file in a read-only trusted directory',
  'summary.exRunShell': 'Run a build or test command (npm test)',
  'summary.exSecret': 'Read a secret or run destructive shell (.env / rm -rf)',
  'summary.precedenceTitle': 'Rule scope & precedence',
  'summary.precedenceScope':
    'Custom file rules target verifiable file reads and writes — they are not a filter for arbitrary shell commands.',
  'summary.precedenceOrder':
    'Project rules take priority over global rules; protected secrets, system paths, and DSH native sandboxes always win.',

  'reviewer.title': 'Independent reviewer model',
  'reviewer.desc': 'Optional lightweight model for medium-risk decisions. Falls back to asking you if unset, busy, or timed out.',
  'reviewer.modelLabel': 'Reviewer model',
  'reviewer.none': 'Disabled (ask me for every review item)',
  'reviewer.missingCurrent': '{provider} / {model} (not in active catalog)',
  'reviewer.effortLabel': 'Reasoning effort',
  'reviewer.effortAuto': 'Auto (least reasoning)',
  'reviewer.test': 'Test connection',
  'reviewer.testing': 'Testing…',
  'reviewer.refreshModels': 'Refresh list',
  'reviewer.loadingModels': 'Loading…',
  'reviewer.noModels': 'No configured model providers found. Add one in Models settings.',
  'reviewer.testOk': 'Reviewer responded with a valid structured verdict.',
  'reviewer.testFailed': 'Test failed: {reason}',
  'reviewer.privacy':
    'Data boundary: review requests send only sanitized operation categories, boundary facts, and any natural-language preferences entered in Advanced — never raw tool arguments, file contents or paths, commands, or conversation history.',

  'rules.title': 'Custom file rules',
  'rules.scopeNote':
    'Scope: custom file rules target verifiable file reads and writes — not a filter for arbitrary shell commands, and never bypassing secret or sandbox boundaries.',

  'trustedDirs.title': 'Trusted directories',
  'trustedDirs.desc':
    'Additional absolute directories outside the current project (up to 32; filesystem roots cannot be added). Read-only trust auto-allows reads and asks you before writing rather than blocking. This never expands DSH’s native file or shell sandbox.',
  'trustedDirs.empty': 'No additional trusted directories configured.',
  'trustedDirs.pathLabel': 'Absolute directory path',
  'trustedDirs.pathPlaceholder': 'e.g. /home/user/workspace/shared-lib',
  'trustedDirs.modeLabel': 'Access mode',
  'trustedDirs.modeRead': 'Read-only trust',
  'trustedDirs.modeWrite': 'Writable trust',
  'trustedDirs.add': 'Add directory',
  'trustedDirs.remove': 'Remove',
  'trustedDirs.errEmpty': 'Enter an absolute directory path.',
  'trustedDirs.errRelative': 'Path must be an absolute path.',
  'trustedDirs.errRoot': 'Filesystem root cannot be added as a trusted directory.',
  'trustedDirs.errDuplicate': 'This directory is already in the list.',
  'trustedDirs.errLimit': 'Up to 32 trusted directories are supported.',
  'trustedDirs.errControl': 'Path cannot contain control characters.',

  'prefs.title': 'Extra preferences for reviewer model',
  'prefs.desc':
    'Applies only in the independent model review lane (does not change static guardrails or custom file rules). State briefly what the reviewer should allow or ask about.',
  'prefs.disclosure':
    'Preferences entered here are sent to the selected reviewer provider during review. Never enter passwords, API keys, tokens, or secrets; suspicious or oversized text falls back to asking you.',
  'prefs.globalLabel': 'Global preferences',
  'prefs.globalPlaceholder': 'e.g. Ask me before deleting or moving files; allow read-only checks in adjacent projects.',
  'prefs.projectSectionTitle': 'Project preference override',
  'prefs.projectPath': 'Current project: {root}',
  'prefs.projectNoSession': 'Open a single active project session to configure a project-specific override.',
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
  'audit.nonPersistent': 'In-memory only, non-persistent, no raw arguments or file paths',
  'audit.colTool': 'Tool',
  'audit.colDecision': 'Decision',
  'audit.colSource': 'Source',
  'audit.colCode': 'Rule code',
  'audit.colTime': 'Time',
  'audit.ruleCode': '{scope}: {action}',
  'audit.ruleScope.project': 'Project rule',
  'audit.ruleScope.global': 'Global rule',
  'audit.ruleAction.allow': 'auto-allow',
  'audit.ruleAction.review': 'model review',
  'audit.ruleAction.ask': 'ask me',
  'audit.ruleAction.deny': 'always block',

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
  'actions.unsavedBlockedConflict': 'Reload the latest settings to resolve the conflict before saving',
  'actions.unsavedBlockedRuleForm': 'Finish or cancel the open file rule form before saving',
  'actions.saved': 'Changes saved',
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
