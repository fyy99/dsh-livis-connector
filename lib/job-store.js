import { join } from 'node:path'
import { atomicWriteJson, ensureSecureDir, readJsonFile } from './secure-store.js'
import { resultPayload } from './protocol.js'

const TERMINAL = new Set(['completed', 'canceled', 'failed'])

export class JobStore {
  constructor(stateDir, { terminalTtlMs = 86_400_000 } = {}) {
    ensureSecureDir(stateDir)
    this.path = join(stateDir, 'jobs.json')
    this.terminalTtlMs = terminalTtlMs
    this.state = readJsonFile(this.path, { version: 1, jobs: {} })
    if (!this.state.jobs || typeof this.state.jobs !== 'object') this.state.jobs = {}
    this.state.jobs = Object.assign(Object.create(null), this.state.jobs)
    this.recover()
  }

  persist() {
    atomicWriteJson(this.path, this.state)
  }

  recover() {
    const now = Date.now()
    let changed = false
    for (const [jobId, job] of Object.entries(this.state.jobs)) {
      if (TERMINAL.has(job.status) && now - Number(job.updatedAt || 0) > this.terminalTtlMs) {
        delete this.state.jobs[jobId]
        changed = true
        continue
      }
      if (job.status === 'running') {
        job.status = 'ready'
        job.result = resultPayload('DSH 在上次请求执行期间退出；为避免重复执行，本次未自动重放。请重新发送请求。')
        job.updatedAt = now
        changed = true
      } else if (job.status === 'delivering') {
        job.status = 'ready'
        job.updatedAt = now
        changed = true
      }
    }
    if (changed) this.persist()
  }

  pruneExpired(now = Date.now()) {
    let removed = 0
    for (const [jobId, job] of Object.entries(this.state.jobs)) {
      if (TERMINAL.has(job.status) && now - Number(job.updatedAt || 0) > this.terminalTtlMs) {
        delete this.state.jobs[jobId]
        removed += 1
      }
    }
    if (removed > 0) this.persist()
    return removed
  }

  get(jobId) {
    return Object.hasOwn(this.state.jobs, jobId) ? this.state.jobs[jobId] : undefined
  }

  create(parsed) {
    const existing = this.get(parsed.jobId)
    if (existing) return { created: false, job: existing }
    const now = Date.now()
    const job = {
      jobId: parsed.jobId,
      msgId: parsed.msgId || '',
      fromNodeId: parsed.fromNodeId || 'unknown',
      fromNodeType: parsed.fromNodeType,
      content: parsed.content,
      status: 'queued',
      result: undefined,
      deliveryAttempts: 0,
      createdAt: now,
      updatedAt: now,
    }
    this.state.jobs[parsed.jobId] = job
    this.persist()
    return { created: true, job }
  }

  createError(jobId, message) {
    const existing = this.get(jobId)
    if (existing) return { created: false, job: existing }
    const now = Date.now()
    const job = {
      jobId,
      status: 'ready',
      result: resultPayload(`Livis 请求无效：${message}`),
      deliveryAttempts: 0,
      createdAt: now,
      updatedAt: now,
    }
    this.state.jobs[jobId] = job
    this.persist()
    return { created: true, job }
  }

  queued() {
    return Object.values(this.state.jobs)
      .filter((job) => job.status === 'queued')
      .sort((a, b) => a.createdAt - b.createdAt)
  }

  ready() {
    return Object.values(this.state.jobs)
      .filter((job) => job.status === 'ready' || job.status === 'delivering')
      .filter((job) => typeof job.result === 'string')
      .sort((a, b) => a.createdAt - b.createdAt)
  }

  active() {
    return Object.values(this.state.jobs)
      .filter((job) => !TERMINAL.has(job.status))
      .sort((a, b) => a.createdAt - b.createdAt)
  }

  update(jobId, patch) {
    const job = this.get(jobId)
    if (!job) return undefined
    Object.assign(job, patch, { updatedAt: Date.now() })
    this.persist()
    return job
  }

  markRunning(jobId) {
    return this.update(jobId, { status: 'running' })
  }

  markReady(jobId, result) {
    return this.update(jobId, { status: 'ready', result, deliveryAttempts: 0 })
  }

  markDelivering(jobId) {
    const job = this.get(jobId)
    return this.update(jobId, {
      status: 'delivering',
      deliveryAttempts: Number(job?.deliveryAttempts || 0) + 1,
    })
  }

  markCompleted(jobId) {
    return this.update(jobId, { status: 'completed' })
  }

  markCanceled(jobId) {
    return this.update(jobId, { status: 'canceled', result: undefined })
  }

  markFailed(jobId, result) {
    return this.update(jobId, { status: 'ready', result })
  }
}
