import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-permission-presets'
import type {} from '@deepseek-ai/dsh-working-directory'
import { mountGate } from './adapter/dsh/gate.ts'
import { releaseOwner } from './adapter/dsh/gate-owner.ts'
import { RecentDecisions, settingsRoute } from './adapter/dsh/settings.ts'
import { ConfigStore } from './adapter/dsh/store.ts'
import { linkedBundleRoots } from './core/linked-roots.ts'
import { createReviewer } from './reviewer/index.ts'

export const name = 'dsh-permission'
export const inject = ['tools', 'agents', 'permissionPresets', 'workingDirectory', 'approval', 'timer']
export function apply(ctx: Context) {
  const store = new ConfigStore(),
    audit = new RecentDecisions(),
    reviewer = createReviewer(ctx)
  const persistence = {
    protectedDirs: [store.dir],
    readChildScope: (id: string) => store.readChildScope(id),
    markChildScope: (id: string, active: boolean) => store.markChildScope(id, active),
  }
  const profile = ctx.get('profileContext') as { dir?: string } | undefined
  const linkedRoots = () => linkedBundleRoots(profile?.dir ?? process.env.DSH_PROFILE_DIR)
  mountGate(ctx, {
    ...persistence,
    getConfig: async (root) => ({
      ...(await store.effective(root)),
      protectedWriteDirs: await linkedRoots(),
    }),
    reviewer,
    hasGrant: (root, key) => store.hasGrant(root, key),
    remember: (root, key) => store.remember(root, key),
    isProtectedChild: (id) => store.isProtectedChild(id),
    markProtectedChild: (id) => store.markProtectedChild(id),
    audit: (r) => audit.add(r),
  })
  ctx.inject(['connection'], (c) => {
    const previewProtection = [...releaseOwner(ctx).protectedDirs, ...persistence.protectedDirs]
    c.connection.fetch.register(
      settingsRoute({
        store,
        audit,
        previewEnvironment: async () => ({
          protectedDirs: previewProtection,
          protectedWriteDirs: await linkedRoots(),
        }),
        models: reviewer.models,
        test: reviewer.test,
        defaultPreset: () => ctx.permissionPresets.defaultPreset,
        session: (id) => {
          const session = ctx.agents.get(id as Parameters<typeof ctx.agents.get>[0])?.session
          return session
            ? { root: ctx.workingDirectory.get(session), preset: ctx.permissionPresets.current(session) }
            : null
        },
      }),
    )
  })
}
