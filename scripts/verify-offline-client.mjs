// Headless contract check, not a browser renderer. Called by the isolated runtime driver.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createContext, runInContext } from 'node:vm'

export async function verifyClient(cliRequire, profileRequire, pkg, verifyApi) {
  const project = createRequire(import.meta.url)
  const prefix = '@deepseek-ai/', bootId = `${prefix}dsh-client-modules`, slotsId = `${prefix}dsh-client-ui-slots`, rendererId = `${prefix}dsh-client-ui-renderer`
  const target = { mode: 'queue', pendingQueue: [], load(registration) { this.pendingQueue.push(registration) } }
  const realm = createContext({ window: {__ModuleLoader__:target}, queueMicrotask, console, setTimeout, clearTimeout, AbortController, URL, fetch:async()=>{throw Error('Unexpected network request during slot registration')} })
  const load = async (req, id) => {
    const path=req.resolve(`${id}/client`); runInContext(await readFile(path,'utf8'),realm,{filename:path,timeout:1500})
  }
  await load(cliRequire,bootId)
  const [bootstrap] = target.pendingQueue.splice(0); assert.equal(bootstrap.id,bootId)
  const api = bootstrap.factory(id=>{ throw Error(`Unexpected bootstrap dependency ${id}`) })
  const { Context }=cliRequire('@deepseek-ai/cordis')
  const manifest=profileRequire(`${pkg}/package.json`)
  const fields=api.parseDshClient(pkg,manifest.dsh.client)
  assert.equal(fields.platform,'web');assert.ok(fields.inject.includes(`${prefix}dsh-client-ui-settings`))
  const system=new api.ClientModuleSystem({
    manifest:{rev:'offline',modules:[],plugins:[]},registrationTarget:target,bootstrapModule:{id:bootId,exports:api},
    staticModules:[...['react','react/jsx-runtime','react-dom','react-dom/client','@deepseek-ai/cordis','@deepseek-ai/dsh-client-store'].map(id=>({id,factory:()=>id===`${prefix}cordis`?cliRequire(id):project(id)})),
      // LocaleRuntime's *unmounted* language-preference widget imports UI primitives. No
      // DOM here: fail if any of those components is accessed; only the dictionary service runs.
      {id:`${prefix}dsh-client-ui-primitives`,factory:()=>new Proxy({},{get:(_t,k)=>{throw Error(`DOM primitive ${String(k)} used in headless test`)}})}],
    loadBundle:async()=>{throw Error('Offline verification must not fetch a client bundle')}
  })
  const ctx=new Context()
  try {
    const localeId=`${prefix}dsh-client-locale`
    for (const id of [slotsId,rendererId,localeId]) await load(cliRequire,id)
    await load(profileRequire,pkg)
    const {SlotRegistry}=await system.import(rendererId), plugin=await system.import(pkg)
    const {LocaleRuntime}=await system.import(localeId), locale=new LocaleRuntime(ctx,undefined,{languages:['en'],preference:'en'})
    ctx.provide('locale',locale)
    await ctx.plugin(SlotRegistry)
    // Mirror the two shipped root-list declarations, not their shell or styling. The SlotRegistry,
    // its lifetime and Metro importer are the release implementations, not spies for register().
    const keys=['settings.section','settings.section.icon']
    ctx.slots.register({name:'root',children:Object.fromEntries(keys.map(key=>[key,{kind:'list',scope:'root'}]))},()=>null)
    const fiber=await ctx.plugin(plugin)
    for(const key of keys) {
      const [entry]=ctx.slots.entriesOfSlot(key); assert.equal(entry?.options.id,'dsh-permission',`${key}: live entry`)
      assert.equal(typeof entry.component,'function');assert.equal(ctx.slots.snapshot(key)[0].occupants[0].active,true)
    }
    const label=ctx.slots.entriesOfSlot('settings.section')[0].options.label
    for(const [lang,text] of [['en','Tiered approvals'],['zh','分级审批']]) {
      locale.setLocale(lang);assert.equal(label(),text);assert.equal(locale.bind('dsh-permission')('nav.title'),text)
    }
    if(verifyApi) await verifyApi(plugin.createSettingsClient)
    await fiber.dispose();for(const key of keys)assert.equal(ctx.slots.entriesOfSlot(key).length,0,`${key}: unload`)
    console.log('PASS compiled client: released Metro module system, SlotRegistry section/icon, live en/zh LocaleRuntime labels and unload (no DOM or visual claim)')
  } finally {await ctx.fiber.dispose();await system.dispose()}
}
