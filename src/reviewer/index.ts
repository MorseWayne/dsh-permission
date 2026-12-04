import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/cordis-plugin-timer'
import type { LlmRuntime } from '@deepseek-ai/dsh-llm'
import { facts, POLICY, preferenceText, type ReviewInput } from './policy.ts'
import { ask, readVerdict, type Verdict } from './response.ts'

declare module '@deepseek-ai/dsh-llm/types' {
  interface LlmRequestPurposeMap { 'dsh-permission-review': true }
}

export type { ReviewInput, Verdict }
export interface ReviewerConfig { provider: string; model: string; effort: string }
export interface ReviewerModel { provider: string; model: string; efforts: string[] }

const DEADLINE_MS = 6000, MAX_CALLS = 8, MAX_SESSIONS = 1024, DENIAL_LIMIT = 3
const OPEN = 'Automatic review is paused. Request a human decision to resume.'
const ID = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 256 && !/[\s\p{C}]/u.test(s)
const validConfig = (c: ReviewerConfig) => c && ID(c.provider) && ID(c.model) && (c.effort === '' || ID(c.effort))

// Only this class carries messages that may cross the plugin boundary.
class ReviewFailure extends Error {}
const unavailable = () => new ReviewFailure('The reviewer is unavailable or returned an invalid response. Request human review.')
const safeReason = (error: unknown): string => error instanceof ReviewFailure ? error.message : unavailable().message

