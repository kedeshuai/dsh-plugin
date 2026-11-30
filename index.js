// whitebox-testing — host (cordis) half.
// The plugin is mostly a skill bundle; this entry does two jobs:
//   1. give the bundle a runtime presence so Plugin Manager can activate it;
//   2. serve GET/POST /whitebox/config — the loopback route the sidebar
//      settings card (dsh/client.js) reads and writes whitebox.config.json
//      through. Route shape and trust fence follow @liustack/modlens.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'

export const name = 'whitebox-testing'

const ROUTE = '/whitebox/config'
const DETECT_ROUTE = '/whitebox/detect'
const PICK_ROUTE = '/whitebox/pick-dir'
const ROUTE_REFUSAL = 'request refused: this route answers same-origin loopback only'
const CONFIG_NAME = 'whitebox.config.json'
const STATE_PATH = path.join(os.homedir(), '.dsh', 'whitebox-testing.json')
const MAX_BODY = 64 * 1024

function isLoopbackHost (hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' ||
    hostname === '::1' || hostname === '[::1]'
}

// Same fence dsh puts in front of its own /api: Host must name a loopback
// authority (a DNS-rebound page carries its own domain there), then
// Sec-Fetch-Site / Origin rule out a cross-site page on this machine.
function isTrustedRequest (req) {
  const host = req.headers?.host
  if (typeof host !== 'string' || host === '') return false
  let hostUrl
  try {
    hostUrl = new URL(`http://${host}`)
  } catch {
    return false
  }
  if (!isLoopbackHost(hostUrl.hostname)) return false
  if (req.headers?.['sec-fetch-site'] === 'cross-site') return false
  const origin = req.headers?.origin
  if (origin === undefined) return true
  try {
    return new URL(origin).host === hostUrl.host
  } catch {
    return false
  }
}

function readState () {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'))
  } catch {
    return {}
  }
}

function writeState (state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true })
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n')
}

function configPathFor (workspace) {
  if (typeof workspace !== 'string' || workspace.trim() === '') {
    throw new Error('workspace is required: a directory holding whitebox.config.json')
  }
  const abs = path.resolve(workspace.trim())
  const st = fs.statSync(abs) // throws ENOENT when the directory is gone
  if (!st.isDirectory()) throw new Error(`not a directory: ${abs}`)
  return path.join(abs, CONFIG_NAME)
}

function readConfigFile (p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'))
  } catch (error) {
    if (error?.code === 'ENOENT') return {}
    throw error
  }
}

function openConfigFile (p) {
  if (!fs.existsSync(p)) fs.writeFileSync(p, '{}\n')
  const cmd = process.platform === 'win32'
    ? ['cmd', ['/c', 'start', '', p]]
    : process.platform === 'darwin'
      ? ['open', [p]]
      : ['xdg-open', [p]]
  const child = spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore' })
  child.unref()
}

// --- project auto-detection -------------------------------------------------
// Walk a chosen project root and guess where the firmware sources, headers
// and testable modules live. Heuristics only; every result stays editable.

const SKIP_DIRS = new Set(['node_modules', '.git', '.gitkeep', 'build', 'dist',
  'out', '__pycache__', '.vs', '.idea', 'debug', 'release', 'settings', 'test-docs'])

function scanTree (root, maxDirs = 3000, maxDepth = 7) {
  // returns Map<dirAbs, {c, h, cSub, hSub, childDirs:[]}> (cSub/hSub = subtree sums)
  const dirs = new Map()
  const stack = [{ dir: root, depth: 0 }]
  while (stack.length > 0 && dirs.size < maxDirs) {
    const { dir, depth } = stack.pop()
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      continue
    }
    const rec = { c: 0, h: 0, cSub: 0, hSub: 0, childDirs: [] }
    dirs.set(dir, rec)
    for (const e of entries) {
      const lower = e.name.toLowerCase()
      if (e.isDirectory()) {
        if (depth < maxDepth && !SKIP_DIRS.has(lower)) {
          const child = path.join(dir, e.name)
          rec.childDirs.push(child)
          stack.push({ dir: child, depth: depth + 1 })
        }
      } else if (e.isFile()) {
        if (lower.endsWith('.c')) rec.c += 1
        else if (lower.endsWith('.h')) rec.h += 1
      }
    }
  }
  // subtree sums: process longer paths first so each child is summed before its parent
  const order = [...dirs.keys()].sort((a, b) => b.length - a.length)
  for (const dir of order) {
    const rec = dirs.get(dir)
    rec.cSub = rec.c
    rec.hSub = rec.h
    for (const child of rec.childDirs) {
      const cr = dirs.get(child)
      if (cr) {
        rec.cSub += cr.cSub
        rec.hSub += cr.hSub
      }
    }
  }
  return dirs
}

