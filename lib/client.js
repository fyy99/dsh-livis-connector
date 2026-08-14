window.__ModuleLoader__.load({
  id: 'dsh-livis-connector',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const React = require('react')
    const { createElement: h, Fragment, useEffect, useRef, useState } = React

    const css = [
      '.livis-page{width:100%;max-width:820px;color:var(--dsw-alias-label-primary);display:flex;flex-direction:column;gap:16px;padding:2px 0 28px}',
      '.livis-hero{padding:4px 2px 2px}',
      '.livis-hero h2{margin:0}',
      '.livis-hero h2{font-size:22px;line-height:30px;letter-spacing:-.02em}',
      '.livis-hero p{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}',
      '.livis-steps{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}',
      '.livis-step{min-width:0;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:12px;padding:13px 14px;display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;align-content:start;align-items:start;transition:border-color .16s ease,background .16s ease,box-shadow .16s ease}',
      '.livis-step[data-state=active]{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 58%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 7%,var(--dsw-alias-bg-layer-3));box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-business-primary) 16%,transparent)}',
      '.livis-step[data-state=done]{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 34%,var(--dsw-alias-border-l2))}',
      '.livis-step-index{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-tertiary);font-size:12px;font-weight:700}',
      '.livis-step[data-state=done] .livis-step-index{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent);color:var(--dsw-alias-state-success-primary)}',
      '.livis-step[data-state=active] .livis-step-index{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,transparent);color:var(--dsw-alias-state-business-primary)}',
      '.livis-step-copy{min-width:0}',
      '.livis-step strong{display:block;font-size:13px;line-height:19px}',
      '.livis-step-detail{display:block;margin-top:2px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:17px;overflow-wrap:anywhere}',
      '.livis-step-body{grid-column:1/-1;display:flex;flex-direction:column;gap:10px;padding-top:2px}',
      '.livis-step-body:empty{display:none}',
      '.livis-step p{margin:0}',
      '.livis-copy,.livis-muted,.livis-help{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px}',
      '.livis-help{color:var(--dsw-alias-label-tertiary)}',
      '.livis-banner{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);border-radius:10px;padding:10px 12px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px}',
      '.livis-banner[data-kind=success]{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,var(--dsw-alias-border-l2));color:var(--dsw-alias-state-success-primary)}',
      '.livis-banner[data-kind=warning]{border-color:color-mix(in srgb,#d89218 34%,var(--dsw-alias-border-l2));color:#b56e00}',
      '.livis-banner[data-kind=error]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 34%,var(--dsw-alias-border-l2));color:var(--dsw-alias-state-error-primary)}',
      '.livis-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.livis-button{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);min-height:34px;border-radius:8px;padding:6px 12px;font:inherit;font-size:12px;font-weight:600;line-height:18px;text-decoration:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}',
      '.livis-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.livis-button:focus-visible,.livis-link:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}',
      '.livis-button:disabled{opacity:.48;cursor:not-allowed}',
      '.livis-button-primary{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary);color:white}',
      '.livis-button-primary:hover:not(:disabled){filter:brightness(.96);background:var(--dsw-alias-state-business-primary)}',
      '.livis-code{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);border-radius:9px;padding:10px 11px;min-width:0}',
      '.livis-code code{min-width:0;overflow-wrap:anywhere;color:var(--dsw-alias-label-primary);font-family:var(--ds-font-family-code);font-size:12px;line-height:18px}',
      '.livis-copy-button{border:0;background:transparent;color:var(--dsw-alias-state-business-primary);font:inherit;font-size:11px;font-weight:650;cursor:pointer;flex:none;min-width:58px;padding:6px 8px;border-radius:7px;transition:color .16s ease,background-color .16s ease,transform .16s ease}',
      '.livis-copy-button:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.livis-copy-button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}',
      '.livis-copy-button[data-copied=true]{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);animation:livis-copy-confirm .24s ease-out}',
      '.livis-icon-button{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);width:32px;height:32px;padding:7px;border-radius:8px;display:grid;place-items:center;cursor:pointer;flex:none;transition:color .16s ease,background-color .16s ease,transform .16s ease}',
      '.livis-icon-button:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}',
      '.livis-icon-button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}',
      '.livis-icon-button[data-copied=true]{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);animation:livis-copy-confirm .24s ease-out}',
      '.livis-action-icon{display:block;width:18px;height:18px;stroke:currentColor}',
      '@keyframes livis-copy-confirm{0%{transform:scale(.92)}65%{transform:scale(1.06)}100%{transform:scale(1)}}',
      '.livis-instructions{margin:0;padding-left:19px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:20px}',
      '.livis-instructions li+li{margin-top:3px}',
      '.livis-link{color:var(--dsw-alias-state-business-primary);font-size:12px;text-underline-offset:2px}',
      '.livis-visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
      '@media (max-width:560px){[role="dialog"]:has([role="tabpanel"]:not([hidden]) .livis-page)>nav{display:none!important}[role="dialog"]:has([role="tabpanel"]:not([hidden]) .livis-page)>nav+div{width:100%!important;flex:1 1 auto!important;min-width:0!important}.livis-button{min-height:44px}.livis-copy-button{min-height:44px}.livis-icon-button{width:44px;height:44px;padding:12px}}',
      '@media (prefers-reduced-motion:reduce){.livis-copy-button,.livis-icon-button{transition:none}.livis-copy-button[data-copied=true],.livis-icon-button[data-copied=true]{animation:none}}',
      '@media (prefers-color-scheme:dark){.livis-banner[data-kind=warning]{color:#e7a94a}}'
    ].join('')

    const styleId = 'dsh-livis-connector/management'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css="' + styleId + '"]') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-livis-connector'
      tag.dataset.pluginCss = styleId
      tag.textContent = css
      document.head.appendChild(tag)
    }

    const zh = {
      tab: 'Livis',
      title: 'Livis 连接',
      subtitle: '将您的 Livis 接入到 DSH',
      subtitleConnected: '您的 Livis 已接入到 DSH',
      localOnly: '管理操作仅允许从本机 DSH 页面执行。',
      loading: '正在读取 Livis 状态…',
      loadError: '暂时无法读取 Livis 状态，正在自动重试。',
      actionFailed: '操作未完成，请稍后重试。',
      copyFailed: '复制失败，请手动选择并复制。',
      retry: '重试',
      account: '账号授权',
      accountDone: '账号已授权',
      accountPending: '请在新页面确认授权',
      accountTodo: '尚未授权',
      relay: '连接到 DSH',
      relayDone: '已连接到 DSH',
      relayPending: '正在连接',
      relayTodo: '请先完成账号授权',
      app: '完成 App 设置',
      appDone: '连接验证已完成',
      appPending: '请在 App 中填写 Agent ID',
      appTodo: '请先完成前两步',
      authorizeCopy: '点击后将在新页面打开理想账号授权。完成后请返回这里继续。',
      startAuthorize: '开始授权',
      openAuthorize: '打开理想账号授权页',
      cancelAuthorize: '取消授权',
      authorizationCode: '授权码',
      codeIncluded: '授权信息已包含在链接中，直接打开即可。',
      expiresAt: '链接失效时间',
      authorized: '账号授权完成',
      authFailed: '授权未完成，请重新开始。',
      authCancelled: '授权已取消，您可以随时重新开始。',
      restartAuthorize: '重新授权',
      bindStep1: '在 Livis App 中打开「我的 → 连接与服务 → 我的 Agent」。',
      bindStep2: '复制下方 Agent ID 并粘贴到 App，然后发送一条测试消息。',
      agentId: 'Agent ID',
      copy: '复制',
      copied: '已复制',
      showAgentId: '显示完整 Agent ID',
      hideAgentId: '隐藏部分 Agent ID',
      connected: '已连接',
      reconnect: '重新连接',
      noTime: '—',
      phaseStopped: '已停止',
      phaseIdle: '尚未连接',
      phaseSignedOut: '等待账号授权',
      phaseAwaitingAgent: '准备连接',
      phaseConnecting: '正在连接',
      phaseHandshaking: '正在确认连接',
      phaseConnected: '已连接',
      phaseReconnecting: '正在重连',
      phasePaused: '已暂停',
      phaseUnknown: '未知'
    }
    const en = {
      tab: 'Livis',
      title: 'Livis connection',
      subtitle: 'Connect your Livis to DSH',
      subtitleConnected: 'Your Livis is connected to DSH',
      localOnly: 'Management actions are available only from the local DSH page.',
      loading: 'Reading Livis status…',
      loadError: 'Livis status is temporarily unavailable. Retrying automatically.',
      actionFailed: 'The action did not complete. Please try again.',
      copyFailed: 'Copy failed. Select and copy the value manually.',
      retry: 'Retry',
      account: 'Account authorization',
      accountDone: 'Account authorized',
      accountPending: 'Confirm authorization in the new page',
      accountTodo: 'Not authorized',
      relay: 'Connect to DSH',
      relayDone: 'Connected to DSH',
      relayPending: 'Connecting',
      relayTodo: 'Authorize your account first',
      app: 'Finish App setup',
      appDone: 'Connection verified',
      appPending: 'Enter the Agent ID in the App',
      appTodo: 'Complete the first two steps',
      authorizeCopy: 'This opens Li Auto account authorization in a new page. Return here when it is complete.',
      startAuthorize: 'Start authorization',
      openAuthorize: 'Open Li Auto authorization',
      cancelAuthorize: 'Cancel authorization',
      authorizationCode: 'Authorization code',
      codeIncluded: 'Authorization details are included in the link. Open it to continue.',
      expiresAt: 'Link expires',
      authorized: 'Account authorized',
      authFailed: 'Authorization did not complete',
      authCancelled: 'Authorization was cancelled. You can restart at any time.',
      restartAuthorize: 'Restart authorization',
      bindStep1: 'In the Livis App, open Me → Connections & Services → My Agent.',
      bindStep2: 'Paste the Agent ID below, then send a test message from the App.',
      agentId: 'Agent ID',
      copy: 'Copy',
      copied: 'Copied',
      showAgentId: 'Show the full Agent ID',
      hideAgentId: 'Hide part of the Agent ID',
      connected: 'Connected',
      reconnect: 'Reconnect',
      noTime: '—',
      phaseStopped: 'Stopped',
      phaseIdle: 'Not connected',
      phaseSignedOut: 'Waiting for account authorization',
      phaseAwaitingAgent: 'Preparing connection',
      phaseConnecting: 'Connecting',
      phaseHandshaking: 'Confirming connection',
      phaseConnected: 'Connected',
      phaseReconnecting: 'Reconnecting',
      phasePaused: 'Paused',
      phaseUnknown: 'Unknown'
    }

    function formatTime(value, t) {
      if (!Number(value)) return t('noTime')
      try {
        return new Intl.DateTimeFormat(undefined, {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }).format(new Date(Number(value)))
      } catch {
        return t('noTime')
      }
    }

    function relayPhaseLabel(phase, t) {
      const labels = {
        stopped: 'phaseStopped',
        idle: 'phaseIdle',
        'signed-out': 'phaseSignedOut',
        'awaiting-agent': 'phaseAwaitingAgent',
        connecting: 'phaseConnecting',
        handshaking: 'phaseHandshaking',
        connected: 'phaseConnected',
        reconnecting: 'phaseReconnecting',
        paused: 'phasePaused'
      }
      return t(labels[phase] || 'phaseUnknown')
    }

    function extractStatus(value) {
      if (value && value.relay) return value
      if (value && value.status && value.status.relay) return value.status
      return undefined
    }

    function maskAgentId(value) {
      const text = String(value || '')
      if (text.length <= 18) return text
      const firstDash = text.indexOf('-')
      const visibleStart = firstDash >= 0 ? Math.min(firstDash + 5, text.length - 6) : 8
      return text.slice(0, visibleStart) + '••••••••' + text.slice(-6)
    }

    function CopyIcon({ copied = false }) {
      return h('svg', {
        className: 'livis-action-icon',
        viewBox: '0 0 24 24',
        fill: 'none',
        strokeWidth: '1.8',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false'
      }, copied
        ? h('path', { d: 'm5 12 4 4L19 6' })
        : h(Fragment, null,
          h('rect', { x: '9', y: '9', width: '11', height: '11', rx: '2' }),
          h('path', { d: 'M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3' })))
    }

    function EyeIcon({ revealed = false }) {
      return h('svg', {
        className: 'livis-action-icon',
        viewBox: '0 0 24 24',
        fill: 'none',
        strokeWidth: '1.8',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false'
      }, revealed
        ? h(Fragment, null,
          h('path', { d: 'M3 3l18 18' }),
          h('path', { d: 'M10.6 10.6a2 2 0 0 0 2.8 2.8' }),
          h('path', { d: 'M9.9 4.2A10.4 10.4 0 0 1 12 4c5.3 0 9 8 9 8a17.2 17.2 0 0 1-2 3.1' }),
          h('path', { d: 'M6.6 6.6C4.2 8.2 3 12 3 12s3.7 8 9 8c1.4 0 2.7-.4 3.9-1.1' }))
        : h(Fragment, null,
          h('path', { d: 'M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z' }),
          h('circle', { cx: '12', cy: '12', r: '2.5' })))
    }

    async function copyText(value) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value)
        return
      }
      const input = document.createElement('textarea')
      input.value = value
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select()
      let copied = false
      try {
        copied = document.execCommand('copy')
      } finally {
        input.remove()
      }
      if (!copied) throw new Error('copy failed')
    }

    function Step({ number, title, detail, state, children }) {
      return h('section', {
        className: 'livis-step',
        'data-state': state,
        'aria-current': state === 'active' ? 'step' : undefined
      },
        h('span', { className: 'livis-step-index', 'aria-hidden': 'true' }, state === 'done' ? '✓' : String(number)),
        h('div', { className: 'livis-step-copy' },
          h('strong', null, title),
          h('span', { className: 'livis-step-detail' }, detail)),
        children ? h('div', { className: 'livis-step-body' }, children) : null)
    }

    function LivisSettingsTab({ call, isLoopback, t }) {
      const [snapshot, setSnapshot] = useState()
      const [loadError, setLoadError] = useState('')
      const [busy, setBusy] = useState('')
      const [actionError, setActionError] = useState('')
      const [copiedTarget, setCopiedTarget] = useState('')
      const [agentIdRevealed, setAgentIdRevealed] = useState(false)
      const latestRef = useRef()
      const rootRef = useRef()
      const copyTimerRef = useRef()

      useEffect(() => () => clearTimeout(copyTimerRef.current), [])

      useEffect(() => {
        let active = true
        let timer
        let inFlight = false
        let queued = false
        const panel = rootRef.current && rootRef.current.closest('[role="tabpanel"]')
        const visible = () => !document.hidden && !(panel && panel.hidden)
        const schedule = () => {
          if (!active || !visible()) return
          const authPhase = latestRef.current && latestRef.current.auth && latestRef.current.auth.phase
          const interval = authPhase === 'starting' || authPhase === 'pending' ? 1000 : 4000
          timer = setTimeout(() => void refresh(), interval)
        }
        const refresh = async (force = false) => {
          if (!active || (!force && !visible())) return
          if (inFlight) {
            queued = true
            return
          }
          inFlight = true
          try {
            const next = await call('status', {})
            if (!active) return
            latestRef.current = next
            setSnapshot(next)
            setLoadError('')
          } catch (error) {
            if (active) setLoadError(t('loadError'))
          } finally {
            inFlight = false
          }
          if (!active) return
          if (queued) {
            queued = false
            if (visible()) void refresh(true)
            return
          }
          schedule()
        }
        const wake = () => {
          clearTimeout(timer)
          if (visible()) void refresh(true)
        }
        const observer = panel && typeof MutationObserver !== 'undefined'
          ? new MutationObserver(wake)
          : undefined
        observer?.observe(panel, { attributes: true, attributeFilter: ['hidden'] })
        void refresh(true)
        document.addEventListener('visibilitychange', wake)
        return () => {
          active = false
          clearTimeout(timer)
          observer?.disconnect()
          document.removeEventListener('visibilitychange', wake)
        }
      }, [call])

      const invoke = async (endpoint, payload) => {
        if (!isLoopback || busy) return
        setBusy(endpoint)
        setActionError('')
        try {
          const value = await call(endpoint, payload || {})
          const next = extractStatus(value)
          if (next) {
            latestRef.current = next
            setSnapshot(next)
          }
          if (value && value.actionError && !(next && next.auth && next.auth.phase === 'failed')) {
            throw new Error(value.actionError)
          }
          return value
        } catch (error) {
          setActionError(t('actionFailed'))
          return undefined
        } finally {
          setBusy('')
        }
      }

      const copyValue = async (value, target) => {
        if (!value) return
        clearTimeout(copyTimerRef.current)
        try {
          await copyText(value)
          setCopiedTarget(target)
          setActionError('')
          copyTimerRef.current = setTimeout(() => setCopiedTarget(''), 2000)
        } catch {
          setCopiedTarget('')
          setActionError(t('copyFailed'))
        }
      }

      const loggedIn = Boolean(snapshot && snapshot.loggedIn)
      const relay = snapshot && snapshot.relay ? snapshot.relay : {}
      const relayDone = Boolean(relay.relayAcknowledged)
      const relayWorking = ['connecting', 'handshaking', 'reconnecting'].includes(relay.phase)
      const relayCanReconnect = loggedIn && !relayDone && !relayWorking
      const bindingVerifiedAt = snapshot && (snapshot.bindingVerifiedAt || relay.lastInboundAt)
      const auth = snapshot && snapshot.auth
      const authPending = Boolean(auth && (auth.phase === 'starting' || auth.phase === 'pending'))
      const authFailed = Boolean(auth && auth.phase === 'failed')
      const authCancelled = Boolean(auth && auth.phase === 'cancelled')

      useEffect(() => {
        if (bindingVerifiedAt) setAgentIdRevealed(false)
      }, [bindingVerifiedAt])

      let authBody
      if (loggedIn) {
        authBody = null
      } else if (authPending) {
        authBody = h(Fragment, null,
          auth.phase === 'starting' ? h('div', { className: 'livis-banner' }, t('loading')) : null,
          auth.userCode
            ? h('div', { className: 'livis-code' },
              h('code', null, t('authorizationCode') + ': ' + auth.userCode),
              h('button', {
                type: 'button',
                className: 'livis-copy-button',
                'data-copied': copiedTarget === 'authorization' ? 'true' : undefined,
                'aria-label': (copiedTarget === 'authorization' ? t('copied') : t('copy')) + ' ' + t('authorizationCode'),
                onClick: () => void copyValue(auth.userCode, 'authorization')
              }, copiedTarget === 'authorization' ? '✓ ' + t('copied') : t('copy')))
            : h('p', { className: 'livis-help' }, t('codeIncluded')),
          auth.expiresAt ? h('p', { className: 'livis-help' }, t('expiresAt') + ': ' + formatTime(auth.expiresAt, t)) : null,
          h('div', { className: 'livis-actions' },
            auth.verificationUrl ? h('a', {
              className: 'livis-button livis-button-primary',
              href: auth.verificationUrl,
              target: '_blank',
              rel: 'noopener noreferrer'
            }, t('openAuthorize')) : null,
            h('button', {
              type: 'button',
              className: 'livis-button',
              disabled: Boolean(busy),
              onClick: () => void invoke('login.cancel', { flowId: auth.id })
            }, t('cancelAuthorize'))))
      } else {
        authBody = h(Fragment, null,
          (authFailed || authCancelled) ? h('div', {
            className: 'livis-banner',
            'data-kind': authFailed ? 'error' : undefined,
            role: authFailed ? 'alert' : 'status'
          }, authFailed ? t('authFailed') : t('authCancelled')) : null,
          h('p', { className: 'livis-copy' }, t('authorizeCopy')),
          h('div', { className: 'livis-actions' },
            h('button', {
              type: 'button',
              className: 'livis-button livis-button-primary',
              disabled: !isLoopback || Boolean(busy),
              onClick: () => void invoke('login.start', {})
            }, (authFailed || authCancelled) ? t('restartAuthorize') : t('startAuthorize'))))
      }

      const relayBody = relayCanReconnect
        ? h('div', { className: 'livis-actions' },
          h('button', {
            type: 'button',
            className: 'livis-button livis-button-primary',
            disabled: !isLoopback || Boolean(busy),
            onClick: () => void invoke('relay.reconnect', {})
          }, t('reconnect')))
        : null

      const agentIdRow = relayDone && snapshot.agentId
        ? h('div', { className: 'livis-code' },
          h('code', null, bindingVerifiedAt && !agentIdRevealed ? maskAgentId(snapshot.agentId) : snapshot.agentId),
          bindingVerifiedAt
            ? h('button', {
              type: 'button',
              className: 'livis-icon-button',
              'aria-label': t(agentIdRevealed ? 'hideAgentId' : 'showAgentId'),
              'aria-pressed': agentIdRevealed ? 'true' : 'false',
              title: t(agentIdRevealed ? 'hideAgentId' : 'showAgentId'),
              onClick: () => setAgentIdRevealed((value) => !value)
            }, h(EyeIcon, { revealed: agentIdRevealed }))
            : h('button', {
              type: 'button',
              className: 'livis-icon-button',
              'data-copied': copiedTarget === 'agent' ? 'true' : undefined,
              'aria-label': (copiedTarget === 'agent' ? t('copied') : t('copy')) + ' ' + t('agentId'),
              title: (copiedTarget === 'agent' ? t('copied') : t('copy')) + ' ' + t('agentId'),
              onClick: () => void copyValue(snapshot.agentId, 'agent')
            }, h(CopyIcon, { copied: copiedTarget === 'agent' })))
        : null

      const appBody = relayDone && snapshot.agentId
        ? bindingVerifiedAt
          ? agentIdRow
          : h(Fragment, null,
            h('ol', { className: 'livis-instructions' },
              h('li', null, t('bindStep1')),
              h('li', null, t('bindStep2'))),
            agentIdRow)
        : null

      return h('div', { className: 'livis-page', 'aria-busy': Boolean(busy), ref: rootRef },
        h('header', { className: 'livis-hero' },
          h('h2', null, t('title')),
          h('p', null, t(bindingVerifiedAt ? 'subtitleConnected' : 'subtitle'))),
        h('span', {
          className: 'livis-visually-hidden',
          role: 'status',
          'aria-live': 'polite',
          'aria-atomic': 'true'
        }, copiedTarget ? t('copied') : ''),
        !isLoopback ? h('div', { className: 'livis-banner', 'data-kind': 'error', role: 'alert' }, t('localOnly')) : null,
        !snapshot && !loadError ? h('p', { className: 'livis-muted' }, t('loading')) : null,
        loadError ? h('div', { className: 'livis-banner', 'data-kind': 'error', role: 'alert' }, loadError) : null,
        snapshot ? h(Fragment, null,
          h('div', { className: 'livis-visually-hidden', 'aria-live': 'polite' },
            (loggedIn ? t('accountDone') : (authPending ? t('accountPending') : (authFailed ? t('authFailed') : t('accountTodo')))) + '. '
            + (relayDone ? t('relayDone') : (loggedIn ? t('relayPending') : t('relayTodo'))) + '. '
            + (bindingVerifiedAt ? t('appDone') : (relayDone ? t('appPending') : t('appTodo')))),
          h('section', { className: 'livis-steps', 'aria-label': t('title') },
            h(Step, {
              number: 1,
              title: t('account'),
              detail: loggedIn ? t('accountDone') : (authPending ? t('accountPending') : t('accountTodo')),
              state: loggedIn ? 'done' : 'active'
            }, authBody),
            h(Step, {
              number: 2,
              title: t('relay'),
              detail: relayDone ? t('relayDone') : (loggedIn ? relayPhaseLabel(relay.phase, t) : t('relayTodo')),
              state: relayDone ? 'done' : (loggedIn ? 'active' : 'todo')
            }, relayBody),
            h(Step, {
              number: 3,
              title: t('app'),
              detail: bindingVerifiedAt ? t('appDone') : (relayDone ? t('appPending') : t('appTodo')),
              state: bindingVerifiedAt ? 'done' : (relayDone ? 'active' : 'todo')
            }, appBody)),
          actionError ? h('div', {
            className: 'livis-banner',
            'data-kind': 'error',
            role: 'alert'
          }, actionError) : null
        ) : null)
    }

    const NS = 'settings.livis'
    const inject = ['slots', 'locale', 'connection']

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-livis-connector: management dictionaries')
      const t = ctx.locale.bind(NS)
      const call = async (endpoint, payload) => {
        const result = await ctx.connection.rpc.call('/livis', endpoint, payload || {})
        if (!result.ok) {
          throw new Error(result.error && result.error.message ? result.error.message : 'Livis 请求失败')
        }
        return result.value
      }
      const injected = () => ({
        call,
        isLoopback: Boolean(ctx.connection.isLoopback),
        t
      })
      ctx.slots.inject('settings.plugins.tab', () => ctx.slots.register({
        name: 'settings.plugins.tab',
        id: 'livis',
        order: 20,
        label: () => t('tab'),
        locale: NS,
        inject: injected
      }, LivisSettingsTab))
    }

    exports.NS = NS
    exports.apply = apply
    exports.inject = inject
    return module.exports
  }
})
