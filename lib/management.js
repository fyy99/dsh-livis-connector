import { randomUUID } from 'node:crypto'
import { DeviceFlowClient } from './auth.js'

function cleanError(error) {
  const text = error instanceof Error ? error.message : String(error)
  return text
    .replace(/(access|refresh|device)_token=[^\s&]+/gi, '$1_token=[redacted]')
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 500)
}

function objectPayload(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function boundedSeconds(value, fallback, { min = 1, max = 3600 } = {}) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

function safeVerificationUrl(raw, config) {
  if (typeof raw !== 'string' || !raw) throw new Error('授权服务未返回可用链接，请重试')
  const url = new URL(raw)
  const idaas = new URL(config.idaasEndpoint)
  const allowedHosts = new Set([idaas.hostname, 'id.lixiang.com', 'account.lixiang.com'])
  const local = ['127.0.0.1', 'localhost', '::1'].includes(url.hostname)
  if ((!local && url.protocol !== 'https:') || !allowedHosts.has(url.hostname)) {
    throw new Error('授权服务返回了无法打开的链接，请重试')
  }
  return url.toString()
}

export class LivisManagementController {
  constructor({
    config,
    tokenStore,
    identityStore,
    tokenManager,
    jobStore,
    adapter,
    relay,
    logger = console,
    createDeviceFlow,
  }) {
    this.config = config
    this.tokenStore = tokenStore
    this.identityStore = identityStore
    this.tokenManager = tokenManager
    this.jobStore = jobStore
    this.adapter = adapter || { async dispose() {} }
    this.relay = relay
    this.logger = logger
    this.createDeviceFlow = createDeviceFlow || ((store) => new DeviceFlowClient(config, store))
    this.flow = undefined
    this.operation = undefined
    this.disposed = false
  }

  flowView() {
    const flow = this.flow
    if (!flow) return undefined
    return {
      id: flow.id,
      phase: flow.phase,
      verificationUrl: flow.verificationUrl,
      userCode: flow.userCode,
      expiresAt: flow.expiresAt,
      pendingKind: flow.pendingKind,
      error: flow.error,
      agentId: flow.agentId,
    }
  }

  status() {
    const identity = this.identityStore.read()
    const activeJobs = this.jobStore.active()
    return {
      loggedIn: this.tokenStore.exists(),
      deviceId: identity.deviceId,
      agentId: identity.agentId,
      sessionId: identity.sessionId,
      bindingStartedAt: identity.bindingStartedAt,
      bindingVerifiedAt: identity.bindingVerifiedAt,
      activeJobCount: activeJobs.length,
      relay: this.relay.snapshot(),
      auth: this.flowView(),
    }
  }

  async startLogin() {
    if (this.flow?.phase === 'pending' || this.flow?.phase === 'starting') {
      return { reused: true, status: this.status() }
    }
    if (this.operation) throw new Error('另一项 Livis 操作正在进行')
    this.operation = this.performStartLogin().finally(() => {
      this.operation = undefined
    })
    return this.operation
  }

  async performStartLogin() {
    if (this.disposed) throw new Error('Livis 管理器已停止')
    if (this.tokenStore.exists()) throw new Error('当前账号已授权')
    const active = this.jobStore.active()
    if (active.length > 0) {
      throw new Error(`还有 ${active.length} 个请求正在处理，请完成后再授权`)
    }
    const controller = new AbortController()
    let capturedRefreshToken
    const transientStore = {
      setRefreshToken(value) { capturedRefreshToken = value },
      getRefreshToken() { return capturedRefreshToken },
      clear() { capturedRefreshToken = undefined },
    }
    const client = this.createDeviceFlow(transientStore)
    const flow = {
      id: randomUUID(),
      phase: 'starting',
      controller,
      verificationUrl: undefined,
      userCode: undefined,
      expiresAt: undefined,
      pendingKind: undefined,
      error: undefined,
      agentId: undefined,
      completion: undefined,
    }
    this.flow = flow

    let device
    try {
      await this.relay.pause('management authorization preflight')
      try {
        const afterPause = this.jobStore.active()
        if (afterPause.length > 0) {
          throw new Error(`刚收到 ${afterPause.length} 个新请求，请完成后再授权`)
        }
      } finally {
        await this.relay.resume()
      }
      device = await client.requestDeviceCode({ force: true, signal: controller.signal })
      if (this.flow !== flow || controller.signal.aborted) throw new Error('设备授权已取消')
      flow.verificationUrl = safeVerificationUrl(
        device.verification_uri_complete || device.verification_uri,
        this.config,
      )
      flow.userCode = typeof device.user_code === 'string' && device.user_code
        ? device.user_code
        : undefined
      if (typeof device.device_code !== 'string' || !device.device_code) {
        throw new Error('授权服务返回的信息不完整，请重试')
      }
      flow.expiresAt = Date.now() + boundedSeconds(device.expires_in, 600) * 1000
      flow.phase = 'pending'
    } catch (error) {
      flow.phase = controller.signal.aborted ? 'cancelled' : 'failed'
      flow.error = cleanError(error)
      throw error
    }

    flow.completion = (async () => {
      try {
        const token = await client.pollForToken(device.device_code, {
          interval: device.interval ?? 5,
          expiresIn: device.expires_in,
          signal: controller.signal,
          onPending: ({ kind }) => {
            if (this.flow === flow) flow.pendingKind = kind
          },
        })
        if (this.flow !== flow || controller.signal.aborted) return
        const refreshToken = token.refreshToken || capturedRefreshToken
        if (!refreshToken) throw new Error('授权结果不完整，请重新授权')

        await this.adapter.dispose()
        if (this.flow !== flow || controller.signal.aborted) return
        this.identityStore.ensureDeviceId()
        const binding = this.identityStore.beginBinding()
        this.tokenStore.setRefreshToken(refreshToken)
        this.tokenManager.invalidate()
        flow.agentId = binding.agentId
        flow.phase = 'authorized'
        flow.pendingKind = undefined
        await this.relay.resume()
        await this.relay.checkState()
      } catch (error) {
        if (this.flow !== flow) return
        flow.phase = controller.signal.aborted ? 'cancelled' : 'failed'
        flow.error = cleanError(error)
      }
    })()
    void flow.completion.catch((error) => {
      this.logger.error(`dsh-livis-connector: 管理页授权异常: ${cleanError(error)}`)
    })
    return { reused: false, status: this.status() }
  }

  async cancelLogin(flowId) {
    const flow = this.flow
    if (!flow || !['starting', 'pending'].includes(flow.phase)) return this.status()
    if (flowId && flow.id !== flowId) throw new Error('授权流程已更新，请刷新页面后重试')
    flow.controller.abort(new Error('用户取消设备授权'))
    flow.phase = 'cancelled'
    flow.error = undefined
    if (flow.completion) await flow.completion.catch(() => {})
    return this.status()
  }

  async reconnect() {
    if (this.disposed) throw new Error('Livis 管理器已停止')
    if (this.operation) throw new Error('另一项 Livis 操作正在进行')
    this.operation = (async () => {
      if (!this.tokenStore.exists()) throw new Error('请先授权 Livis 账号')
      await this.relay.reconnectNow()
      return this.status()
    })().finally(() => {
      this.operation = undefined
    })
    return this.operation
  }

  async handle(endpoint, payload) {
    try {
      const body = objectPayload(payload)
      let value
      switch (endpoint) {
        case 'status': value = this.status(); break
        case 'login.start': value = await this.startLogin(); break
        case 'login.cancel': value = await this.cancelLogin(body.flowId); break
        case 'relay.reconnect': value = await this.reconnect(); break
        default: value = { actionError: `未知 Livis 管理操作：${endpoint}` }
      }
      return { ok: true, value }
    } catch (error) {
      return { ok: true, value: { actionError: cleanError(error), status: this.status() } }
    }
  }

  async dispose() {
    this.disposed = true
    const flow = this.flow
    if (flow && ['starting', 'pending'].includes(flow.phase)) {
      flow.controller.abort(new Error('插件停止'))
      if (flow.completion) await flow.completion.catch(() => {})
    }
    if (this.operation) await this.operation.catch(() => {})
  }
}