function detectProject (root, workspace) {
  const dirs = scanTree(root)
  if (dirs.size === 0) throw new Error(`no readable directories under ${root}`)
  const nameBonus = (dir) => {
    const n = path.basename(dir).toLowerCase()
    if (n === 'source' || n === 'src') return 50
    if (n === 'app' || n === 'application' || n === 'firmware' || n === 'main') return 20
    return 0
  }
  // source root: the directory that organizes most .c-holding subdirectories
  let sourceRoot = null
  let bestScore = -1
  for (const [dir, rec] of dirs) {
    const kidsWithC = rec.childDirs.filter((c) => (dirs.get(c)?.cSub ?? 0) >= 1).length
    if (rec.cSub < 3) continue
    const score = kidsWithC * 10 + Math.min(rec.c, 5) + nameBonus(dir) + Math.min(rec.cSub, 100) / 10
    if (score > bestScore) {
      bestScore = score
      sourceRoot = dir
    }
  }
  if (sourceRoot === null) sourceRoot = root

  // include dirs: siblings of the source root that carry headers (e.g. bsp/)
  const parent = path.dirname(sourceRoot)
  const incBonus = (dir) => {
    const n = path.basename(dir).toLowerCase()
    if (n === 'include' || n === 'inc') return 50
    if (n === 'bsp' || n === 'hal' || n === 'driver' || n === 'drivers') return 40
    if (n === 'lib' || n === 'common') return 10
    return 0
  }
  const includeDirs = []
  const parentRec = dirs.get(parent)
  if (parentRec) {
    const cands = parentRec.childDirs
      .filter((d) => d !== sourceRoot && (dirs.get(d)?.hSub ?? 0) >= 3)
      .map((d) => ({ d, score: incBonus(d) + Math.min(dirs.get(d).hSub, 60) / 10 }))
      .sort((a, b) => b.score - a.score)
    for (const cand of cands.slice(0, 3)) includeDirs.push(cand.d)
  }

  // modules: source-root children that actually contain .c files
  const srcRec = dirs.get(sourceRoot)
  const modules = srcRec
    ? srcRec.childDirs
      .filter((d) => (dirs.get(d)?.cSub ?? 0) >= 1)
      .map((d) => ({ name: path.basename(d), c_files: dirs.get(d).cSub }))
      .sort((a, b) => b.c_files - a.c_files)
    : []

  const rel = (p) => {
    if (workspace) {
      const r = path.relative(workspace, p)
      if (r !== '' && !r.startsWith('..') && !path.isAbsolute(r)) return r.replace(/\\/g, '/')
    }
    return p.replace(/\\/g, '/')
  }
  // gcov Source 行是编译时相对工作区的路径（如 <项目顶层>/.../file.c），
  // 过滤标记取工作区相对首段（顶层工程目录名），比源码根末段更稳。
  const rootRel = rel(root)
  return {
    project_root: rootRel,
    source_root: rel(sourceRoot),
    include_dirs: includeDirs.map(rel),
    source_tag: rootRel.includes('/') ? rootRel.split('/')[0] : path.basename(root),
    modules,
    scanned_dirs: dirs.size,
  }
}

// Native folder picker: spawn a PowerShell FolderBrowserDialog from the host
// (the browser cannot learn absolute filesystem paths). Empty output = cancel.
function pickDirectory () {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('目录选择对话框仅支持 Windows，请手动粘贴路径'))
      return
    }
    // 绝对路径定位 Windows PowerShell（打包应用 PATH 可能不含 System32）。
    // TopMost 隐藏属主窗体：普通 FolderBrowserDialog 被无属主弹出时常被压在
    // DSH 主窗体后面，表现为"点击没反应"。
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows',
      'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const script = "Add-Type -AssemblyName System.Windows.Forms; " +
      "$f = New-Object System.Windows.Forms.Form; " +
      "$f.TopMost = $true; $f.ShowInTaskbar = $false; $f.Opacity = 0; $f.StartPosition = 'CenterScreen'; " +
      "$d = New-Object System.Windows.Forms.FolderBrowserDialog; " +
      "$d.Description = '选择项目总工程目录'; $d.ShowNewFolderButton = $true; " +
      "if ($d.ShowDialog($f) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($d.SelectedPath) }; " +
      "$f.Dispose()"
    const child = spawn(ps, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-STA', '-Command', script],
      { windowsHide: false, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    let done = false
    const timer = setTimeout(() => {
      if (!done) { done = true; child.kill(); reject(new Error('目录选择超时（120 秒未操作）')) }
    }, 120000)
    child.stdout.on('data', (d) => { out += d })
    child.stderr.on('data', (d) => { err += d })
    child.on('close', (code) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (out.trim() === '' && code !== 0) {
        // 空输出 + 非零退出 = 对话框没起来（以前被误判成"用户取消"）
        reject(new Error('目录选择对话框启动失败 (exit ' + code + '): ' +
          (err.trim().split('\n')[0] || '无错误输出')))
        return
      }
      resolve(out.trim())
    })
    child.on('error', (e) => {
      if (done) return
      done = true
      clearTimeout(timer)
      reject(new Error('无法启动 powershell：' + e.message))
    })
  })
}

