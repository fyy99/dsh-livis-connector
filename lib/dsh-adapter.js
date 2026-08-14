import { randomUUID } from 'node:crypto'

export class DshCancelledError extends Error {
  constructor() {
    super('DSH 请求已取消')
    this.name = 'DshCancelledError'
  }
}

function userMessage(text) {
  const message = {
    id: randomUUID(),
    role: 'user',
    content: [Object.freeze({ type: 'text', text })],
    source: Object.freeze({ kind: 'user' }),
  }
  Object.freeze(message.content)
  return Object.freeze(message)
}

function agentOptions(ctx, config) {
  if (config.provider && config.model) return { provider: config.provider, model: config.model }
  const selection = ctx.agentDefaultModel.currentSelection()
  return { provider: selection.provider, model: selection.model }
}

function fileTool(adapter) {
  return {
    name: 'livis_upload_file',
    description: '把当前 Livis 请求所需的工作区文档上传给用户。仅支持 uploadRoot 内的 pdf/html/htm/md/markdown/doc/docx 文件。',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'uploadRoot 内的绝对路径或相对路径' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: `文件已上传到 Livis：${value.name}` }],
    },
    async execute(args, execution) {
      const inflight = adapter.inflight
      if (!inflight) throw new Error('当前没有 Livis 请求，拒绝上传')
      const descriptor = await adapter.fileBridge.upload(args.path, inflight.jobId, { signal: execution.signal })
      inflight.files.push(descriptor)
      return descriptor
    },
  }
}

export class DshSessionAdapter {
  constructor(ctx, config, identityStore, fileBridge, logger = console) {
    this.ctx = ctx
    this.config = config
    this.identityStore = identityStore
    this.fileBridge = fileBridge
    this.logger = logger
    this.handle = undefined
    this.inflight = undefined
    this.starting = undefined

    ctx.on('agent/inbox/claimed', ({ agent, message, turn }) => {
      if (agent !== this.handle?.agent || message.id !== this.inflight?.messageId) return
      this.inflight.turn = turn
    })
    ctx.on('session/event', (session, event) => {
      const inflight = this.inflight
      if (!inflight || session !== this.handle?.agent.session) return
      if (event.type === 'assistant/message' && inflight.turn === event.data.turn) {
        const text = (event.data.message.content || [])
          .filter((block) => block.type === 'text')
          .map((block) => block.text)
          .join('')
        if (text) inflight.text = text
      }
      if (event.type === 'turn/end' && inflight.turn === event.data.turn) {
        inflight.endReason = event.data.reason
        const reason = event.data.reason
        if (reason?.kind === 'error') {
          inflight.failure = new Error(`DSH turn 失败: ${reason.error?.message || 'unknown'}`)
        } else if (reason?.kind === 'blocked') {
          inflight.failure = new Error('DSH 请求被预处理策略阻止')
        } else if (reason?.kind === 'aborted' && !inflight.cancelled) {
          inflight.failure = new Error(`DSH turn 被中止: ${reason.reason?.kind || 'unknown'}`)
        } else if (reason?.kind === 'interrupted') {
          inflight.failure = new Error('DSH turn 因进程中断而未完成')
        } else if (reason?.kind === 'max-tokens') {
          inflight.failure = new Error('DSH 达到模型输出上限，未形成完整结果')
        }
      }
    })
    ctx.on('agent/error', ({ agent, turn, error }) => {
      const inflight = this.inflight
      if (!inflight || agent !== this.handle?.agent) return
      if (inflight.turn === undefined || inflight.turn === turn) {
        inflight.failure = error instanceof Error ? error : new Error(String(error))
      }
    })
  }

  rejectInflight(error) {
    const inflight = this.inflight
    if (!inflight) return
    this.inflight = undefined
    inflight.reject(error)
  }

