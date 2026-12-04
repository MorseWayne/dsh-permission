export type Scenario = 'balanced' | 'multi' | 'strict' | 'fast'
export type Model = { provider: string; model: string; effort: string }
export interface Policy {
  scenario: Scenario
  model: Model | null
  trustedDirs: { path: string; mode: 'read' | 'write' }[]
  preferences: string
}
export const defaultPolicy = (): Policy => ({
  scenario: 'balanced',
  model: null,
  trustedDirs: [],
  preferences: '',
})
export function object(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  )
}
export function exact(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((k) => Object.hasOwn(value, k))
}
export class SettingsError extends Error {
  readonly status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
export function invalid(): never {
  throw new SettingsError('设置格式无效，未保存任何改动。')
}
const id = (v: unknown, empty = false): v is string =>
  typeof v === 'string' &&
  v.length <= 256 &&
  (empty || v.trim().length > 0) &&
  v.trim() === v &&
  !/[\p{Cc}\p{Cf}]/u.test(v)
export function parseModel(v: unknown): Model {
  if (
    !object(v) ||
    !exact(v, ['provider', 'model', 'effort']) ||
    !id(v.provider) ||
    !id(v.model) ||
    !id(v.effort, true)
  )
    return invalid()
  return { provider: v.provider, model: v.model, effort: v.effort }
}
export function preference(v: unknown): string {
  if (typeof v !== 'string' || v.length > 2048 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u.test(v))
    return invalid()
  return v
}
export function parsePolicy(v: unknown): Policy {
  if (
    !object(v) ||
    !exact(v, ['scenario', 'model', 'trustedDirs', 'preferences']) ||
    !['balanced', 'multi', 'strict', 'fast'].includes(String(v.scenario)) ||
    typeof v.scenario !== 'string' ||
    !Array.isArray(v.trustedDirs) ||
    v.trustedDirs.length > 32
  )
    return invalid()
  const dirs = v.trustedDirs.map((d) => {
    if (
      !object(d) ||
      !exact(d, ['path', 'mode']) ||
      typeof d.path !== 'string' ||
      !d.path.length ||
      d.path.length > 4096 ||
      /[\p{Cc}\p{Cf}]/u.test(d.path) ||
      (d.mode !== 'read' && d.mode !== 'write')
    )
      return invalid()
    return { path: d.path, mode: d.mode as 'read' | 'write' }
  })
  return {
    scenario: v.scenario as Scenario,
    model: v.model === null ? null : parseModel(v.model),
    trustedDirs: dirs,
    preferences: preference(v.preferences),
  }
}