function registerDetectRoutes (webServer) {
  const send = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body))
  }
  const readBody = async (req) => {
    const chunks = []
    let total = 0
    for await (const chunk of req) {
      total += chunk.length
      if (total > MAX_BODY) break
      chunks.push(chunk)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') ?? {}
  }
  webServer.register({
    name: 'whitebox-detect',
    kind: 'exact',
    path: DETECT_ROUTE,
    handler: async (req, res) => {
      if (!isTrustedRequest(req)) { send(res, 403, { error: ROUTE_REFUSAL }); return }
      try {
        if (req.method !== 'POST') { res.writeHead(405).end(); return }
        const body = await readBody(req)
        const state = readState()
        const workspace = typeof body.workspace === 'string' && body.workspace.trim() !== ''
          ? body.workspace.trim()
          : (typeof state.workspace === 'string' ? state.workspace : '')
        const rootRaw = typeof body.root === 'string' ? body.root.trim() : ''
        const root = path.resolve(rootRaw || workspace)
        const st = fs.statSync(root)
        if (!st.isDirectory()) throw new Error(`not a directory: ${root}`)
        send(res, 200, detectProject(root, workspace ? path.resolve(workspace) : null))
      } catch (error) {
        send(res, 400, { error: String(error?.message ?? error) })
      }
    },
  })
  webServer.register({
    name: 'whitebox-pick-dir',
    kind: 'exact',
    path: PICK_ROUTE,
    handler: async (req, res) => {
      if (!isTrustedRequest(req)) { send(res, 403, { error: ROUTE_REFUSAL }); return }
      try {
        if (req.method !== 'POST') { res.writeHead(405).end(); return }
        const picked = await pickDirectory()
        if (picked === '') { send(res, 200, { canceled: true }); return }
        const st = fs.statSync(picked)
        if (!st.isDirectory()) throw new Error(`not a directory: ${picked}`)
        send(res, 200, { path: picked })
      } catch (error) {
        send(res, 400, { error: String(error?.message ?? error) })
      }
    },
  })
}

function registerConfigRoute (webServer) {
  webServer.register({
    name: 'whitebox-config',
    kind: 'exact',
    path: ROUTE,
    handler: async (req, res) => {
      const send = (status, body) => {
        res.writeHead(status, { 'content-type': 'application/json' })
        res.end(JSON.stringify(body))
      }
      if (!isTrustedRequest(req)) {
        send(403, { error: ROUTE_REFUSAL })
        return
      }
      try {
        if (req.method === 'GET') {
          const state = readState()
          const workspace = typeof state.workspace === 'string' ? state.workspace : ''
          let config = {}
          let exists = false
          if (workspace !== '') {
            try {
              const p = configPathFor(workspace)
              exists = fs.existsSync(p)
              if (exists) config = readConfigFile(p)
            } catch {
              // stale workspace entry: report empty and let the card re-point
            }
          }
          send(200, { workspace, config, exists })
          return
        }
        if (req.method !== 'POST') {
          res.writeHead(405).end()
          return
        }
        const chunks = []
        let total = 0
        for await (const chunk of req) {
          total += chunk.length
          if (total > MAX_BODY) {
            send(413, { error: 'config payload too large' })
            req.destroy()
            return
          }
          chunks.push(chunk)
        }
        const patch = JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {}
        const state = readState()
        const workspace = typeof patch.workspace === 'string' && patch.workspace.trim() !== ''
          ? patch.workspace.trim()
          : state.workspace
        const p = configPathFor(workspace)
        if (patch?.open === true) {
          openConfigFile(p)
          send(200, { opened: true })
          return
        }
        if (patch.config !== undefined) {
          if (typeof patch.config !== 'object' || Array.isArray(patch.config)) {
            throw new Error('config must be a JSON object')
          }
          fs.writeFileSync(p, JSON.stringify(patch.config, null, 2) + '\n')
        }
        if (workspace !== state.workspace) writeState({ ...state, workspace })
        send(200, { saved: true, workspace })
      } catch (error) {
        send(400, { error: String(error?.message ?? error) })
      }
    },
  })
}

export function apply (ctx, config = {}) {
  // webServer exists only under the web profile; ride a scoped inject so
  // headless runs stay untouched and the plugin never waits on it.
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (scope) => {
      try {
        registerConfigRoute(scope.webServer)
        registerDetectRoutes(scope.webServer)
      } catch (error) {
        console.error(`[whitebox-testing] config route skipped: ${error}`)
      }
    })
  }
}

export default { name, apply }