export function createReviewer(ctx: Context) {
  const lifecycle = new AbortController()
  const denials = new Map<string, number>()
  ctx.effect(() => () => { lifecycle.abort(); denials.clear() })
  let running = 0

  /** Bound the caller's wait even for noncooperative adapters. A stuck adapter retains its
   * slot until settlement: timing out cannot accumulate arbitrarily many background calls. */
  async function bounded<T>(outer: AbortSignal | undefined, work: (llm: LlmRuntime, signal: AbortSignal) => Promise<T>): Promise<T> {
    if (outer?.aborted || lifecycle.signal.aborted) throw new ReviewFailure('Review was cancelled.')
    if (running >= MAX_CALLS) throw new ReviewFailure('The reviewer is busy. Request human review.')
    const llm = ctx.get('llm')
    if (!llm) throw unavailable()
    const deadline = new AbortController()
    const signal = AbortSignal.any([deadline.signal, lifecycle.signal, ...(outer ? [outer] : [])])
    let stop = () => {}, onAbort = () => {}
    try {
      const cancelled = new Promise<never>((_, reject) => {
        onAbort = () => reject(new ReviewFailure(deadline.signal.aborted ? 'The reviewer timed out. Request human review.' : 'Review was cancelled.'))
        signal.addEventListener('abort', onAbort, { once: true })
      })
      stop = ctx.timer.timeout(() => deadline.abort(), DEADLINE_MS)
      running++
      const result = Promise.resolve().then(() => { signal.throwIfAborted(); return work(llm, signal) }).finally(() => { running-- })
      return await Promise.race([result, cancelled])
    } finally {
      stop(); signal.removeEventListener('abort', onAbort)
    }
  }

  async function models(signal?: AbortSignal): Promise<ReviewerModel[]> {
    const rows: ReviewerModel[] = []
    try {
      await bounded(signal, async (llm, s) => {
        const providers = llm.listProviders().slice(0, 64)
        let next = 0
        // Isolate failed routes. At most four catalog/capability lookups per enumeration,
        // including late listModels() calls (this runtime offers no signal parameter).
        await Promise.all(Array.from({length: Math.min(4, providers.length)}, async () => {
          while (!s.aborted && next < providers.length && rows.length < 512) {
            const provider = providers[next++]!.id
            if (!ID(provider)) continue
            try {
              const catalog = (await llm.listModels(provider)).slice(0, 512)
              for (const entry of catalog) {
                if (s.aborted || rows.length >= 512) break
                if (!ID(entry.id) || entry.provider !== provider) continue
                const row = {provider, model: entry.id, efforts: [] as string[]}
                rows.push(row)
                try {
                  const info = await llm.resolveModelInfo(provider, entry.id, s)
                  if (!s.aborted && info.id === entry.id && info.provider === provider) row.efforts = [...new Set((info.reasoning?.efforts ?? []).slice(0, 32).map(e => e.id).filter(ID))]
                } catch { /* Keep the catalog row even if its capabilities cannot be resolved now. */ }
              }
            } catch { /* One offline provider does not hide other providers. */ }
          }
        }))
      })
    } catch { /* Return a detached, possibly empty, bounded partial catalog. */ }
    if (signal?.aborted || lifecycle.signal.aborted) return []
    return rows.map(row => ({...row, efforts: [...row.efforts]})).sort((a,b) => a.provider.localeCompare(b.provider) || a.model.localeCompare(b.model))
  }

  async function call(config: ReviewerConfig, payload: string, outer?: AbortSignal, probe = false): Promise<Verdict> {
    if (!validConfig(config)) throw new ReviewFailure('Select a configured reviewer provider and model.')
    const {provider, model, effort} = config
    return bounded(outer, async (llm, signal) => {
      if (!await llm.isModelInCatalog(provider, model)) throw new ReviewFailure('The selected reviewer model is not in the active catalog.')
      signal.throwIfAborted()
      const prepared = await llm.prepareCall({provider, model, maxTokens: 384}, signal, (controls, info) => {
        const efforts = info.reasoning?.efforts ?? []
        const low = ['none', 'off', 'minimal', 'lowest', 'low'].map(id => efforts.find(e => e.id === id)).find(e => e !== undefined)
        const selected = effort ? efforts.find(e => e.id === effort) : low
        if (effort && !selected) throw new ReviewFailure('The selected effort is not supported by this reviewer model.')
        return selected ? {...controls, reasoningEffort: selected.id} : {...controls}
      })
      signal.throwIfAborted()
      // Deliberately omit sessionId (some registered transport extensions upload session
      // history when it is supplied), tools, attachments, and the main conversation.
      return readVerdict(prepared.stream({...prepared.config, signal, purpose: 'dsh-permission-review', system: POLICY,
        messages: [{role: 'user', content: [{type: 'text', text: payload}]}]}), signal, probe)
    })
  }

  async function test(config: ReviewerConfig, signal?: AbortSignal): Promise<{ok: boolean; reason: string}> {
    try {
      await call(config, '{"synthetic_availability_probe":true}', signal, true)
      return {ok: true, reason: 'The reviewer returned a valid structured response.'}
    } catch (e) { return {ok: false, reason: safeReason(e)} }
  }

  const blocked = (id: string) => (denials.get(id) ?? 0) >= DENIAL_LIMIT || (!denials.has(id) && denials.size >= MAX_SESSIONS)
  async function review(config: ReviewerConfig, input: ReviewInput): Promise<Verdict> {
    try {
      const id = input.sessionId
      if (!ID(id)) return ask('A valid session is required for automatic review.')
      if (blocked(id)) return ask(OPEN)
      const evidence = facts(input), preferences = preferenceText(input.preferences)
      if (!evidence) return ask('There is insufficient bounded guard evidence. Request human review.')
      if (preferences === undefined) return ask('The reviewer preference is too large or may include sensitive text. Request human review.')
      const verdict = await call(config, JSON.stringify({guard_facts: evidence, owner_preferences: preferences}), input.signal)
      if (input.signal?.aborted || lifecycle.signal.aborted) return ask('Review was cancelled.')
      if (blocked(id)) return ask(OPEN) // another concurrent call may have opened the circuit
      if (verdict.decision === 'deny') denials.set(id, (denials.get(id) ?? 0) + 1)
      return verdict
    } catch (e) { return ask(safeReason(e)) }
  }

  function humanDecision(sessionId: string, decision: 'allow' | 'deny'): void {
    if (decision === 'allow' || decision === 'deny') denials.delete(sessionId)
  }
  return {models, test, review, humanDecision}
}
