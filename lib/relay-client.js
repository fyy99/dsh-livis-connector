import WebSocket from 'ws'
import { commonEnvelope, connectEnvelope, parseExecMessage, resultPayload, withProtocolVersion } from './protocol.js'
import { DshCancelledError } from './dsh-adapter.js'

function errorText(error) {
  const text = error instanceof Error ? error.message : String(error)
  return text.replace(/[\r\n]+/g, ' ').slice(0, 500)
}

export class LivisRelayClient {
  constructor({ config, tokenStore, identityStore, tokenManager, jobStore, adapter, logger = console, WebSocketImpl = WebSocket }) {
    this.config = config
    this.tokenStore = tokenStore
    this.identityStore = identityStore
    this.tokenManager = tokenManager
    this.jobStore = jobStore
    this.adapter = adapter
    this.logger = logger
    this.WebSocketImpl = WebSocketImpl
    this.socket = undefined
    this.connecting = undefined
    this.reconnectTimer = undefined
    this.heartbeatTimer = undefined
    this.stateTimer = undefined
    this.tokenAckTimer = undefined
    this.reconnectAttempts = 0
    this.tokenRefreshFailures = 0
    this.lastPongAt = 0
    this.connectedAgentId = undefined
    this.connectedRefreshToken = undefined
    this.stopped = true
    this.paused = false
    this.phase = 'stopped'
    this.relayAcknowledged = false
    this.lastError = undefined
    this.nextReconnectAt = undefined
    this.lastConnectedAt = undefined
    this.lastInboundAt = undefined
    this.lastResultAckAt = undefined
    this.processing = false
    this.drainPromise = undefined
    this.pendingResultAcks = new Map()
    this.incoming = Promise.resolve()
    this.waitState = undefined
    this.lastJobPruneAt = 0
  }

  async start() {
    if (!this.stopped) return
    this.stopped = false
    this.paused = false
    this.phase = 'idle'
    this.stateTimer = setInterval(() => void this.checkState(), this.config.statePollMs)
    this.stateTimer.unref?.()
    await this.checkState()
  }

  isOpen() {
    return this.socket?.readyState === this.WebSocketImpl.OPEN
  }

  snapshot() {
    return {
      phase: this.phase,
      socketOpen: this.isOpen(),
      relayAcknowledged: this.relayAcknowledged,
      paused: this.paused,
      reconnectAttempts: this.reconnectAttempts,
      nextReconnectAt: this.nextReconnectAt,
      lastError: this.lastError,
      lastConnectedAt: this.lastConnectedAt,
      lastInboundAt: this.lastInboundAt,
      lastResultAckAt: this.lastResultAckAt,
    }
  }

  identity() {
    const state = this.identityStore.read()
    return { agentId: state.agentId, deviceId: state.deviceId || this.identityStore.ensureDeviceId() }
  }

  async checkState() {
    if (this.stopped) return
    if (this.paused) {
      this.phase = 'paused'
      return
    }
    if (Date.now() - this.lastJobPruneAt >= 60_000) {
      this.jobStore.pruneExpired()
      this.lastJobPruneAt = Date.now()
    }
    let refreshToken
    let agentId
    try {
      refreshToken = this.tokenStore.getRefreshToken()
      agentId = this.identityStore.read().agentId
    } catch (error) {
      this.logger.error(`dsh-livis-connector: 状态文件不可用: ${errorText(error)}`)
      return
    }
    if (!refreshToken || !agentId) {
      const state = !refreshToken ? 'not-logged-in' : 'not-bound'
      this.phase = !refreshToken ? 'signed-out' : 'awaiting-agent'
      this.relayAcknowledged = false
      if (this.waitState !== state) {
        this.waitState = state
        this.logger.info(`dsh-livis-connector: ${!refreshToken ? '等待登录' : '等待生成 Agent ID'}`)
      }
      if (this.socket) this.socket.close(1000, 'local credentials removed')
      return
    }
    this.waitState = undefined
    if (this.isOpen() && (agentId !== this.connectedAgentId || refreshToken !== this.connectedRefreshToken)) {
      this.tokenManager.invalidate()
      this.socket.close(1000, 'local credentials changed')
      return
    }
    if (!this.socket && !this.connecting && !this.reconnectTimer) await this.connect()
  }

