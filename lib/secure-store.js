import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  closeSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'

function assertNotSymlink(path, expectedKind) {
  if (!existsSync(path)) return
  const stat = lstatSync(path)
  if (stat.isSymbolicLink()) throw new Error(`拒绝使用符号链接作为 ${expectedKind}: ${path}`)
  if (expectedKind === '目录' && !stat.isDirectory()) throw new Error(`路径不是目录: ${path}`)
  if (expectedKind === '文件' && !stat.isFile()) throw new Error(`路径不是普通文件: ${path}`)
}

export function ensureSecureDir(path) {
  mkdirSync(path, { recursive: true, mode: 0o700 })
  assertNotSymlink(path, '目录')
  if (process.platform !== 'win32') chmodSync(path, 0o700)
}

export function readJsonFile(path, fallback) {
  if (!existsSync(path)) return structuredClone(fallback)
  assertNotSymlink(path, '文件')
  if (process.platform !== 'win32') {
    const stat = lstatSync(path)
    if ((stat.mode & 0o077) !== 0) throw new Error(`拒绝读取非私有状态文件（要求 0600）: ${path}`)
    if (typeof process.getuid === 'function' && stat.uid !== process.getuid()) {
      throw new Error(`拒绝读取不属于当前用户的状态文件: ${path}`)
    }
  }
  const raw = readFileSync(path, 'utf8')
  if (!raw.trim()) return structuredClone(fallback)
  return JSON.parse(raw)
}

export function atomicWriteJson(path, value) {
  const directory = dirname(path)
  ensureSecureDir(directory)
  assertNotSymlink(path, '文件')
  const temp = join(directory, `.${randomUUID()}.tmp`)
  let descriptor
  try {
    descriptor = openSync(temp, 'wx', 0o600)
    writeFileSync(descriptor, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    closeSync(descriptor)
    descriptor = undefined
    renameSync(temp, path)
    if (process.platform !== 'win32') chmodSync(path, 0o600)
  } catch (error) {
    if (descriptor !== undefined) closeSync(descriptor)
    try {
      unlinkSync(temp)
    } catch {}
    throw error
  }
}

export function fileMode(path) {
  if (!existsSync(path) || process.platform === 'win32') return undefined
  return lstatSync(path).mode & 0o777
}
