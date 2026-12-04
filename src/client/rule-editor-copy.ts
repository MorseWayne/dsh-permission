import type { FileRule } from '../shared/rules.ts'

export type RuleEditorLocale = 'zh' | 'en'

const zh = {
  'header.title': '文件规则',
  'header.priority': '匹配顺序：当前项目规则优先，其次全局规则，按从上到下第一条命中为准；未命中时按工作模式与内置护栏处理。内置敏感与系统路径保护始终生效，不会被自定义规则绕过。',

  'scope.tablistLabel': '规则生效范围',
  'scope.project': '当前项目',
  'scope.global': '全局规则',
  'scope.projectDesc': '仅对当前项目生效，优先于全局规则匹配。',
  'scope.projectPath': '项目目录：{root}',
  'scope.projectLockedTitle': '当前未关联唯一项目会话',
  'scope.projectLockedDesc': '打开单个项目会话后即可管理该项目的专属规则；你仍可以切换并编辑全局规则。',
  'scope.switchToGlobal': '查看全局规则',
  'scope.globalDesc': '对所有使用分级审批的项目生效，在当前项目规则之后按顺序匹配。',

  'list.count': '{count} / {max} 条规则',
  'list.add': '添加规则',
  'list.limitReached': '已达上限（32 条）',
  'list.reorderHint': '使用上下按钮调整匹配优先级，或在规则行按 Alt+↑ / ↓ 移动顺序。',
  'list.emptyProjectTitle': '当前项目还没有专属文件规则',
  'list.emptyProjectDesc': '项目规则会先于全局规则生效。适合为某个仓库放行生成目录，或对特定配置文件额外把关。',
  'list.emptyGlobalTitle': '还没有全局文件规则',
  'list.emptyGlobalDesc': '全局规则会作为默认补充应用于所有项目。未命中任何规则时，仍按所选工作模式与内置护栏判定。',
  'list.emptyCta': '添加第一条规则',

  'row.priorityLabel': '第 {index} 条',
  'row.kindFile': '文件',
  'row.kindDir': '目录',
  'row.moveUp': '将规则 {pattern} 上移一位',
  'row.moveDown': '将规则 {pattern} 下移一位',
  'row.edit': '编辑',
  'row.editAria': '编辑规则 {pattern}',
  'row.delete': '删除',
  'row.deleteAria': '删除规则 {pattern}',
  'row.matchedTag': '当前试测命中',

  'op.label': '操作类型',
  'op.read': '读取',
  'op.write': '写入',

  'kind.label': '匹配目标',
  'kind.file': '单个文件',
  'kind.directory': '整个目录（含子目录）',

  'action.label': '命中后的处理',
  'action.allow': '直接放行',
  'action.allowHint': '命中普通项目文件后直接放行；系统目录与敏感凭据仍受内置护栏保护。',
  'action.review': '模型复核',
  'action.reviewHint': '交由独立复核模型判断；未配置模型时自动转为询问你。',
  'action.ask': '每次询问',
  'action.askHint': '每次命中都弹出人工审批卡片由你确认。',
  'action.deny': '直接禁止',
  'action.denyHint': '直接拦截该操作，不进入复核或审批。',

  'form.addTitle': '新增{scope}规则',
  'form.editTitle': '编辑{scope}规则',
  'form.pathLabelFile': '项目内相对文件路径',
  'form.pathLabelDir': '项目内相对目录路径',
  'form.pathPlaceholderFile': '例如 config/production.json 或 package.json',
  'form.pathPlaceholderDir': '例如 src/generated 或 docs',
  'form.pathHint': '填写相对路径，不要以 / 或 . 开头；不支持通配符。隐藏敏感文件由内置护栏直接保护。',
  'form.effectivePattern': '最终规则路径：{pattern}',
  'form.submitAdd': '加入草稿',
  'form.submitSave': '更新草稿',
  'form.cancel': '取消',
  'form.stageHint': '先加入草稿，再预览或保存。',
  'form.switchToDir': '切换为整个目录',

  'err.empty': '请输入项目内的相对路径。',
  'err.tooLong': '规则路径长度不能超过 256 个字符。',
  'err.absolute': '请填写项目内的相对路径，不能以 / 或盘符开头。',
  'err.backslash': '请使用正斜杠 / 分隔路径，不要使用反斜杠 \\。',
  'err.leadingDotSlash': '请直接填写相对路径，不要以 ./ 或 ../ 开头。',
  'err.dotSegment': '路径分段不能以点（.）开头（例如 .env、.git 或 ..）；隐藏与敏感文件由内置护栏直接保护。',
  'err.trailingSlash': '路径不能以 / 结尾，也不能包含连续的 //。',
  'err.wildcard': '不支持 *、?、[ ] 等通配符；如需匹配整个目录，请选择「整个目录（含子目录）」。',
  'err.fileEndsWithGlob': '该路径以 /** 结尾，请切换为「整个目录（含子目录）」或去掉末尾的 /**。',
  'err.invalidChars': '路径仅支持字母、数字、下划线、连字符、点（非开头）和单个空格，不能包含末尾空格或特殊符号。',
  'err.duplicate': '当前范围已存在相同操作与路径的规则，上方规则会优先命中。',
  'err.limit': '当前范围最多只能保存 32 条规则。',

  'preview.title': '保存前试测路径',
  'preview.desc': '使用当前未保存草稿模拟判定一个具体文件路径（仅核验路径元数据，不会读取文件内容、修改文件或执行工具）。',
  'preview.noProject': '打开单个项目会话后，可在此试测草稿规则对具体文件路径的实际判定结果。',
  'preview.pendingForm': '当前有未加入草稿的规则编辑：请先加入草稿或取消编辑，再预览或保存。',
  'preview.pathLabel': '示例文件路径（相对当前项目）',
  'preview.pathPlaceholder': '例如 deploy/app.yml 或 src/generated/schema.ts',
  'preview.run': '试测判定',
  'preview.running': '试测中…',
  'preview.errEmpty': '请输入一个具体的相对文件路径后再试测。',
  'preview.errInvalid': '请输入具体的项目相对文件路径（不能包含通配符、反斜杠、控制字符、绝对路径或 ..）。',
  'preview.errFailed': '试测失败：{message}',
  'preview.resultLabel': '模拟结果',
  'preview.matchedRule': '命中{scope}规则：{pattern}',
  'preview.matchedFallback': '未命中自定义文件规则，按当前工作模式与内置护栏判定。',
  'preview.modelFallback': '当前未配置独立复核模型，实际执行时该操作会自动退回人工询问。',
  'preview.codeLabel': '判定依据：{reason}',
  'preview.scopeProject': '当前项目',
  'preview.scopeGlobal': '全局',

  'code.file_rule_allow': '命中自定义文件放行规则',
  'code.file_rule_ask': '命中自定义文件询问规则',
  'code.file_rule_deny': '命中自定义文件禁止规则',
  'code.unreviewable_file_rule': '文件规则要求复核，但该路径缺少可复核的现有普通文件依据，已转为人工询问',
  'code.restricted_read_channel': '命中自定义读取限制规则，已转为人工询问',
  'code.rule_project_allow': '命中当前项目放行规则',
  'code.rule_project_review': '命中当前项目复核规则',
  'code.rule_project_ask': '命中当前项目询问规则',
  'code.rule_project_deny': '命中当前项目禁止规则',
  'code.rule_global_allow': '命中全局放行规则',
  'code.rule_global_review': '命中全局复核规则',
  'code.rule_global_ask': '命中全局询问规则',
  'code.rule_global_deny': '命中全局禁止规则',
  'code.scoped_read': '位于允许的读取边界内',
  'code.scoped_write': '位于允许的写入边界内',
  'code.protected_path': '属于受内置护栏保护的敏感或系统路径',
  'code.unresolved_path': '路径无法安全解析或指向目录/非法目标',
  'code.linked_runtime_write': '目标位于当前运行态代码目录，禁止写入',
  'code.read_only_trust': '目标位于只读受信任目录，写入需人工确认',
  'code.outside_read': '目标超出当前项目与受信任目录边界',
  'code.outside_write': '目标超出当前项目与受信任目录边界',
  'code.review_outside_read': '读取相邻项目文件，进入复核分支',
  'code.review_outside_write': '写入相邻项目文件，进入复核分支',
  'code.review_workspace_read': '按当前规则对项目内读取进行复核',
  'code.review_workspace_write': '按当前策略对项目内写入进行复核',
  'code.review_trusted_read': '按当前规则对受信任目录读取进行复核',
  'code.review_trusted_write': '按当前策略对受信任目录写入进行复核',
  'code.review_workspace_remove': '删除项目内文件，进入复核分支',
  'code.review_trusted_remove': '删除受信任目录文件，进入复核分支',
  'code.batch_mutation': '批量文件变更需人工确认',
  'code.unknownRule': '由匹配的自定义文件规则判定（{code}）',
  'code.unknown': '由内置策略判定（{code}）',
} as const

