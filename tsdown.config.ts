import { defineConfig } from 'tsdown'

export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    platform: 'node',
    format: 'esm',
    target: 'es2024',
    clean: false,
    dts: false,
    fixedExtension: false,
    outputOptions: { entryFileNames: 'index.js' },
    deps: { neverBundle: [/^@deepseek-ai\//, /^node:/] },
  },
  {
    entry: { client: 'src/client/index.ts' },
    platform: 'browser',
    format: 'cjs',
    target: 'es2024',
    clean: false,
    dts: false,
    deps: { neverBundle: [/^@deepseek-ai\//, /^react(?:-dom)?(?:\/|$)/] },
    outputOptions: {
      entryFileNames: 'client.js',
      banner: 'window.__ModuleLoader__.load({ id: "@morsewayne/dsh-permission", factory: (require) => {',
      intro: 'var module = { exports: {} }; var exports = module.exports;',
      footer: 'return module.exports; } });',
    },
  },
])