  async connect() {
    if (this.stopped || this.paused || this.connecting || this.isOpen()) return
    const initialRefreshToken = this.tokenStore.getRefreshToken()
    const initialIdentity = this.identity()
    if (!initialRefreshToken || !initialIdentity.agentId) return
    this.phase = 'connecting'
    this.nextReconnectAt = undefined
    this.connecting = (async () => {
      const accessToken = await this.tokenManager.getAccessToken()
      if (this.stopped || this.paused) return
      const refreshToken = this.tokenStore.getRefreshToken()
      const { agentId, deviceId } = this.identity()
      if (!refreshToken || !agentId) return
      if (agentId !== initialIdentity.agentId) {
        this.tokenManager.invalidate()
        return
      }
      const url = withProtocolVersion(this.config.relayWsUrl)
      await new Promise((resolve, reject) => {
        const socket = new this.WebSocketImpl(url, { handshakeTimeout: 20_000, maxPayload: 1024 * 1024 })
        this.socket = socket
        let opened = false
        socket.once('open', () => {
          if (this.socket !== socket || this.stopped || this.paused) {
            try {
              socket.close(1000, 'connection no longer needed')
            } catch {
              socket.terminate()
            }
            resolve()
            return
          }
          opened = true
          this.connectedAgentId = agentId
          this.connectedRefreshToken = refreshToken
          this.lastPongAt = Date.now()
          this.phase = 'handshaking'
          this.relayAcknowledged = false
          socket.send(JSON.stringify(connectEnvelope({ agentId, deviceId, accessToken, refreshToken })))
          this.startHeartbeat()
          this.logger.info('dsh-livis-connector: 已连接 Livis relay，握手已发送')
          void this.replayReady().catch((error) => {
            this.logger.error(`dsh-livis-connector: 结果恢复异常: ${errorText(error)}`)
          })
          void this.drainQueue().catch((error) => {
            this.logger.error(`dsh-livis-connector: 任务队列异常: ${errorText(error)}`)
          })
          resolve()
        })
        socket.on('pong', () => {
          if (this.socket === socket) this.lastPongAt = Date.now()
        })
        socket.on('message', (data, isBinary) => {
          if (this.socket !== socket || isBinary) return
          const raw = data.toString('utf8')
          this.incoming = this.incoming.then(() => this.handleRaw(raw)).catch((error) => {
            this.logger.error(`dsh-livis-connector: 入站处理失败: ${errorText(error)}`)
          })
        })
        socket.once('error', (error) => {
          if (!opened) reject(error)
          else this.logger.warn(`dsh-livis-connector: WebSocket 错误: ${errorText(error)}`)
        })
        socket.once('close', (code, reasonBuffer) => {
          if (this.socket !== socket) {
            if (!opened) reject(new Error(`WebSocket 在握手前关闭: ${code}`))
            return
          }
          this.socket = undefined
          this.connectedAgentId = undefined
          this.connectedRefreshToken = undefined
          this.stopHeartbeat()
          this.relayAcknowledged = false
          this.clearTokenAckTimer()
          for (const [jobId, timer] of this.pendingResultAcks) {
            clearTimeout(timer)
            this.pendingResultAcks.delete(jobId)
            const job = this.jobStore.get(jobId)
            if (job?.result) this.jobStore.markReady(jobId, job.result)
          }
          if (!opened) reject(new Error(`WebSocket 在握手前关闭: ${code}`))
          if (!this.stopped && !this.paused) {
            const reason = reasonBuffer?.toString('utf8') || ''
            this.phase = 'reconnecting'
            this.logger.warn(`dsh-livis-connector: relay 已断开 (${code}${reason ? `, ${reason}` : ''})`)
            this.scheduleReconnect()
          } else if (this.paused) {
            this.phase = 'paused'
          }
        })
      })
    })().catch((error) => {
      this.lastError = errorText(error)
      if (!this.paused && !this.stopped) this.phase = 'reconnecting'
      this.logger.warn(`dsh-livis-connector: 连接失败: ${errorText(error)}`)
      this.scheduleReconnect()
    }).finally(() => {
      this.connecting = undefined
    })
    await this.connecting
  }

