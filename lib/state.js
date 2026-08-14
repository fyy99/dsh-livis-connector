import { existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { LIVIS_WIRE } from './constants.js'
import { atomicWriteJson, ensureSecureDir, readJsonFile } from './secure-store.js'

export class TokenStore {
  constructor(stateDir) {
    ensureSecureDir(stateDir)
    this.path = join(stateDir, 'tokens.json')
  }

  getRefreshToken() {
    const state = readJsonFile(this.path, { version: 1 })
    return typeof state.refreshToken === 'string' && state.refreshToken ? state.refreshToken : undefined
  }

  setRefreshToken(refreshToken) {
    if (typeof refreshToken !== 'string' || !refreshToken) throw new Error('refresh token 不能为空')
    atomicWriteJson(this.path, { version: 1, refreshToken, updatedAt: Date.now() })
  }

  clear() {
    try {
      unlinkSync(this.path)
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
  }

  exists() {
    return existsSync(this.path) && Boolean(this.getRefreshToken())
  }
}

export class IdentityStore {
  constructor(stateDir) {
    ensureSecureDir(stateDir)
    this.path = join(stateDir, 'identity.json')
  }

  read() {
    return readJsonFile(this.path, { version: 1 })
  }

  write(next) {
    atomicWriteJson(this.path, { version: 1, ...next, updatedAt: Date.now() })
  }

  ensureDeviceId() {
    const state = this.read()
    if (state.deviceId) return state.deviceId
    const deviceId = `${LIVIS_WIRE.deviceIdPrefix}${randomUUID()}`
    this.write({ ...state, deviceId })
    return deviceId
  }

  ensureAgentId({ rotate = false } = {}) {
    const state = this.read()
    if (state.agentId && !rotate) return state.agentId
    const agentId = `${LIVIS_WIRE.agentIdPrefix}${randomUUID()}`
    this.write({ ...state, agentId })
    return agentId
  }

  ensureSessionId() {
    const state = this.read()
    if (state.sessionId) return state.sessionId
    const sessionId = randomUUID()
    this.write({ ...state, sessionId, sessionReady: false })
    return sessionId
  }

  beginBinding() {
    const state = this.read()
    const now = Date.now()
    const next = {
      ...state,
      agentId: `${LIVIS_WIRE.agentIdPrefix}${randomUUID()}`,
      sessionId: randomUUID(),
      sessionReady: false,
      bindingStartedAt: now,
    }
    delete next.agentPreset
    delete next.bindingVerifiedAt
    this.write(next)
    return {
      agentId: next.agentId,
      sessionId: next.sessionId,
      bindingStartedAt: now,
    }
  }

  markBindingVerified(at = Date.now()) {
    const state = this.read()
    if (!state.agentId || state.bindingVerifiedAt) return state.bindingVerifiedAt
    this.write({ ...state, bindingVerifiedAt: at })
    return at
  }

  markSessionReady(sessionId, agentPreset) {
    const state = this.read()
    if (state.sessionId !== sessionId) throw new Error('DSH session 标识已变化')
    this.write({ ...state, sessionReady: true, agentPreset })
  }

}
