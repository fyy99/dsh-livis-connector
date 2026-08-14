import { randomUUID } from 'node:crypto'
import { LIVIS_WIRE } from './constants.js'

export function withProtocolVersion(rawUrl) {
  const url = new URL(rawUrl)
  url.searchParams.set('protocol_version', LIVIS_WIRE.protocolVersion)
  return url.toString()
}

export function connectEnvelope({ agentId, deviceId, accessToken, refreshToken }) {
  return {
    type: 'connect',
    metadata: {
      msg_id: randomUUID(),
      job_id: randomUUID(),
      agent_id: agentId,
      timestamp: Date.now(),
    },
    payload: {
      device_id: deviceId,
      node_name: LIVIS_WIRE.nodeName,
      node_desc: LIVIS_WIRE.nodeDescription,
      client: LIVIS_WIRE.client,
      token: accessToken,
      refresh_token: refreshToken,
    },
  }
}

export function commonEnvelope(type, { agentId, deviceId, jobId = randomUUID() }, payload = {}) {
  return {
    type,
    metadata: {
      msg_id: randomUUID(),
      job_id: jobId,
      agent_id: agentId,
      device_id: deviceId,
      timestamp: Date.now(),
      client: LIVIS_WIRE.client,
    },
    payload: {
      ...payload,
      nodeType: LIVIS_WIRE.nodeType,
    },
  }
}

export function parseExecMessage(message) {
  if (!message || typeof message !== 'object') return { ok: false, error: '消息不是对象' }
  const jobId = typeof message.metadata?.job_id === 'string' ? message.metadata.job_id : ''
  if (!jobId) return { ok: false, error: '消息缺少 metadata.job_id' }
  let data = message.payload?.data
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return { ok: false, jobId, error: 'payload.data 不是有效 JSON' }
    }
  }
  if (!data || typeof data !== 'object') return { ok: false, jobId, error: 'payload.data 不是对象' }
  if (data.type !== 'exec') return { ok: false, jobId, error: `不支持的消息类型: ${String(data.type || '')}` }
  if (typeof data.content !== 'string' || !data.content.trim()) {
    return { ok: false, jobId, error: 'exec.content 不能为空' }
  }
  return {
    ok: true,
    jobId,
    msgId: typeof message.metadata?.msg_id === 'string' ? message.metadata.msg_id : '',
    fromNodeId: typeof message.payload?.from_node_id === 'string' ? message.payload.from_node_id : 'unknown',
    fromNodeType: typeof message.payload?.from_node_type === 'string' ? message.payload.from_node_type : undefined,
    content: data.content,
  }
}

export function resultPayload(text, files = []) {
  return JSON.stringify(files.length ? { text, files } : { text })
}
