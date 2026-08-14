import { isAbsolute, join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { LIVIS_PRODUCTION, RELAY_POLICY } from './constants.js'

function localhost(url) {
  return ['127.0.0.1', 'localhost', '::1'].includes(url.hostname)
}

function validateEndpoint(raw, secureProtocol, label) {
  const url = new URL(raw)
  if (url.protocol !== secureProtocol && !localhost(url)) {
    throw new Error(`${label} 必须使用 ${secureProtocol}，仅 localhost 测试可使用明文协议`)
  }
  return url.toString().replace(/\/$/, '')
}

function absolutePath(value, fallback, label) {
  const path = value || fallback
  if (!isAbsolute(path)) throw new Error(`${label} 必须是绝对路径: ${path}`)
  return resolve(path)
}

export function resolvePluginConfig(raw = {}) {
  const cwd = process.cwd()
  const dshHome = process.env.DSH_HOME
  const stateFallback = dshHome && isAbsolute(dshHome)
    ? join(dshHome, 'livis')
    : join(homedir(), '.dsh', 'livis')
  const workspaceRoot = absolutePath(raw.workspaceRoot, cwd, 'workspaceRoot')
  if (Boolean(raw.provider) !== Boolean(raw.model)) {
    throw new Error('provider 与 model 必须同时配置或同时省略')
  }
  return {
    enabled: raw.enabled !== false,
    stateDir: absolutePath(raw.stateDir, stateFallback, 'stateDir'),
    workspaceRoot,
    uploadRoot: absolutePath(raw.uploadRoot, workspaceRoot, 'uploadRoot'),
    provider: raw.provider || undefined,
    model: raw.model || undefined,
    agentPreset: raw.agentPreset || undefined,
    clientId: raw.clientId || LIVIS_PRODUCTION.clientId,
    audience: raw.audience || LIVIS_PRODUCTION.audience,
    scope: raw.scope || LIVIS_PRODUCTION.scope,
    idaasEndpoint: validateEndpoint(raw.idaasEndpoint || LIVIS_PRODUCTION.idaasEndpoint, 'https:', 'idaasEndpoint'),
    relayWsUrl: validateEndpoint(raw.relayWsUrl || LIVIS_PRODUCTION.relayWsUrl, 'wss:', 'relayWsUrl'),
    relayHttpUrl: validateEndpoint(raw.relayHttpUrl || LIVIS_PRODUCTION.relayHttpUrl, 'https:', 'relayHttpUrl'),
    heartbeatMs: raw.heartbeatMs || RELAY_POLICY.heartbeatMs,
    pongTimeoutMs: raw.pongTimeoutMs || RELAY_POLICY.pongTimeoutMs,
    ackTimeoutMs: raw.ackTimeoutMs || RELAY_POLICY.ackTimeoutMs,
    maxResultAttempts: raw.maxResultAttempts || RELAY_POLICY.maxResultAttempts,
    tokenRefreshAckTimeoutMs: raw.tokenRefreshAckTimeoutMs || RELAY_POLICY.tokenRefreshAckTimeoutMs,
    maxTokenRefreshFailures: raw.maxTokenRefreshFailures || RELAY_POLICY.maxTokenRefreshFailures,
    statePollMs: raw.statePollMs || RELAY_POLICY.statePollMs,
    terminalJobTtlMs: raw.terminalJobTtlMs || RELAY_POLICY.terminalJobTtlMs,
  }
}