export type RuleEditorCopyKey = keyof typeof zh

const en: Record<RuleEditorCopyKey, string> = {
  'header.title': 'File rules',
  'header.priority': 'Evaluation order: project rules run first, then global rules, first match from top to bottom. Unmatched paths fall back to your scenario and built-in guard. Built-in protections for sensitive and system paths always apply.',

  'scope.tablistLabel': 'Rule scope',
  'scope.project': 'This project',
  'scope.global': 'Global rules',
  'scope.projectDesc': 'Applies only to this project and runs before global rules.',
  'scope.projectPath': 'Project root: {root}',
  'scope.projectLockedTitle': 'No unique active project session',
  'scope.projectLockedDesc': 'Open a single active project session to edit project rules. You can still review and edit global rules.',
  'scope.switchToGlobal': 'View global rules',
  'scope.globalDesc': 'Applies across all projects using Tiered Approvals, evaluated after project rules.',

  'list.count': '{count} / {max} rules',
  'list.add': 'Add rule',
  'list.limitReached': 'Limit reached (32)',
  'list.reorderHint': 'Use the up/down buttons or press Alt+Up / Alt+Down on a row to reorder priority.',
  'list.emptyProjectTitle': 'No project-specific file rules yet',
  'list.emptyProjectDesc': 'Project rules run ahead of global rules. Use them to allow generated folders or require confirmation on sensitive project files.',
  'list.emptyGlobalTitle': 'No global file rules yet',
  'list.emptyGlobalDesc': 'Global rules apply across all projects as defaults. When no rule matches, your scenario and built-in guard decide.',
  'list.emptyCta': 'Add first rule',

  'row.priorityLabel': 'Rule {index}',
  'row.kindFile': 'File',
  'row.kindDir': 'Folder',
  'row.moveUp': 'Move rule {pattern} up',
  'row.moveDown': 'Move rule {pattern} down',
  'row.edit': 'Edit',
  'row.editAria': 'Edit rule {pattern}',
  'row.delete': 'Delete',
  'row.deleteAria': 'Delete rule {pattern}',
  'row.matchedTag': 'Matched preview',

  'op.label': 'Operation',
  'op.read': 'Read',
  'op.write': 'Write',

  'kind.label': 'Target',
  'kind.file': 'Single file',
  'kind.directory': 'Folder and subfolders',

  'action.label': 'When matched',
  'action.allow': 'Allow automatically',
  'action.allowHint': 'Allows ordinary matched project files automatically; built-in guardrails for sensitive and system paths still apply.',
  'action.review': 'Model review',
  'action.reviewHint': 'Sent to the independent reviewer model; asks you if none is configured.',
  'action.ask': 'Always ask',
  'action.askHint': 'Prompts you for explicit approval every time.',
  'action.deny': 'Always block',
  'action.denyHint': 'Blocks the operation immediately without review or prompt.',

  'form.addTitle': 'New {scope} rule',
  'form.editTitle': 'Edit {scope} rule',
  'form.pathLabelFile': 'Project-relative file path',
  'form.pathLabelDir': 'Project-relative folder path',
  'form.pathPlaceholderFile': 'e.g. config/production.json or package.json',
  'form.pathPlaceholderDir': 'e.g. src/generated or docs',
  'form.pathHint': 'Use a relative path without leading / or dot segments. Wildcards are not allowed; hidden and credential files remain protected by built-in rules.',
  'form.effectivePattern': 'Rule pattern: {pattern}',
  'form.submitAdd': 'Add to draft',
  'form.submitSave': 'Update draft',
  'form.cancel': 'Cancel',
  'form.stageHint': 'Add or update this rule in the draft before testing or saving.',
  'form.switchToDir': 'Switch to folder',

  'err.empty': 'Enter a project-relative path.',
  'err.tooLong': 'Rule pattern cannot exceed 256 characters.',
  'err.absolute': 'Use a relative path inside the project, not an absolute path.',
  'err.backslash': 'Use forward slashes (/), not backslashes (\\).',
  'err.leadingDotSlash': 'Enter a clean relative path without leading ./ or ../ prefixes.',
  'err.dotSegment': 'Path segments cannot start with a dot (such as .env, .git, or ..). Hidden and sensitive files stay protected by built-in guardrails.',
  'err.trailingSlash': 'Path cannot end with / or contain empty segments (//).',
  'err.wildcard': 'Wildcards (*, ?, [ ]) are not supported. Choose Folder and subfolders for a directory subtree.',
  'err.fileEndsWithGlob': 'This path ends with /**. Switch to Folder and subfolders or remove /**.',
  'err.invalidChars': 'Use letters, numbers, underscores, hyphens, inner dots, or single spaces only. Trailing spaces and special characters are not allowed.',
  'err.duplicate': 'A rule with the same operation and path already exists in this scope.',
  'err.limit': 'Up to 32 rules are allowed per scope.',

  'preview.title': 'Test a path before saving',
  'preview.desc': 'Simulates how your current unsaved draft evaluates one concrete path. Only checks path metadata; never reads file contents, writes files, or executes tools.',
  'preview.noProject': 'Open a single active project session to simulate how draft rules evaluate a concrete file path.',
  'preview.pendingForm': 'A rule edit is open. Add or update it in the draft (or cancel) before testing or saving.',
  'preview.pathLabel': 'Example file path (relative to project)',
  'preview.pathPlaceholder': 'e.g. deploy/app.yml or src/generated/schema.ts',
  'preview.run': 'Test path',
  'preview.running': 'Testing…',
  'preview.errEmpty': 'Enter a concrete project-relative file path to test.',
  'preview.errInvalid': 'Enter a concrete project-relative file path (no wildcards, backslashes, control characters, absolute paths, or ..).',
  'preview.errFailed': 'Preview failed: {message}',
  'preview.resultLabel': 'Simulated decision',
  'preview.matchedRule': 'Matched {scope} rule: {pattern}',
  'preview.matchedFallback': 'No custom file rule matched. Decided by your active scenario and built-in guard.',
  'preview.modelFallback': 'No reviewer model is configured, so runtime execution will ask you instead.',
  'preview.codeLabel': 'Reason: {reason}',
  'preview.scopeProject': 'project',
  'preview.scopeGlobal': 'global',

  'code.file_rule_allow': 'Allowed by a custom file rule',
  'code.file_rule_ask': 'Human approval required by a custom file rule',
  'code.file_rule_deny': 'Blocked by a custom file rule',
  'code.unreviewable_file_rule': 'File rule requested review, but the target lacks an existing regular file to review; asking you instead',
  'code.restricted_read_channel': 'Restricted by a custom read rule; asking you instead',
  'code.rule_project_allow': 'Matched a project allow rule',
  'code.rule_project_review': 'Matched a project review rule',
  'code.rule_project_ask': 'Matched a project ask rule',
  'code.rule_project_deny': 'Matched a project block rule',
  'code.rule_global_allow': 'Matched a global allow rule',
  'code.rule_global_review': 'Matched a global review rule',
  'code.rule_global_ask': 'Matched a global ask rule',
  'code.rule_global_deny': 'Matched a global block rule',
  'code.scoped_read': 'Inside the allowed read boundary',
  'code.scoped_write': 'Inside the allowed write boundary',
  'code.protected_path': 'Protected sensitive or system path (built-in guardrail)',
  'code.unresolved_path': 'Path could not be safely resolved or points to a directory',
  'code.linked_runtime_write': 'Active runtime source directory cannot be modified',
  'code.read_only_trust': 'Target is inside a read-only trusted directory',
  'code.outside_read': 'Target is outside the project and trusted directories',
  'code.outside_write': 'Target is outside the project and trusted directories',
  'code.review_outside_read': 'Reading a file in an adjacent project requires review',
  'code.review_outside_write': 'Writing a file in an adjacent project requires review',
  'code.review_workspace_read': 'Policy sends this project file read to review',
  'code.review_workspace_write': 'Policy sends this project file write to review',
  'code.review_trusted_read': 'Policy sends this trusted directory read to review',
  'code.review_trusted_write': 'Policy sends this trusted directory write to review',
  'code.review_workspace_remove': 'Removing a project file requires review',
  'code.review_trusted_remove': 'Removing a trusted directory file requires review',
  'code.batch_mutation': 'Batch file changes require explicit confirmation',
  'code.unknownRule': 'Decided by matched custom file rule ({code})',
  'code.unknown': 'Decided by built-in policy ({code})',
}

