// Run a clean copy without .env files or the developer's .next cache.
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { handle } from './archive.mjs'

const port = Number(process.env.QA_PORT ?? 3440)
const api = port + 100
const host = '127.0.0.1'
const server = createServer(handle)
await new Promise((done) => server.listen(api, host, done))
const cwd = mkdtempSync(join(tmpdir(), 'alphy-qa-'))
for (const file of [
  'src',
  'public',
  'package.json',
  'tsconfig.json',
  'next.config.mjs',
  'tailwind.config.ts',
  'postcss.config.js',
  '.eslintrc.json',
]) {
  cpSync(file, join(cwd, file), { recursive: true })
}
symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir')
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_REACT_APP_API_HOST: 'http://' + host + ':' + api,
  NEXT_PUBLIC_SITE_URL: 'http://' + host + ':' + port,
  NEXT_PUBLIC_FIREBASE_API_KEY: 'qa-only',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'alphy-qa',
}
let child
function run(...args) {
  return new Promise((done) => {
    child = spawn(process.execPath, [resolve('node_modules/next/dist/bin/next'), ...args], {
      cwd,
      env,
      stdio: 'inherit',
    })
    child.on('exit', done)
  })
}
process.on('SIGTERM', () => child?.kill('SIGTERM'))
try {
  if ((await run('build')) !== 0) throw new Error('QA build failed')
  await run('start', '-H', host, '-p', String(port))
} finally {
  server.close()
  rmSync(cwd, { recursive: true, force: true })
}
