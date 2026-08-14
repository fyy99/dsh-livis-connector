import { readFile, realpath, stat } from 'node:fs/promises'
import { basename, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { FILE_POLICY, LIVIS_WIRE } from './constants.js'

function inside(root, candidate) {
  const rel = relative(root, candidate)
  return rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel))
}

export class FileBridge {
  constructor(config, tokenManager) {
    this.config = config
    this.tokenManager = tokenManager
  }

  async validatePath(rawPath) {
    if (typeof rawPath !== 'string' || !rawPath.trim()) throw new Error('path 不能为空')
    const root = await realpath(this.config.uploadRoot)
    const candidateInput = isAbsolute(rawPath) ? rawPath : resolve(root, rawPath)
    const candidate = await realpath(candidateInput)
    if (!inside(root, candidate)) throw new Error('只允许上传 uploadRoot 内的文件')
    const info = await stat(candidate)
    if (!info.isFile()) throw new Error('目标不是普通文件')
    const extension = extname(candidate).slice(1).toLowerCase()
    const mimeType = FILE_POLICY.mimeTypes[extension]
    if (!mimeType) throw new Error(`不支持 .${extension || '(无扩展名)'} 文件`)
    if (info.size > FILE_POLICY.maxBytes) throw new Error('文件超过 100 MiB 限制')
    return { candidate, extension, mimeType, size: info.size }
  }

  async upload(rawPath, jobId, { signal } = {}) {
    const file = await this.validatePath(rawPath)
    const accessToken = await this.tokenManager.getAccessToken({ signal })
    const fullName = basename(file.candidate)
    const bareName = basename(file.candidate, `.${file.extension}`)
    const query = new URLSearchParams({
      client: LIVIS_WIRE.client,
      job_id: jobId,
      msg_id: crypto.randomUUID(),
      file_size: String(file.size),
      file_name: bareName,
      file_suffix: file.extension,
      file_type: file.mimeType,
    })
    const form = new FormData()
    form.append('file', new Blob([await readFile(file.candidate)], { type: file.mimeType }), fullName)
    const requestSignal = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(60_000)])
      : AbortSignal.timeout(60_000)
    const response = await fetch(`${this.config.relayHttpUrl}/api/v1/files/upload?${query}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}` },
      body: form,
      signal: requestSignal,
    })
    const raw = await response.text()
    let body
    try {
      body = raw ? JSON.parse(raw) : {}
    } catch {
      body = {}
    }
    if (!response.ok) throw new Error(`Livis 文件上传失败: HTTP ${response.status}`)
    const info = body.fileInfo || {}
    const objectKey = String(body.objectKey || '')
    if (!objectKey) throw new Error('Livis 文件上传响应缺少 objectKey')
    const pieces = objectKey.split('/')
    return {
      name: String(info.fileName || bareName),
      fileSuffix: String(info.fileSuffix || file.extension),
      objectKey,
      fileSize: Number(info.fileSize ?? body.fileSize ?? file.size),
      fileType: String(info.fileType || file.mimeType),
      file_path: objectKey.includes('/') ? `/${pieces.slice(1, -1).join('/')}` : '/',
      expiresAt: Number(body.expiresAt || 0),
    }
  }
}
