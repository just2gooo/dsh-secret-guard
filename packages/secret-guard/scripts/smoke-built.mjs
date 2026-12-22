import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const host = await import('../lib/index.js')
if (typeof host.default !== 'function') throw new Error('Host default export is not a plugin class')

const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
let definition
const window = {
  __ModuleLoader__: {
    load(value) { definition = value },
  },
}
vm.runInNewContext(source, { window, console })
if (definition === undefined) throw new Error('Client did not register with the DSH module loader')
const exports = definition.factory(id => {
  if (id === 'react') return { useState: () => null, useMemo: () => null, useEffect: () => null }
  if (id === 'react/jsx-runtime') return { jsx: () => null, jsxs: () => null, Fragment: Symbol('Fragment') }
  if (id === '@deepseek-ai/dsh-client-ui-primitives') return { MarkdownText: () => null, JsonBlock: () => null }
  if (id === '@deepseek-ai/dsh-client-ui-primitives/client') {
    return new Proxy({}, { get: () => () => null })
  }
  if (id === '@deepseek-ai/dsh-util-workspace-path') {
    return { resolveWorkspacePath: () => '', fileMediaUrl: () => undefined }
  }
  if (id === '@deepseek-ai/dsh-api-session-controller/client/directories') {
    return { sessionDirectory: () => '' }
  }
  throw new Error(`Unexpected external Client dependency: ${id}`)
})
if (typeof exports.apply !== 'function') throw new Error('Client apply export is missing')
console.log(JSON.stringify({ host: 'loaded', client: 'loaded', clientExports: Object.keys(exports) }))