export const RULE_EDITOR_DICTIONARIES: Record<RuleEditorLocale, Record<RuleEditorCopyKey, string>> = {
  zh,
  en,
}

export function copyText(
  locale: RuleEditorLocale,
  key: RuleEditorCopyKey,
  params?: Record<string, string | number>,
): string {
  const dict = locale === 'en' ? en : zh
  let template = dict[key] ?? zh[key]
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      template = template.replaceAll(`{${name}}`, String(value))
    }
  }
  return template
}

export function actionLabel(locale: RuleEditorLocale, action: FileRule['action']): string {
  return copyText(locale, `action.${action}`)
}

export function actionHint(locale: RuleEditorLocale, action: FileRule['action']): string {
  return copyText(locale, `action.${action}Hint`)
}

export function operationLabel(locale: RuleEditorLocale, op: FileRule['operation']): string {
  return copyText(locale, op === 'read' ? 'op.read' : 'op.write')
}

export function scopeLabel(locale: RuleEditorLocale, scope: 'global' | 'project'): string {
  return copyText(locale, scope === 'project' ? 'preview.scopeProject' : 'preview.scopeGlobal')
}

export function explainPreviewCode(
  locale: RuleEditorLocale,
  code: string,
  hasMatchedRule = false,
): string {
  const key = `code.${code}` as RuleEditorCopyKey
  if (Object.hasOwn(zh, key)) {
    return copyText(locale, key)
  }
  // Support alternative rule code prefixes gracefully if ever emitted.
  const ruleMatch = /^(?:file_)?rule_(project|global)_(allow|review|ask|deny)$/.exec(code)
  if (ruleMatch) {
    const normalizedKey = `code.rule_${ruleMatch[1]}_${ruleMatch[2]}` as RuleEditorCopyKey
    if (Object.hasOwn(zh, normalizedKey)) return copyText(locale, normalizedKey)
  }
  return copyText(locale, hasMatchedRule ? 'code.unknownRule' : 'code.unknown', { code })
}
