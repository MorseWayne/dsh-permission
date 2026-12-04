import path from 'node:path'
import { parseRules, type FileRule, type MatchedRule } from '../shared/rules.ts'
import { decision, stronger, type GuardConfig, type GuardResult } from './guard-types.ts'
import { inside, PathGate, type FileTarget } from './paths.ts'

type BoundRule = { rule: MatchedRule; lexical: string; canonical: string | undefined; tree: boolean }
type Operation = FileRule['operation']

/** One bound rule list per operation per classify call; never cache across a
 * manifest revision or filesystem change. First match per spelling, project
 * then global. `allow` cannot gain scope through a configured symlink. */
export class FileRules {
  private readonly ordered: { rule: FileRule; scope: MatchedRule['scope'] }[]
  private readonly cache = new Map<Operation, Promise<BoundRule[]>>()
  private readonly paths: PathGate
  constructor(config: GuardConfig, paths: PathGate) {
    this.paths = paths
    this.ordered = [
      ...parseRules(config.projectRules === undefined ? [] : config.projectRules).map((rule) => ({
        rule,
        scope: 'project' as const,
      })),
      ...parseRules(config.globalRules === undefined ? [] : config.globalRules).map((rule) => ({
        rule,
        scope: 'global' as const,
      })),
    ]
  }
  private async bind(op: Operation): Promise<BoundRule[]> {
    const out: BoundRule[] = []
    for (const { rule, scope } of this.ordered) {
      if (rule.operation !== op) continue
      const tree = rule.pattern.endsWith('/**'),
        prefix = tree ? rule.pattern.slice(0, -3) : rule.pattern
      const lexical = path.join(this.paths.root, prefix)
      const canonical = rule.action === 'allow' ? lexical : await this.paths.resolveRuleAnchor(prefix)
      out.push({
        rule: { id: rule.id, scope, pattern: rule.pattern, action: rule.action },
        lexical,
        canonical,
        tree,
      })
    }
    return out
  }
  hasReadRestrictions(): boolean {
    return this.ordered.some((r) => r.rule.operation === 'read' && r.rule.action !== 'allow')
  }
  async decide(
    t: FileTarget,
    op: Operation,
    baseline: GuardResult,
    single: boolean,
    remove: boolean,
  ): Promise<GuardResult> {
    if (!this.ordered.length || baseline.action === 'deny') return baseline
    if (!this.cache.has(op)) this.cache.set(op, this.bind(op))
    const bound = await this.cache.get(op)!
    const on = (p: string, canonical: boolean) => {
      if (!inside(this.paths.root, p)) return baseline
      const winner = bound.find((b) => {
        const anchor = canonical ? b.canonical : b.lexical
        if (anchor === undefined || !inside(this.paths.root, anchor)) return false
        return b.tree ? p.startsWith(anchor + path.sep) : p === anchor
      })
      return winner ? apply(winner.rule, baseline, t, op, single, remove) : baseline
    }
    const physical = on(t.abs, true)
    // Compare the invoked and resolved names independently: an allow on the
    // alias cannot skip the real file's deny/review, nor can a canonical allow
    // override an explicit restriction on the spelled path. For an unaliased
    // input still check its lexical spelling when configured anchors are links.
    const literal = on(t.lexical, false)
    // For a genuine alias with a default restrictive baseline on one spelling,
    // that baseline, not the ignored permissive match, explains the decision.
    if (physical.action === literal.action) {
      // A restriction on only one spelling can retain an outside ask while
      // ruling out replay of an old native grant for the other spelling.
      if (!!physical.rememberable !== !!literal.rememberable)
        return physical.rememberable ? literal : physical
      return physical.matchedRule ? physical : literal
    }
    return stronger(physical, literal)
  }

  /** Only narrow alternate certified read channels. A search/Bash call does
   * not acquire a per-file allow or a fabricated single-native-file review. */
  async restrictRead(t: FileTarget): Promise<GuardResult | undefined> {
    const r = await this.decide(
      t,
      'read',
      decision('allow', 'scoped_read', 'Bounded file read.'),
      true,
      false,
    )
    if (r.action === 'review')
      return decision(
        'ask',
        'restricted_read_channel',
        'A file rule requires review. Use a direct file read, or obtain human approval for this operation.',
      )
    return r.action === 'allow' ? undefined : r
  }
}

function apply(
  rule: MatchedRule,
  baseline: GuardResult,
  t: FileTarget,
  op: Operation,
  single: boolean,
  remove: boolean,
): GuardResult {
  // A rule may replace scenario defaults only for a single non-destructive
  // workspace operation. Floor all other classes (including read-only trust,
  // outside writes, removals, multi-target moves/batches) at the static result.
  const constrained = !single || remove || t.scope === 'readonly' || t.scope === 'outside'
  // Even when an outside human-approval floor prevents the rule from using
  // the reviewer, a prior remembered grant may not skip this restriction.
  if (rule.action !== 'allow' && baseline.rememberable) baseline = { ...baseline, rememberable: false }
  let result: GuardResult
  if (rule.action === 'review') {
    // Keep existing closed review codes (especially removal). Never label an
    // outside operation, batch, or absent read as a bounded workspace review.
    if (baseline.action === 'review') result = { ...baseline, rememberable: false }
    else if (!single || (t.kind === 'absent' && op === 'read'))
      return stronger(
        baseline,
        decision(
          'ask',
          'unreviewable_file_rule',
          'The requested rule review lacks evidence for a single regular file operation.',
        ),
      )
    else if (t.scope === 'workspace' || t.scope === 'trusted')
      result = decision(
        'review',
        `review_${t.scope}_${op}`,
        'Review a bounded file operation under the configured file policy.',
      )
    else return baseline
  } else {
    result = decision(
      rule.action,
      `file_rule_${rule.action}`,
      {
        deny: 'The configured file rule denies this operation.',
        ask: 'The configured file rule requires human approval for this operation.',
        allow: 'The configured file rule allows this bounded operation.',
      }[rule.action],
    )
  }
  if (constrained && baseline.action !== result.action && stronger(result, baseline) === baseline)
    return baseline
  return { ...result, matchedRule: rule }
}
