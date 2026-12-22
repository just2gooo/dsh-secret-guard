import { writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

const outfile = 'lib/client-body.cjs'
const result = await build({
  entryPoints: ['src/client/index.ts'],
  outfile,
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  write: false,
  jsx: 'automatic',
  plugins: [{
    name: 'dsh-runtime-aliases',
    setup(context) {
      context.onResolve({ filter: /^@deepseek-ai\/dsh-client-ui-primitives\/client$/ }, () => ({
        path: '@deepseek-ai/dsh-client-ui-primitives', external: true,
      }))
    },
  }],
  external: [
    'react',
    'react/jsx-runtime',
    '@deepseek-ai/cordis',
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-client-ui-primitives/client',
    '@deepseek-ai/dsh-api-remotes/client',
    '@deepseek-ai/dsh-client-locale/client',
    '@deepseek-ai/dsh-client-ui-conversation/client',
    '@deepseek-ai/dsh-client-ui-renderer/client',
    '@deepseek-ai/dsh-client-ui-chat/client',
    '@deepseek-ai/dsh-client-ui-input-trigger/client',
  ],
})

const body = result.outputFiles.find(file => file.path.endsWith('client-body.cjs'))?.text
if (body === undefined) throw new Error('Client bundle produced no CJS output')
const wrapper = `window.__ModuleLoader__.load({
  id: 'dsh-secret-guard',
  factory(require) {
    const module = { exports: {} }
    const exports = module.exports
${body}
    return module.exports
  },
})
`
await writeFile('lib/client.js', wrapper)
