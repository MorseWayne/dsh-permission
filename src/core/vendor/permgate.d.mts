export type Segment = { op: string; text: string; words: string[]; writeTargets: string[]; readTargets: string[]; dynamic: boolean; opaque: string | null }
export function decomposeCommand(source: string, shell: 'bash' | 'pwsh'): { ok: false; reason: string } | { ok: true; segments: Segment[] }
export function isDestructiveSegment(words: string[], shell: 'bash' | 'pwsh'): boolean
