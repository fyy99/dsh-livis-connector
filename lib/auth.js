function errorWithResponse(message, response, data) {
  const error = new Error(message)
  error.status = response.status
  error.data = data
  return error
}

async function formRequest(baseUrl, pathname, fields, { signal, timeoutMs = 20_000 } = {}) {
  const requestSignal = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs)
  const response = await fetch(new URL(pathname, `${baseUrl}/`), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
    signal: requestSignal,
  })
  const raw = await response.text()
  let data
  try {
    data = raw ? JSON.parse(raw) : {}
  } catch {
    data = { raw }
  }
  if (!response.ok) throw errorWithResponse(`HTTP ${response.status}`, response, data)
  return data
}

function selectAudienceToken(data, audience) {
  const nested = data && audience && typeof data[audience] === 'object' ? data[audience] : data
  return { root: data || {}, token: nested || {} }
}

function nonEmptyString(value) {
  return typeof value === 'string' && value ? value : undefined
}

function boundedSeconds(value, fallback, { min = 1, max = 3600 } = {}) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

export class DeviceFlowClient {
  constructor(config, tokenStore, options = {}) {
    this.config = config
    this.tokenStore = tokenStore
    this.sleep = options.sleep || ((ms, signal) => new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason || new Error('已取消'))
        return
      }
      const onAbort = () => {
        clearTimeout(timer)
        reject(signal.reason || new Error('已取消'))
      }
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      }, ms)
      signal?.addEventListener('abort', onAbort, { once: true })
    }))
  }

  requestDeviceCode({ force = false, signal } = {}) {
    const fields = {
      client_id: this.config.clientId,
      scope: `${this.config.scope} offline_access`,
      audience: this.config.audience,
      offline_access: 'true',
    }
    if (force) fields.prompt = 'login'
    return formRequest(this.config.idaasEndpoint, 'aux', fields, { signal })
  }

  async pollForToken(deviceCode, { interval = 5, expiresIn, signal, onPending } = {}) {
    if (typeof deviceCode !== 'string' || !deviceCode) throw new Error('设备授权响应缺少 device_code')
    const deadline = Date.now() + boundedSeconds(expiresIn, 600) * 1000
    let intervalMs = boundedSeconds(interval, 5, { min: 1, max: 60 }) * 1000
    while (Date.now() < deadline) {
      signal?.throwIfAborted()
      await this.sleep(intervalMs, signal)
      signal?.throwIfAborted()
      try {
        const data = await formRequest(this.config.idaasEndpoint, 'token', {
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          device_code: deviceCode,
          client_id: this.config.clientId,
        }, { signal })
        const selected = selectAudienceToken(data, this.config.audience)
        const accessToken = nonEmptyString(selected.token.access_token)
        const refreshToken = nonEmptyString(selected.token.refresh_token)
        if (!accessToken) throw new Error('IDaaS 响应缺少有效的 access_token')
        if (refreshToken) this.tokenStore.setRefreshToken(refreshToken)
        return {
          accessToken,
          refreshToken,
          expiresIn: selected.token.expires_in || selected.root.expires_in || 3600,
          tokenType: selected.token.token_type || selected.root.token_type || 'Bearer',
          idToken: selected.root.id_token || selected.token.id_token,
        }
      } catch (error) {
        if (signal?.aborted) throw signal.reason || error
        const code = error.data?.error
        if ((error.status === 400 || error.status === 428) && code === 'authorization_pending') {
          onPending?.({ kind: 'pending' })
          continue
        }
        if ((error.status === 400 || error.status === 428) && code === 'slow_down') {
          intervalMs = Math.min(intervalMs + 5_000, 60_000)
          onPending?.({ kind: 'slow_down' })
          continue
        }
        if ((error.status === 400 || error.status === 428) && code === 'expired_token') {
          throw new Error('设备授权码已过期，请重新登录')
        }
        if ((error.status === 400 || error.status === 428) && code === 'access_denied') {
          throw new Error('用户拒绝了设备授权')
        }
        if (error.status === undefined || error.status === 429 || error.status >= 500) {
          intervalMs = Math.min(Math.max(5_000, intervalMs * 2), 30_000)
          onPending?.({ kind: 'transient', error })
          continue
        }
        if (error.status !== 400 && error.status !== 428) {
          throw new Error(`设备授权失败: HTTP ${error.status}`)
        }
        const safeCode = typeof code === 'string' && /^[a-z0-9_.-]{1,80}$/i.test(code)
          ? code
          : 'unknown_error'
        throw new Error(`设备授权失败: ${safeCode}`)
      }
    }
    throw new Error('设备授权超时，请重新登录')
  }
}

export class TokenManager {
  constructor(config, tokenStore) {
    this.config = config
    this.tokenStore = tokenStore
    this.cached = undefined
  }

  invalidate() {
    this.cached = undefined
  }

  async getAccessToken({ force = false, signal } = {}) {
    if (!force && this.cached && this.cached.expiresAt > Date.now() + 60_000) {
      return this.cached.accessToken
    }
    const refreshToken = this.tokenStore.getRefreshToken()
    if (!refreshToken) throw new Error('尚未登录 Livis')
    try {
      const data = await formRequest(this.config.idaasEndpoint, 'token', {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }, { signal })
      const selected = selectAudienceToken(data, this.config.audience)
      const accessToken = nonEmptyString(selected.token.access_token)
      const rotatedRefreshToken = nonEmptyString(selected.token.refresh_token)
      if (!accessToken) throw new Error('IDaaS 刷新响应缺少有效的 access_token')
      if (rotatedRefreshToken) this.tokenStore.setRefreshToken(rotatedRefreshToken)
      const expiresIn = Number(selected.token.expires_in || selected.root.expires_in || 3600)
      this.cached = {
        accessToken,
        expiresAt: Date.now() + Math.max(1, expiresIn) * 1000,
      }
      return this.cached.accessToken
    } catch (error) {
      if (error.status === 401) {
        this.tokenStore.clear()
        this.invalidate()
      }
      throw error
    }
  }

}