  scheduleReconnect() {
    if (this.stopped || this.paused || this.reconnectTimer || !this.tokenStore.getRefreshToken()) return
    this.reconnectAttempts += 1
    const base = Math.min(1000 * 2 ** (this.reconnectAttempts - 1), 60_000)
    const delay = Math.max(1000, Math.round(base * (0.8 + Math.random() * 0.4)))
    this.phase = 'reconnecting'
    this.nextReconnectAt = Date.now() + delay
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined
      this.nextReconnectAt = undefined
      void this.connect()
    }, delay)
    this.reconnectTimer.unref?.()
  }

  startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(() => {
      if (!this.isOpen()) return
      if (Date.now() - this.lastPongAt > this.config.pongTimeoutMs) {
        this.logger.warn('dsh-livis-connector: pong 超时，终止僵尸连接')
        this.socket.terminate()
        return
      }
      this.socket.ping()
      this.sendCommon('heartbeat', crypto.randomUUID(), {})
    }, this.config.heartbeatMs)
    this.heartbeatTimer.unref?.()
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = undefined
  }

  sendCommon(type, jobId, payload) {
    if (!this.isOpen()) return false
    const { agentId, deviceId } = this.identity()
    this.socket.send(JSON.stringify(commonEnvelope(type, { agentId, deviceId, jobId }, payload)))
    return true
  }

  async handleRaw(raw) {
    if (this.stopped) return
    let message
    try {
      message = JSON.parse(raw)
    } catch {
      this.logger.warn('dsh-livis-connector: 丢弃非 JSON relay 消息')
      return
    }
    switch (message.type) {
      case 'connected':
        this.reconnectAttempts = 0
        this.relayAcknowledged = true
        this.phase = 'connected'
        this.lastConnectedAt = Date.now()
        this.lastError = undefined
        this.logger.info('dsh-livis-connector: Livis relay 已确认连接')
        return
      case 'send_message':
        await this.handleSendMessage(message)
        return
      case 'cancel_chat':
        this.handleCancel(message)
        return
      case 'ack_send_result':
        this.handleResultAck(message)
        return
      case 'token_expiring':
        await this.refreshRelayToken()
        return
      case 'token_refreshed':
        this.clearTokenAckTimer()
        this.tokenRefreshFailures = 0
        return
      default:
        this.logger.warn(`dsh-livis-connector: 忽略未知 relay 消息类型: ${String(message.type)}`)
    }
  }

  async handleSendMessage(message) {
    const parsed = parseExecMessage(message)
    const jobId = parsed.jobId || (typeof message.metadata?.job_id === 'string' ? message.metadata.job_id : '')
    if (!jobId) {
      this.logger.warn('dsh-livis-connector: 丢弃缺少 job_id 的 send_message')
      return
    }
    this.lastInboundAt = Date.now()
    this.identityStore.markBindingVerified(this.lastInboundAt)
    const current = this.jobStore.get(jobId)
    if (!current) {
      if (parsed.ok) this.jobStore.create(parsed)
      else this.jobStore.createError(jobId, parsed.error)
    }
    this.sendCommon('ack_send_message', jobId, {})
    const job = this.jobStore.get(jobId)
    if (job.status === 'ready' || job.status === 'delivering') {
      this.deliver(jobId)
    } else if (job.status === 'queued') {
      void this.drainQueue().catch((error) => {
        this.logger.error(`dsh-livis-connector: 任务队列异常: ${errorText(error)}`)
      })
    }
  }

  drainQueue() {
    if (this.drainPromise) return this.drainPromise
    this.processing = true
    this.drainPromise = (async () => {
      // 先让出一个 microtask，确保 drainPromise 已完成赋值；否则空队列会同步
      // 进入 finally，再被外层赋值覆盖成一个永久残留的已完成 Promise。
      await Promise.resolve()
      try {
        while (!this.stopped) {
          const job = this.jobStore.queued()[0]
          if (!job) return
          this.jobStore.markRunning(job.jobId)
          try {
            const response = await this.adapter.execute(job)
            const data = resultPayload(response.text, response.files)
            this.jobStore.markReady(job.jobId, data)
          } catch (error) {
            if (error instanceof DshCancelledError || this.jobStore.get(job.jobId)?.status === 'canceled') continue
            this.jobStore.markFailed(job.jobId, resultPayload(`DSH 执行失败：${errorText(error)}`))
          }
          if (this.isOpen()) this.deliver(job.jobId)
        }
      } finally {
        this.processing = false
        this.drainPromise = undefined
      }
    })()
    return this.drainPromise
  }

  deliver(jobId) {
    const job = this.jobStore.get(jobId)
    if (!job?.result || !this.isOpen()) return false
    const oldTimer = this.pendingResultAcks.get(jobId)
    if (oldTimer) clearTimeout(oldTimer)
    const delivering = this.jobStore.markDelivering(jobId)
    if (!this.sendCommon('send_result', jobId, { data: job.result })) {
      this.jobStore.markReady(jobId, job.result)
      return false
    }
    const timer = setTimeout(() => {
      this.pendingResultAcks.delete(jobId)
      const latest = this.jobStore.get(jobId)
      if (!latest?.result) return
      if (!this.isOpen()) {
        this.jobStore.markReady(jobId, latest.result)
      } else if (Number(delivering.deliveryAttempts) < this.config.maxResultAttempts) {
        this.deliver(jobId)
      } else {
        this.jobStore.markReady(jobId, latest.result)
        this.logger.warn(`dsh-livis-connector: send_result 未获确认，等待重连后重发 (job_id=${jobId})`)
      }
    }, this.config.ackTimeoutMs)
    timer.unref?.()
    this.pendingResultAcks.set(jobId, timer)
    return true
  }

  async replayReady() {
    for (const job of this.jobStore.ready()) this.deliver(job.jobId)
  }

  handleResultAck(message) {
    const jobId = message.payload?.ref_msg_id || message.metadata?.job_id || message.metadata?.msg_id || ''
    if (!jobId) return
    const timer = this.pendingResultAcks.get(jobId)
    if (timer) clearTimeout(timer)
    this.pendingResultAcks.delete(jobId)
    if (this.jobStore.get(jobId)) {
      this.jobStore.markCompleted(jobId)
      this.lastResultAckAt = Date.now()
    }
  }

  async closeSocket(reason) {
    const socket = this.socket
    if (!socket || socket.readyState === this.WebSocketImpl.CLOSED) return
    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        socket.terminate()
        resolve()
      }, 2_000)
      socket.once('close', () => {
        clearTimeout(timeout)
        resolve()
      })
      try {
        socket.close(1000, reason)
      } catch {
        socket.terminate()
      }
    })
  }

  async pause(reason = 'management pause') {
    if (this.stopped) return
    this.paused = true
    this.phase = 'paused'
    this.nextReconnectAt = undefined
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectTimer = undefined
    await this.closeSocket(reason)
    if (this.connecting) await this.connecting
    // closeSocket 返回后不会再有新帧；等待已经进入事件队列的帧完成落库，
    // 让管理操作可以在静止视图上再次检查活动任务。
    await this.incoming.catch(() => {})
  }

  async resume() {
    if (this.stopped) return
    this.paused = false
    this.phase = 'idle'
    await this.checkState()
  }

  async reconnectNow() {
    if (this.stopped) throw new Error('Livis relay 尚未启动')
    await this.pause('manual reconnect')
    this.reconnectAttempts = 0
    this.lastError = undefined
    await this.resume()
    return this.snapshot()
  }

  handleCancel(message) {
    const jobId = typeof message.metadata?.job_id === 'string' ? message.metadata.job_id : ''
    if (!jobId) return
    this.sendCommon('ack_cancel_chat', jobId, {})
    const timer = this.pendingResultAcks.get(jobId)
    if (timer) clearTimeout(timer)
    this.pendingResultAcks.delete(jobId)
    if (this.jobStore.get(jobId)) this.jobStore.markCanceled(jobId)
    this.adapter.cancel(jobId)
  }

  async refreshRelayToken() {
    try {
      const token = await this.tokenManager.getAccessToken({ force: true })
      const refreshToken = this.tokenStore.getRefreshToken()
      if (!refreshToken) throw new Error('refresh token 已失效')
      this.sendCommon('token_refresh', '', { token, refresh_token: refreshToken })
      this.clearTokenAckTimer()
      this.tokenAckTimer = setTimeout(() => this.tokenRefreshFailed('token_refreshed 超时'), this.config.tokenRefreshAckTimeoutMs)
      this.tokenAckTimer.unref?.()
    } catch (error) {
      this.tokenRefreshFailed(errorText(error))
    }
  }

  tokenRefreshFailed(reason) {
    this.clearTokenAckTimer()
    this.tokenRefreshFailures += 1
    this.logger.warn(`dsh-livis-connector: relay token 刷新失败 ${this.tokenRefreshFailures}/${this.config.maxTokenRefreshFailures}: ${reason}`)
    if (this.tokenRefreshFailures >= this.config.maxTokenRefreshFailures && this.socket) {
      this.socket.close(1008, 'token refresh failure')
    }
  }

  clearTokenAckTimer() {
    if (this.tokenAckTimer) clearTimeout(this.tokenAckTimer)
    this.tokenAckTimer = undefined
  }

  async stop() {
    if (this.stopped) return
    this.stopped = true
    this.paused = false
    this.phase = 'stopped'
    this.relayAcknowledged = false
    if (this.stateTimer) clearInterval(this.stateTimer)
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.stateTimer = undefined
    this.reconnectTimer = undefined
    this.stopHeartbeat()
    this.clearTokenAckTimer()
    for (const timer of this.pendingResultAcks.values()) clearTimeout(timer)
    this.pendingResultAcks.clear()
    await this.closeSocket('plugin stopped')
    this.socket = undefined
    if (this.connecting) await this.connecting
    await this.adapter.dispose()
    if (this.drainPromise) await this.drainPromise
    await this.incoming.catch(() => {})
  }
}