  async ensureAgent() {
    if (this.handle) return this.handle.agent
    if (this.starting) return this.starting
    this.starting = (async () => {
      const sessionId = this.identityStore.ensureSessionId()
      const identity = this.identityStore.read()
      if (this.ctx.agents.get(sessionId)) {
        throw new Error(`DSH session ${sessionId} 已由其他运行实例占用`)
      }
      const presetId = identity.sessionReady && identity.agentPreset
        ? identity.agentPreset
        : (await this.ctx.agentPresets.resolve(this.config.agentPreset)).id
      const setup = async (agentCtx) => {
        await this.ctx.agentPresets.mount(agentCtx, presetId)
        // Livis v1 没有承接 DSH 阻塞式问答的响应帧。隐藏这些工具后，
        // 模型会把澄清问题作为普通文本返回，用户可用下一条 Livis 消息回答。
        // 自定义 preset 可能没有这些工具；restrict 对未知名字会 fail loud，故先过滤。
        const blockingTools = ['ask_user_question', 'exit_plan_mode']
          .filter((name) => agentCtx.tools.get(name, agentCtx.agent) !== undefined)
        if (blockingTools.length > 0) agentCtx.tools.restrict({ deny: blockingTools })
        agentCtx.tools.register(fileTool(this))
      }
      const create = async () => {
        const created = await this.ctx.agents.create({
          sessionId,
          meta: { cwd: this.config.workspaceRoot, agentPreset: presetId },
          agentOptions: agentOptions(this.ctx, this.config),
          setup,
        })
        await this.ctx.sessions.flush(created.agent.session)
        this.identityStore.markSessionReady(sessionId, presetId)
        return created
      }
      let handle
      if (identity.sessionReady) {
        try {
          handle = await this.ctx.agents.resume({
            resumeSessionId: sessionId,
            agentOptions: agentOptions(this.ctx, this.config),
            setup,
          })
        } catch (error) {
          const persisted = (await this.ctx.sessionPersistence.list()).some((header) => header.id === sessionId)
          if (persisted) throw error
          this.logger.warn(`dsh-livis-connector: session ${sessionId} 尚未物化，改为按原 ID 创建`)
          handle = await create()
        }
      } else {
        handle = await create()
      }
      // 远端通道不能展示本地审批 UI；确定性拒绝比无限等待更安全。
      this.ctx.approval.setPolicy(handle.agent, 'never')
      await this.ctx.sessions.flush(handle.agent.session)
      this.handle = handle
      return handle.agent
    })().finally(() => {
      this.starting = undefined
    })
    return this.starting
  }

  async execute(job) {
    if (this.inflight) throw new Error('DSH Livis adapter 只允许单请求串行执行')
    const agent = await this.ensureAgent()
    const message = userMessage(job.content)
    return new Promise((resolve, reject) => {
      const inflight = {
        jobId: job.jobId,
        messageId: message.id,
        turn: undefined,
        endReason: undefined,
        failure: undefined,
        cancelled: false,
        text: '',
        files: [],
        resolve,
        reject,
      }
      this.inflight = inflight
      try {
        agent.followup(message)
      } catch (error) {
        this.inflight = undefined
        reject(error)
        return
      }
      void agent.whenIdle().then(async () => {
        if (this.inflight !== inflight) return
        this.inflight = undefined
        if (inflight.cancelled) {
          reject(new DshCancelledError())
          return
        }
        if (inflight.failure) {
          reject(inflight.failure)
          return
        }
        if (!inflight.endReason) {
          reject(new Error('DSH 请求未形成可提交的 turn'))
          return
        }
        const text = inflight.text.trim()
        if (!text) {
          reject(new Error('DSH 返回了空结果'))
          return
        }
        await this.ctx.sessions.flush(agent.session)
        resolve({ text, files: inflight.files })
      }, reject).catch(reject)
    })
  }

  cancel(jobId) {
    if (this.inflight?.jobId !== jobId || !this.handle) return false
    this.inflight.cancelled = true
    this.handle.agent.cancel({ kind: 'user' })
    return true
  }

  async dispose() {
    if (this.inflight && this.handle) {
      const inflight = this.inflight
      inflight.cancelled = true
      this.handle.agent.cancel({ kind: 'user' })
      try {
        await this.handle.agent.whenIdle()
      } catch (error) {
        if (this.inflight === inflight) {
          this.inflight = undefined
          inflight.reject(error)
        }
      }
      if (this.inflight === inflight) {
        this.inflight = undefined
        inflight.reject(new DshCancelledError())
      }
    }
    const handle = this.handle
    this.handle = undefined
    if (handle) {
      await this.ctx.sessions.flush(handle.agent.session)
      await handle.dispose()
    }
  }
}
