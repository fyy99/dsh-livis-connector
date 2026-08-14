export const LIVIS_PRODUCTION = Object.freeze({
  clientId: '6qxd1MLZhAtdWipnmXe1dd',
  audience: 'rZgT0SETDNueMVAhfRN10',
  scope: 'super',
  idaasEndpoint: 'https://id.lixiang.com/api',
  relayWsUrl: 'wss://livis-pc-kit-gateway.livis.com/api/v1/ws',
  relayHttpUrl: 'https://livis-pc-kit-gateway.livis.com',
})

// 这些值是 Livis v1 线协议的兼容标识，并不表示本地运行时依赖 OpenClaw。
export const LIVIS_WIRE = Object.freeze({
  protocolVersion: '1',
  client: 'openclaw',
  nodeType: 'personl-device',
  nodeName: '我的电脑',
  nodeDescription: 'personl-device 我的电脑',
  deviceIdPrefix: 'pc_',
  agentIdPrefix: 'openclaw-',
})

export const FILE_POLICY = Object.freeze({
  maxBytes: 100 * 1024 * 1024,
  mimeTypes: Object.freeze({
    pdf: 'application/pdf',
    html: 'text/html',
    htm: 'text/html',
    md: 'text/markdown',
    markdown: 'text/markdown',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  }),
})

export const RELAY_POLICY = Object.freeze({
  heartbeatMs: 30_000,
  pongTimeoutMs: 60_000,
  ackTimeoutMs: 30_000,
  maxResultAttempts: 4,
  tokenRefreshAckTimeoutMs: 30_000,
  maxTokenRefreshFailures: 3,
  statePollMs: 2_000,
  terminalJobTtlMs: 24 * 60 * 60 * 1000,
})
