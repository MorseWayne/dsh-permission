import type { StreamChunk } from '@deepseek-ai/dsh-llm'

export interface Verdict { decision: 'allow' | 'ask' | 'deny'; reason: string }
export const ask = (reason: string): Verdict => ({decision: 'ask', reason})
const invalid = (): never => { throw new Error('Invalid reviewer response') }

export function parseVerdict(text: string, probe = false): Verdict {
  if (text.length > 1024) return invalid()
  const o: unknown = JSON.parse(text)
  if (!o || typeof o !== 'object' || Array.isArray(o) || Object.keys(o).length !== 3 || !('decision' in o) || !('risk' in o) || !('reason' in o)) return invalid()
  // JSON.parse silently collapses duplicate keys. Every permitted value is a JSON string;
  // count complete members rather than searching for a key inside an untrusted reason.
  const members = text.replace(/"(?:\\.|[^"\\])*"/gu, '').match(/:/gu)
  if (members?.length !== 3 || typeof o.reason !== 'string' || !o.reason.trim() || o.reason.length > 192 || (o.risk !== 'low' && o.risk !== 'medium' && o.risk !== 'high')) return invalid()
  if (o.decision !== 'allow' && o.decision !== 'ask' && o.decision !== 'deny') return invalid()
  if (probe && (o.decision !== 'ask' || o.risk !== 'medium' || o.reason !== 'probe')) return invalid()
  // Never return/persist the untrusted reason, reasoning blocks, or provider diagnostic.
  if (o.risk === 'high' || o.decision === 'ask' || (o.decision === 'allow' && o.risk !== 'low')) return ask('The reviewer requires a human decision.')
  return o.decision === 'deny'
    ? {decision: 'deny', reason: 'The reviewer rejected this operation. Narrow the scope or request explicit human review.'}
    : {decision: 'allow', reason: 'The reviewer classified this bounded operation as low risk.'}
}

/** DSH accepts delta-only adapters, or a block-end containing the authoritative full text. */
export async function readVerdict(stream: AsyncIterable<StreamChunk>, signal: AbortSignal, probe = false): Promise<Verdict> {
  let text = '', index: number | undefined, closed = false, finished = false, chunks = 0
  for await (const c of stream) {
    signal.throwIfAborted()
    if (finished || ++chunks > 2048) return invalid()
    if (c.type === 'finish') {
      if (c.reason.kind !== 'stop') return invalid()
      finished = true
    } else if (c.type !== 'usage') {
      const type = c.type === 'block-start' ? c.blockType : c.type === 'block-end' ? c.block.type : c.type === 'text-delta' ? 'text' : c.type === 'reasoning-delta' ? 'reasoning' : 'unknown'
      if (type === 'reasoning' && index === undefined) continue // never retain model reasoning
      if (type !== 'text' || closed || !Number.isSafeInteger(c.index) || c.index < 0 || (index !== undefined && index !== c.index)) return invalid()
      index = c.index
      if (c.type === 'text-delta') {
        if (typeof c.text !== 'string' || c.text.length + text.length > 1024) return invalid()
        text += c.text
      } else if (c.type === 'block-end' && c.block.type === 'text') {
        if (typeof c.block.text !== 'string' || c.block.text.length > 1024 || (text && text !== c.block.text)) return invalid()
        text = c.block.text
        closed = true
      }
    }
  }
  if (!finished) return invalid()
  return parseVerdict(text, probe)
}
