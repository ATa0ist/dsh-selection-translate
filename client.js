window.__ModuleLoader__.load({
  id: '@local/dsh-selection-translate',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useLayoutEffect, useRef, useState } = React

    const NS = 'selectionTranslate'
    const STORAGE_KEY = 'dsh.selectionTranslate.targetLanguage'
    const ENDPOINT_CONFIG = '/selection-translate/config'
    const ENDPOINT_TRANSLATE = '/selection-translate/translate'
    const MIN_PANEL_WIDTH = 260
    const MIN_PANEL_HEIGHT = 180

    const LANGUAGES = [
      { tag: 'auto', key: 'language.auto' },
      { tag: 'zh-CN', key: 'language.zh-CN' },
      { tag: 'zh-TW', key: 'language.zh-TW' },
      { tag: 'en', key: 'language.en' },
      { tag: 'ja', key: 'language.ja' },
      { tag: 'ko', key: 'language.ko' },
      { tag: 'fr', key: 'language.fr' },
      { tag: 'de', key: 'language.de' },
      { tag: 'es', key: 'language.es' },
      { tag: 'ru', key: 'language.ru' },
    ]

    const zh = {
      'action.translate': '翻译',
      'panel.title': '翻译',
      'panel.target': '译成',
      'panel.source': '原文',
      'panel.result': '译文',
      'panel.loading': '翻译中…',
      'panel.copy': '复制',
      'panel.copied': '已复制',
      'panel.copyFailed': '复制失败',
      'panel.retry': '重试',
      'panel.close': '关闭',
      'panel.drag': '拖动移动',
      'panel.resize': '调整悬浮窗大小',
      'panel.meta': '由 {provider} 翻译',
      'panel.translatingTo': '译为 {language}',
      'panel.detecting': '自动检测语言…',
      'panel.done': '翻译完成',
      'panel.tooLong': '选中文本过长（最多 {max} 个 UTF-16 码元）',
      'panel.tooLongGeneric': '选中文本过长。',
      'panel.error.network': '网络请求失败，请检查连接后重试。',
      'panel.error.unavailable': '翻译服务不可用，请检查翻译服务配置或网络。',
      'panel.error.timeout': '翻译超时，请重试。',
      'panel.error.session': '当前会话未激活，无法完成翻译。',
      'panel.error.sessionRequired': '当前翻译服务需要已保存的会话。',
      'panel.error.storage': '无法保存翻译结果，请重试。',
      'panel.error.provider': '翻译服务返回错误，请稍后重试。',
      'panel.error.unauthorized': '登录已过期或尚未认证，请刷新页面或重新登录后再试。',
      'panel.error.forbidden': '无法访问翻译服务，请确认你拥有此操作的权限。',
      'panel.error.generic': '翻译失败，请重试。',
      'language.auto': '自动',
      'language.zh-CN': '简体中文',
      'language.zh-TW': '繁體中文',
      'language.en': 'English',
      'language.ja': '日本語',
      'language.ko': '한국어',
      'language.fr': 'Français',
      'language.de': 'Deutsch',
      'language.es': 'Español',
      'language.ru': 'Русский',
    }

    const en = {
      'action.translate': 'Translate',
      'panel.title': 'Translate',
      'panel.target': 'Translate to',
      'panel.source': 'Original',
      'panel.result': 'Translation',
      'panel.loading': 'Translating…',
      'panel.copy': 'Copy',
      'panel.copied': 'Copied',
      'panel.copyFailed': 'Copy failed',
      'panel.retry': 'Retry',
      'panel.close': 'Close',
      'panel.drag': 'Drag to move',
      'panel.resize': 'Resize floating window',
      'panel.meta': 'Translated by {provider}',
      'panel.translatingTo': 'Translating to {language}',
      'panel.detecting': 'Detecting language…',
      'panel.done': 'Translation ready',
      'panel.tooLong': 'The selection is too long (maximum {max} UTF-16 code units)',
      'panel.tooLongGeneric': 'The selection is too long.',
      'panel.error.network': 'The network request failed. Check your connection and try again.',
      'panel.error.unavailable': 'The translation service is unavailable. Check its configuration or your network.',
      'panel.error.timeout': 'Translation timed out. Try again.',
      'panel.error.session': 'The current session is not active, so translation could not be completed.',
      'panel.error.sessionRequired': 'The selected translation service requires a saved session.',
      'panel.error.storage': 'The translation result could not be saved. Try again.',
      'panel.error.provider': 'The translation service returned an error. Try again later.',
      'panel.error.unauthorized': 'Your session is not authenticated. Refresh the page or sign in again.',
      'panel.error.forbidden': 'The translation service refused access. Check that you have permission for this action.',
      'panel.error.generic': 'Translation failed. Try again.',
      'language.auto': 'Auto',
      'language.zh-CN': 'Simplified Chinese',
      'language.zh-TW': 'Traditional Chinese',
      'language.en': 'English',
      'language.ja': 'Japanese',
      'language.ko': 'Korean',
      'language.fr': 'French',
      'language.de': 'German',
      'language.es': 'Spanish',
      'language.ru': 'Russian',
    }

    const CSS = `
.dst-action {
  padding: 5px 10px;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13);
  white-space: nowrap;
  cursor: pointer;
}
.dst-action:focus-visible { background: var(--dsw-alias-button-floating-hover); }
@media (hover: hover) { .dst-action:hover { background: var(--dsw-alias-button-floating-hover); } }
.dst-trigger-layer { position: fixed; z-index: 1001; pointer-events: auto; }
.dst-trigger {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border: 0;
  border-radius: 999px;
  background: var(--dsw-alias-button-floating-fill);
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13);
  white-space: nowrap;
  cursor: pointer;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l3);
  box-shadow: var(--dsw-elevation-panel);
}
.dst-trigger:focus-visible { background: var(--dsw-alias-button-floating-hover); }
@media (hover: hover) { .dst-trigger:hover { background: var(--dsw-alias-button-floating-hover); } }
.dst-layer { position: fixed; z-index: 1000; pointer-events: auto; }
.dst-panel {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: min(384px, calc(100vw - 24px));
  min-width: min(260px, calc(100vw - 24px));
  min-height: min(180px, calc(100vh - 24px));
  max-height: min(70vh, 520px);
  overflow: hidden;
  border: 0;
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-panel);
  font-family: inherit;
}
.dst-panel:focus { outline: none; }
.dst-panel:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dst-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px 9px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dst-title {
  flex: 1 1 auto;
  min-width: 0;
  border-radius: var(--dsw-radius-xs);
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
.dst-title:active, .dst-panel[data-dragging="true"] .dst-title { cursor: grabbing; }
.dst-select {
  box-sizing: border-box;
  min-width: 0;
  max-width: 164px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.dst-icon-button {
  box-sizing: border-box;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
.dst-icon-button:hover, .dst-icon-button:focus-visible { background: var(--dsw-alias-interactive-bg-hover); }
.dst-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.dst-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 12px;
  overflow-y: auto;
}
.dst-label { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }
.dst-source {
  max-height: 76px;
  overflow-y: auto;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dst-divider { height: 1px; background: var(--dsw-alias-border-l1); }
.dst-result {
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dst-loading { display: flex; align-items: center; gap: 8px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dst-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
  border-radius: 50%;
  animation: dst-spin 0.8s linear infinite;
}
@keyframes dst-spin { to { transform: rotate(360deg); } }
.dst-error { color: var(--dsw-alias-state-error-primary); font-size: 13px; line-height: 1.55; }
.dst-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 8px 30px 8px 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dst-resize {
  position: absolute;
  right: 2px;
  bottom: 2px;
  z-index: 2;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: nwse-resize;
  touch-action: none;
}
.dst-resize:hover, .dst-resize:focus-visible { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dst-resize:focus { outline: none; }
.dst-resize:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.dst-meta { flex: 1 1 auto; min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }
.dst-button {
  box-sizing: border-box;
  flex: 0 0 auto;
  padding: 4px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.dst-button:hover:not(:disabled), .dst-button:focus-visible:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dst-button:disabled { opacity: 0.55; cursor: default; }
@media (prefers-reduced-motion: reduce) { .dst-spinner { animation: none; } }
`

    function isLanguageTag(value) {
      return typeof value === 'string' && LANGUAGES.some(language => language.tag === value)
    }

    function languageLabel(t, tag) {
      const language = LANGUAGES.find(item => item.tag === tag)
      return language === undefined ? tag : t(language.key)
    }

    function providerLabel(provider) {
      if (provider === 'bing') return 'Bing'
      if (provider === 'google') return 'Google'
      if (provider === 'deepseek-account' || provider === 'deepseek-official') return 'DeepSeek'
      return typeof provider === 'string' ? provider : ''
    }

    function readSavedTarget() {
      try {
        const value = window.localStorage.getItem(STORAGE_KEY)
        return isLanguageTag(value) ? value : null
      } catch {
        return null
      }
    }

    function saveTarget(value) {
      try { window.localStorage.setItem(STORAGE_KEY, value) } catch { /* Browser storage can be unavailable. */ }
    }

    function createStore(initial) {
      let state = initial
      const listeners = new Set()
      return {
        get() { return state },
        set(next) {
          const value = typeof next === 'function' ? next(state) : next
          if (Object.is(value, state)) return
          state = value
          for (const listener of [...listeners]) listener()
        },
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    const CLOSED_PANEL = {
      open: false,
      requestId: 0,
      text: '',
      anchor: null,
      sessionId: undefined,
      returnFocus: null,
      status: 'idle',
      translation: '',
      error: null,
      usedTarget: '',
      provider: '',
    }
    const store = createStore(CLOSED_PANEL)

    function resetStore() {
      store.set(CLOSED_PANEL)
    }

    function closePanel(restoreFocus = true) {
      const current = store.get()
      store.set(state => ({ ...state, open: false, returnFocus: null }))
      if (!restoreFocus) return
      const target = current.returnFocus
      if (target !== null && target !== undefined && target.isConnected && typeof target.focus === 'function') {
        target.focus({ preventScroll: true })
      }
    }

    /**
     * Open the result card for a selection.
     * @param text - selected text to translate.
     * @param anchor - viewport rectangle used to place the card.
     * @param sessionId - source session for lifecycle cleanup, when known.
     * @param returnFocus - control to refocus after the card closes.
     */
    function openPanel(text, anchor, sessionId, returnFocus) {
      const previous = store.get()
      store.set({
        open: true,
        requestId: previous.requestId + 1,
        text,
        anchor,
        sessionId: typeof sessionId === 'string' && sessionId !== '' ? sessionId : undefined,
        returnFocus: returnFocus ?? null,
        status: 'loading',
        translation: '',
        error: null,
        usedTarget: '',
        provider: '',
      })
    }

    function useStoreValue() {
      const [value, setValue] = useState(() => store.get())
      useEffect(() => {
        const update = () => setValue(store.get())
        update()
        return store.subscribe(update)
      }, [])
      return value
    }

    function anchorFromSelection() {
      const selection = window.getSelection()
      if (selection === null || selection.rangeCount === 0) return null
      const range = selection.getRangeAt(0)
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const visible = candidate => candidate.width > 0 && candidate.height > 0
        && candidate.right > 0 && candidate.left < viewportWidth
        && candidate.bottom > 0 && candidate.top < viewportHeight
      const rects = Array.from(range.getClientRects())
      let rect = rects.find(visible) ?? null
      if (rect === null) {
        const bounds = range.getBoundingClientRect()
        if (visible(bounds)) rect = bounds
      }
      if (rect === null) return null
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
    }

    function anchorFromElement(element) {
      if (element !== null && element !== undefined && typeof element.getBoundingClientRect === 'function') {
        const rect = element.getBoundingClientRect()
        if (rect.width > 0 || rect.height > 0) {
          return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
        }
      }
      const x = window.innerWidth / 2
      const y = window.innerHeight / 2
      return { left: x, top: y, right: x, bottom: y }
    }

    function focusableAncestor(element) {
      let node = element
      while (node !== null && node !== undefined && node !== document.body) {
        if (typeof node.hasAttribute === 'function' && node.hasAttribute('tabindex')) return node
        node = node.parentElement
      }
      return null
    }

    /**
     * Keep a floating card inside the viewport.
     * @param left - desired left edge.
     * @param top - desired top edge.
     * @param width - card width.
     * @param height - card height.
     * @param viewportWidth - viewport width.
     * @param viewportHeight - viewport height.
     * @param margin - minimum distance from every viewport edge.
     * @returns clamped viewport coordinates.
     */
    function clampPanelPosition(left, top, width, height, viewportWidth, viewportHeight, margin) {
      const maxLeft = Math.max(margin, viewportWidth - margin - width)
      const maxTop = Math.max(margin, viewportHeight - margin - height)
      return {
        left: Math.max(margin, Math.min(left, maxLeft)),
        top: Math.max(margin, Math.min(top, maxTop)),
      }
    }

    /**
     * Clamp a resized panel to the space available from its current top-left corner.
     * @param width - desired width.
     * @param height - desired height.
     * @param availableWidth - width from the card's left edge to the viewport margin.
     * @param availableHeight - height from the card's top edge to the viewport margin.
     * @returns width and height within the minimum and available bounds.
     */
    function clampPanelSize(width, height, availableWidth, availableHeight) {
      const maxWidth = Math.max(0, availableWidth)
      const maxHeight = Math.max(0, availableHeight)
      return {
        width: Math.max(Math.min(MIN_PANEL_WIDTH, maxWidth), Math.min(width, maxWidth)),
        height: Math.max(Math.min(MIN_PANEL_HEIGHT, maxHeight), Math.min(height, maxHeight)),
      }
    }

    // DSH's own floating selection bar only admits text-interaction sources
    // (assistant prose, expanded thinking, user messages). Every other
    // selectable text in the conversation (tool calls, commands, code blocks,
    // system rows, approval cards, streaming text) gets this plugin's own
    // floating Translate button.
    const SELECTION_BOUNDARY_EXCLUDED = 'input, textarea, select, [contenteditable="true"], '
      + '.katex-mathml, [data-text-interaction-exclude], [hidden], [inert], .sr-only, '
      + '[role="dialog"], [data-menu-popup], [role="menu"]'
    const PROJECTION_EXCLUDED = 'input, textarea, select, [contenteditable="true"], '
      + '[role="dialog"], [data-menu-popup], [role="menu"], [data-selection-action-bar], '
      + '[data-text-interaction-surface], .dst-layer, .dst-trigger'
    const OWN_UI_SELECTOR = '[data-selection-action-bar], [data-text-interaction-surface], .dst-layer, .dst-trigger'
    const PROJECTED_BLOCK_TAGS = new Set([
      'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DIV', 'DL', 'DT', 'FIGCAPTION',
      'FIGURE', 'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'LI', 'MAIN',
      'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'TBODY', 'TFOOT', 'THEAD', 'TR', 'UL',
    ])
    const PROJECTED_CELL_TAGS = new Set(['TD', 'TH'])

    function elementOfNode(node) {
      if (node === null || node === undefined) return null
      if (typeof node.closest === 'function') return node
      const parent = node.parentElement
      return parent !== null && parent !== undefined && typeof parent.closest === 'function' ? parent : null
    }

    /**
     * Mirror the host selection projection: a paragraph/triple-click selection
     * of the source's last block can end just after the source with only
     * whitespace in between. Clamp that end back to the source.
     * @param range - browser selection range.
     * @param source - enabled text-interaction source containing the start.
     * @returns the original or clamped range, or null when the selection leaves the source.
     */
    function clampToSource(range, source) {
      if (source.contains(range.endContainer)) return range
      const tail = range.cloneRange()
      tail.setStart(source, source.childNodes.length)
      if (tail.toString().trim() !== '') return null
      const clamped = range.cloneRange()
      clamped.setEnd(source, source.childNodes.length)
      return clamped.collapsed ? null : clamped
    }

    /**
     * Whether DSH's own floating selection bar handles this selection.
     * @param range - browser selection range.
     * @returns true when the selection starts in a text-interaction source and
     * the host projection would admit it (including a whitespace-only tail).
     */
    function hostHandlesSelection(range) {
      const startElement = elementOfNode(range.startContainer)
      if (startElement === null) return false
      const source = startElement.closest('[data-text-interaction-source]')
      if (source === null) return false
      const clamped = clampToSource(range, source)
      if (clamped === null) return false
      return hostProjectedRangeText(clamped, source) !== ''
    }

    function projectedBoundary(node) {
      if (node === null || node === undefined || node.nodeType !== 1) return ''
      if (PROJECTED_CELL_TAGS.has(node.tagName)) return '\t'
      return PROJECTED_BLOCK_TAGS.has(node.tagName) ? '\n' : ''
    }

    function projectedSeparator(previous, current) {
      const left = projectedBoundary(previous)
      const right = projectedBoundary(current)
      if (left === '\n' || right === '\n') return '\n'
      return left === '\t' || right === '\t' ? '\t' : ''
    }

    function preservesBreaks(parent) {
      if (parent === null || parent === undefined) return false
      if (typeof parent.closest === 'function' && parent.closest('pre, code') !== null) return true
      const view = parent.ownerDocument?.defaultView
      if (view !== null && view !== undefined && typeof view.getComputedStyle === 'function') {
        const whiteSpace = view.getComputedStyle(parent).whiteSpace
        return whiteSpace === 'pre' || whiteSpace === 'pre-wrap' || whiteSpace === 'pre-line' || whiteSpace === 'break-spaces'
      }
      return false
    }

    function projectionExcluded(element, excludeButtons) {
      if (typeof element.matches !== 'function') return false
      if (element.matches('.katex-mathml, [data-text-interaction-exclude], [hidden], [inert], .sr-only')) return true
      if (element.matches('[aria-hidden="true"]') && !element.matches('.katex-html')) return true
      if (excludeButtons) {
        return element.tagName === 'BUTTON' && element.parentElement?.tagName !== 'CODE'
      }
      const className = typeof element.className === 'string' ? element.className : ''
      if (className.includes('visuallyHidden') || className.includes('sr-only')) return true
      if (element.tagName === 'BUTTON' && element.closest('[data-code-block-banner]') !== null) return true
      return element.matches(PROJECTION_EXCLUDED)
    }

    /**
     * Project the selected DOM subtree to visible text: skip interaction chrome
     * and hidden/aria-hidden nodes, turn block boundaries into newlines, and
     * collapse soft line breaks in prose while preserving them in code.
     * @param node - node intersecting the range.
     * @param range - browser selection range.
     * @returns projected text for the intersecting part of the node.
     */
    function projectedTextOfNode(node, range, excludeButtons) {
      if (node === null || node === undefined) return ''
      if (node.nodeType === 3) {
        if (typeof range.intersectsNode === 'function' && !range.intersectsNode(node)) return ''
        let start = 0
        let end = node.data.length
        if (range.startContainer === node) start = range.startOffset
        if (range.endContainer === node) end = range.endOffset
        if (start >= end) return ''
        let text = node.data.slice(start, end)
        if (!preservesBreaks(node.parentElement)) {
          const previous = node.previousSibling
          const next = node.nextSibling
          if (/^[\t\n\f\r ]*$/u.test(text)
            && (projectedBoundary(previous) !== '' || projectedBoundary(next) !== '')) return ''
          if (previous !== null && previous !== undefined && previous.tagName === 'BR' && text.startsWith('\n')) {
            text = text.slice(1)
          }
          text = text.replace(/[ \t]*[\r\n]+[ \t]*/gu, ' ')
        }
        return text
      }
      if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) return ''
      if (node.nodeType === 1) {
        if (projectionExcluded(node, excludeButtons)) return ''
        if (node.tagName === 'BR') {
          return typeof range.intersectsNode === 'function' && !range.intersectsNode(node) ? '' : '\n'
        }
      }
      let text = ''
      let previous = null
      let pendingSpace = false
      for (const child of node.childNodes) {
        if (typeof range.intersectsNode === 'function' && !range.intersectsNode(child)) continue
        const piece = projectedTextOfNode(child, range, excludeButtons)
        if (piece === '') {
          if (previous !== null && projectedBoundary(child) === ''
            && typeof child.textContent === 'string' && child.textContent !== '') pendingSpace = true
          continue
        }
        if (piece !== '' && previous !== null) {
          const separator = projectedSeparator(previous, child)
          const needs = separator === '\n'
            ? !text.endsWith('\n') && !piece.startsWith('\n')
            : separator === '\t' && !/[\t\n]$/u.test(text) && !/^[\t\n]/u.test(piece)
          if (needs) text += separator
          else if (separator === '' && pendingSpace && !/\s$/u.test(text) && !/^\s/u.test(piece)) text += ' '
        }
        text += piece
        if (piece !== '') previous = child
        pendingSpace = false
      }
      return text
    }

    function projectedRangeText(range, options = {}) {
      const root = options.root ?? range.commonAncestorContainer
      if (root === null || root === undefined) return range.toString().trim()
      return projectedTextOfNode(root, range, options.excludeButtons === true).trim()
    }

    function hostProjectedRangeText(range, source) {
      return projectedRangeText(range, { excludeButtons: true, root: source })
    }

    function currentSelectionProjectedText() {
      if (typeof window.getSelection !== 'function') return null
      const selection = window.getSelection()
      if (selection === null || selection === undefined || selection.rangeCount === 0 || selection.isCollapsed) return null
      const range = selection.getRangeAt(0)
      const startElement = elementOfNode(range.startContainer)
      const conversation = startElement !== null ? startElement.closest('[data-conversation-content]') : null
      const text = projectedRangeText(range, conversation !== null ? { root: conversation } : {})
      return text === '' ? null : text
    }

    function insideAriaHidden(element) {
      let node = element
      while (node !== null && node !== undefined) {
        if (typeof node.matches === 'function'
          && node.matches('[aria-hidden="true"]') && !node.matches('.katex-html')) return true
        node = node.parentElement
      }
      return false
    }

    /**
     * Text to translate through the plugin's own floating button, or null when
     * the selection is inside UI chrome or already handled by DSH's selection bar.
     * @param range - browser selection range.
     * @returns trimmed selected text, or null.
     */
    function overlaySelectionText(range, includeHostHandled = false) {
      const startElement = elementOfNode(range.startContainer)
      const endElement = elementOfNode(range.endContainer)
      if (startElement === null || endElement === null) return null
      if (startElement.closest(SELECTION_BOUNDARY_EXCLUDED) !== null) return null
      if (endElement.closest(SELECTION_BOUNDARY_EXCLUDED) !== null) return null
      if (insideAriaHidden(startElement) || insideAriaHidden(endElement)) return null
      if (startElement.closest(OWN_UI_SELECTOR) !== null) return null
      if (endElement.closest(OWN_UI_SELECTOR) !== null) return null
      const conversation = startElement.closest('[data-conversation-content]')
      if (conversation === null || !conversation.contains(endElement)) return null
      if (!includeHostHandled && hostHandlesSelection(range)) return null
      const text = projectedRangeText(range, { root: conversation })
      return text === '' ? null : text
    }

    /**
     * Current chat selection candidate for the plugin's own Translate button.
     * @returns selected text and viewport anchor, or null.
     */
    function overlaySelectionCandidate(options = {}) {
      if (typeof window.getSelection !== 'function') return null
      const selection = window.getSelection()
      if (selection === null || selection === undefined || selection.rangeCount === 0 || selection.isCollapsed) return null
      const range = selection.getRangeAt(0)
      const text = overlaySelectionText(range, options.includeHostHandled === true)
      if (text === null) return null
      const anchor = anchorFromSelection()
      if (anchor === null) return null
      const startElement = elementOfNode(range.startContainer)
      const conversation = startElement !== null ? startElement.closest('[data-conversation-content]') : null
      const sessionValue = conversation !== null ? conversation.getAttribute('data-conversation-session') : null
      const sessionId = typeof sessionValue === 'string' && sessionValue !== '' && sessionValue !== 'undefined'
        ? sessionValue
        : undefined
      const active = document.activeElement
      const returnFocus = active !== null && active !== undefined && active !== document.body ? active : null
      return { text, anchor, sessionId, returnFocus, conversation }
    }

    function errorMessage(t, error, fallbackMax) {
      if (error === null || error === undefined) return ''
      switch (error.code) {
        case 'TEXT_TOO_LONG':
        case 'TRANSLATION_TEXT_LIMIT':
          return t('panel.tooLong', { max: error.maxTextChars ?? fallbackMax })
        case 'PAYLOAD_TOO_LARGE':
          return t('panel.tooLongGeneric')
        case 'TRANSLATION_UNAVAILABLE':
          return t('panel.error.unavailable')
        case 'TRANSLATION_TIMEOUT':
          return t('panel.error.timeout')
        case 'TRANSLATION_SESSION_REQUIRED':
          return t('panel.error.sessionRequired')
        case 'TRANSLATION_SESSION_INACTIVE':
          return t('panel.error.session')
        case 'TRANSLATION_STORAGE_ERROR':
          return t('panel.error.storage')
        case 'TRANSLATION_HTTP_ERROR':
        case 'TRANSLATION_INVALID_RESPONSE':
        case 'TRANSLATION_RESPONSE_LIMIT':
        case 'TRANSLATION_REQUEST_FAILED':
        case 'TRANSLATION_FAILED':
        case 'INVALID_RESPONSE':
          return t('panel.error.provider')
        case 'FORBIDDEN':
        case 'HTTP_403':
          return t('panel.error.forbidden')
        case 'HTTP_401':
          return t('panel.error.unauthorized')
        case 'NETWORK':
          return t('panel.error.network')
        default: {
          if (typeof error.code === 'string' && error.code.indexOf('HTTP_') === 0) {
            const status = Number(error.code.slice(5))
            if (status >= 500) return t('panel.error.provider')
            if (status === 413) return t('panel.tooLongGeneric')
          }
          return t('panel.error.generic')
        }
      }
    }


    function TranslateAction(props) {
      const { readText, clearSelection, dismiss, sessionId, t } = props
      const handleClick = (event) => {
        const raw = readText()
        if (raw === null) { dismiss(); return }
        const projected = currentSelectionProjectedText()
        const text = (projected ?? raw).trim()
        if (text === '') { dismiss(); return }
        const bar = event.currentTarget.closest('[data-selection-action-bar]')
        const anchor = anchorFromSelection() ?? anchorFromElement(bar ?? event.currentTarget)
        const active = document.activeElement
        const returnFocus = active !== null && active !== event.currentTarget && active !== document.body
          ? active
          : focusableAncestor(event.currentTarget)
        openPanel(text, anchor, sessionId, returnFocus)
        clearSelection()
        dismiss()
      }
      return h('button', {
        type: 'button',
        className: 'dst-action',
        'aria-label': t('action.translate'),
        onPointerDown: (event) => { event.preventDefault() },
        onClick: handleClick,
      }, t('action.translate'))
    }

    function TranslateTrigger(props) {
      const { t } = props
      const [trigger, setTrigger] = useState(null)
      const [position, setPosition] = useState(null)
      const triggerRef = useRef(null)
      const triggerState = useRef(null)
      const pointerDownRef = useRef(false)
      const keyboardSelectingRef = useRef(false)
      const dismissedSelection = useRef(null)
      triggerState.current = trigger

      useEffect(() => {
        const raf = typeof window.requestAnimationFrame === 'function'
          ? callback => window.requestAnimationFrame(callback)
          : callback => window.setTimeout(callback, 0)
        const cancelRaf = typeof window.cancelAnimationFrame === 'function'
          ? id => window.cancelAnimationFrame(id)
          : id => window.clearTimeout(id)
        let hostCheckFrame = 0
        let scrollFrame = 0
        const signatureOf = (range) => ({
          startContainer: range.startContainer,
          startOffset: range.startOffset,
          endContainer: range.endContainer,
          endOffset: range.endOffset,
        })
        const sameSelection = (range, signature) => signature !== null
          && signature.startContainer === range.startContainer
          && signature.startOffset === range.startOffset
          && signature.endContainer === range.endContainer
          && signature.endOffset === range.endOffset
        const currentRange = () => {
          const selection = window.getSelection()
          if (selection === null || selection === undefined || selection.rangeCount === 0 || selection.isCollapsed) return null
          return selection.getRangeAt(0)
        }
        const keepExisting = () => {
          const current = triggerState.current
          if (current === null) return false
          if (current.conversation !== undefined && current.conversation !== null
            && current.conversation.isConnected === true) return true
          if (typeof current.sessionId === 'string' && current.sessionId !== '') {
            for (const node of document.querySelectorAll('[data-conversation-content]')) {
              if (node.getAttribute('data-conversation-session') === current.sessionId && node.isConnected) return true
            }
          }
          return false
        }
        const targetIn = (target, selector) => target !== null && target !== undefined
          && typeof target.closest === 'function' && target.closest(selector) !== null
        const cancelHostCheck = () => {
          if (hostCheckFrame !== 0) {
            cancelRaf(hostCheckFrame)
            hostCheckFrame = 0
          }
        }
        const hide = () => {
          cancelHostCheck()
          setTrigger(null)
          setPosition(null)
        }
        const hostBarVisible = (range) => {
          const startElement = elementOfNode(range.startContainer)
          const scope = startElement !== null ? startElement.closest('[data-conversation-content]') : null
          if (scope === null) return false
          for (const bar of scope.querySelectorAll('[data-selection-action-bar]')) {
            const surface = bar.closest('[data-text-interaction-surface]')
            if (surface !== null && surface.getAttribute('aria-hidden') !== 'true') return true
          }
          return false
        }
        const update = () => {
          const range = currentRange()
          if (range === null) {
            dismissedSelection.current = null
            if (!keepExisting()) hide()
            return
          }
          if (sameSelection(range, dismissedSelection.current)) {
            if (triggerState.current !== null) hide()
            return
          }
          dismissedSelection.current = null
          if (hostHandlesSelection(range)) {
            cancelHostCheck()
            hostCheckFrame = raf(() => {
              hostCheckFrame = 0
              const currentSelection = window.getSelection()
              if (currentSelection === null || currentSelection.rangeCount === 0 || currentSelection.isCollapsed) {
                hide()
                return
              }
              const latestRange = currentSelection.getRangeAt(0)
              if (hostHandlesSelection(latestRange) && hostBarVisible(latestRange)) { hide(); return }
              const next = overlaySelectionCandidate({ includeHostHandled: true })
              if (next === null) { hide(); return }
              setTrigger(next)
            })
            return
          }
          cancelHostCheck()
          const next = overlaySelectionCandidate()
          if (next === null) {
            if (!keepExisting()) hide()
            return
          }
          setTrigger(next)
        }
        const onPointerDown = (event) => {
          if (targetIn(event.target, '.dst-trigger')) return
          pointerDownRef.current = true
          const range = currentRange()
          dismissedSelection.current = range !== null ? signatureOf(range) : null
          hide()
        }
        const onPointerUp = (event) => {
          pointerDownRef.current = false
          if (event.button !== undefined && event.button !== 0) return
          if (targetIn(event.target, '.dst-trigger')) return
          update()
        }
        const onPointerCancel = () => { pointerDownRef.current = false }
        const onKeyUp = (event) => {
          if (event.key === 'Shift' || event.shiftKey) {
            keyboardSelectingRef.current = false
            update()
            return
          }
          if ((event.ctrlKey || event.metaKey) && (event.key === 'a' || event.key === 'A')) update()
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            const range = currentRange()
            dismissedSelection.current = range !== null ? signatureOf(range) : null
            hide()
          }
          if (event.key === 'Shift' || event.shiftKey) {
            keyboardSelectingRef.current = true
            hide()
          }
        }
        const onSelectionChange = () => {
          if (pointerDownRef.current || keyboardSelectingRef.current) return
          update()
        }
        const onScroll = () => {
          if (scrollFrame !== 0) return
          scrollFrame = raf(() => {
            scrollFrame = 0
            update()
          })
        }
        const onResize = onScroll
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('pointerup', onPointerUp)
        document.addEventListener('pointercancel', onPointerCancel)
        document.addEventListener('keydown', onKeyDown)
        document.addEventListener('keyup', onKeyUp)
        document.addEventListener('selectionchange', onSelectionChange)
        window.addEventListener('scroll', onScroll, true)
        window.addEventListener('resize', onResize)
        return () => {
          cancelHostCheck()
          if (scrollFrame !== 0) cancelRaf(scrollFrame)
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('pointerup', onPointerUp)
          document.removeEventListener('pointercancel', onPointerCancel)
          document.removeEventListener('keydown', onKeyDown)
          document.removeEventListener('keyup', onKeyUp)
          document.removeEventListener('selectionchange', onSelectionChange)
          window.removeEventListener('scroll', onScroll, true)
          window.removeEventListener('resize', onResize)
        }
      }, [])

      useLayoutEffect(() => {
        if (trigger === null) {
          setPosition(null)
          return
        }
        const element = triggerRef.current
        if (element === null) return
        const rect = element.getBoundingClientRect()
        const anchor = trigger.anchor
        const margin = 8
        const gap = 8
        const viewportWidth = window.innerWidth
        const viewportHeight = window.innerHeight
        const centered = anchor.left + (anchor.right - anchor.left) / 2 - rect.width / 2
        const left = Math.max(margin, Math.min(centered, viewportWidth - margin - rect.width))
        let top
        if (anchor.top - gap - rect.height >= margin) top = anchor.top - gap - rect.height
        else if (anchor.bottom + gap + rect.height <= viewportHeight - margin) top = anchor.bottom + gap
        else top = Math.max(margin, viewportHeight - margin - rect.height)
        top = Math.max(margin, Math.min(top, viewportHeight - margin - rect.height))
        setPosition({ left, top })
      }, [trigger])

      const handleClick = () => {
        const current = triggerState.current
        if (current === null) return
        const element = triggerRef.current
        const anchor = element !== null ? anchorFromElement(element) : current.anchor
        openPanel(current.text, anchor, current.sessionId, current.returnFocus)
        setTrigger(null)
        setPosition(null)
        const selection = window.getSelection()
        if (selection !== null && typeof selection.removeAllRanges === 'function') selection.removeAllRanges()
      }

      if (trigger === null) return null
      const style = position === null
        ? { left: '-9999px', top: '-9999px', visibility: 'hidden' }
        : { left: `${position.left}px`, top: `${position.top}px`, visibility: 'visible' }
      return h(React.Fragment, null,
        h('style', { key: 'styles' }, CSS),
        h('div', { key: 'trigger', className: 'dst-trigger-layer', style },
          h('button', {
            ref: triggerRef,
            type: 'button',
            className: 'dst-trigger',
            'aria-label': t('action.translate'),
            onPointerDown: (event) => { event.preventDefault() },
            onClick: handleClick,
          }, t('action.translate')),
        ),
      )
    }

    function TranslateOverlay(props) {
      const { t, useSessions } = props
      const panel = useStoreValue()
      const sourceSessionRetained = useSessions(state => {
        if (panel.sessionId === undefined) return true
        const session = state !== null && state !== undefined && state.byId !== undefined
          ? state.byId[panel.sessionId]
          : undefined
        if (session === undefined) return false
        const retainedBy = session.retainedBy
        return retainedBy !== undefined && retainedBy !== null
          && Object.values(retainedBy).some(count => count > 0)
      })
      const [config, setConfig] = useState(null)
      const [target, setTarget] = useState(() => readSavedTarget())
      const [attempt, setAttempt] = useState(0)
      const [position, setPosition] = useState(null)
      const [copied, setCopied] = useState('')
      const [dragging, setDragging] = useState(false)
      const [size, setSize] = useState(null)
      const [resizing, setResizing] = useState(false)
      const panelRef = useRef(null)
      const copyTimer = useRef(undefined)
      const copyForRequest = useRef(null)
      const dragRef = useRef(null)
      const resizeRef = useRef(null)
      const movedRequestRef = useRef(-1)
      const sizeRef = useRef(null)
      sizeRef.current = size

      function resetCopied() {
        if (copyTimer.current !== undefined) window.clearTimeout(copyTimer.current)
        copyTimer.current = undefined
        copyForRequest.current = null
        setCopied('')
      }

      useEffect(() => {
        let active = true
        const controller = new AbortController()
        const timer = window.setTimeout(() => {
          if (!active) return
          controller.abort()
          setConfig({ targetLanguage: 'auto', maxTextChars: 4000 })
        }, 2500)
        fetch(ENDPOINT_CONFIG, {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
          signal: controller.signal,
        })
          .then(async (response) => {
            const data = await response.json().catch(() => null)
            if (!response.ok || data === null || typeof data !== 'object') throw new Error('config')
            return data
          })
          .then((data) => {
            if (!active) return
            setConfig({
              targetLanguage: isLanguageTag(data.targetLanguage) ? data.targetLanguage : 'auto',
              maxTextChars: typeof data.maxTextChars === 'number' ? data.maxTextChars : 4000,
            })
          })
          .catch(() => {
            if (active) setConfig({ targetLanguage: 'auto', maxTextChars: 4000 })
          })
          .finally(() => { window.clearTimeout(timer) })
        return () => {
          active = false
          window.clearTimeout(timer)
          controller.abort()
        }
      }, [])

      useEffect(() => {
        resetCopied()
      }, [panel.open, panel.requestId])

      useEffect(() => () => {
        if (copyTimer.current !== undefined) window.clearTimeout(copyTimer.current)
      }, [])

      useEffect(() => {
        if (!panel.open) return
        if (panel.sessionId !== undefined && !sourceSessionRetained) closePanel(false)
      }, [panel.open, panel.sessionId, sourceSessionRetained])

      const configuredTarget = config !== null && isLanguageTag(config.targetLanguage) ? config.targetLanguage : 'auto'
      const effectiveTarget = target !== null ? target : (config !== null ? configuredTarget : null)
      const fallbackMax = config !== null && typeof config.maxTextChars === 'number' ? config.maxTextChars : 4000

      useEffect(() => {
        if (!panel.open || effectiveTarget === null) return
        const controller = new AbortController()
        store.set(state => ({
          ...state,
          status: 'loading',
          translation: '',
          error: null,
          usedTarget: '',
          provider: '',
        }))
        const payload = { text: panel.text, targetLanguage: effectiveTarget }
        fetch(ENDPOINT_TRANSLATE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        })
          .then(async (response) => {
            const data = await response.json().catch(() => null)
            if (!response.ok) {
              const failure = new Error('translation failed')
              failure.code = data !== null && typeof data === 'object' && data.error !== null
                && typeof data.error === 'object' && typeof data.error.code === 'string'
                ? data.error.code
                : `HTTP_${response.status}`
              failure.maxTextChars = data !== null && typeof data === 'object' && data.error !== null
                && typeof data.error === 'object' && typeof data.error.maxTextChars === 'number'
                ? data.error.maxTextChars
                : undefined
              throw failure
            }
            return data
          })
          .then((data) => {
            if (controller.signal.aborted) return
            if (data === null || typeof data !== 'object' || typeof data.translation !== 'string'
              || data.translation.trim() === '') {
              const failure = new Error('invalid translation response')
              failure.code = 'INVALID_RESPONSE'
              throw failure
            }
            store.set(state => ({
              ...state,
              status: 'done',
              translation: data.translation,
              usedTarget: isLanguageTag(data.targetLanguage) ? data.targetLanguage : effectiveTarget,
              provider: typeof data.provider === 'string' ? data.provider : '',
              error: null,
            }))
          })
          .catch((error) => {
            if (controller.signal.aborted) return
            store.set(state => ({
              ...state,
              status: 'error',
              translation: '',
              error: {
                code: error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'NETWORK',
                maxTextChars: error !== null && typeof error === 'object' && typeof error.maxTextChars === 'number'
                  ? error.maxTextChars
                  : undefined,
              },
            }))
          })
        return () => { controller.abort() }
      }, [panel.open, panel.requestId, effectiveTarget, attempt])

      useEffect(() => {
        if (!panel.open) return
        const onKeyDown = (event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return
          const element = panelRef.current
          if (element === null) return
          const insideTarget = event.target instanceof Node && element.contains(event.target)
          const active = document.activeElement
          const insideFocus = active !== null && element.contains(active)
          const focusOnBody = active === null || active === document.body
          const foreground = focusOnBody
            ? document.querySelector('[role="dialog"][aria-modal="true"], [data-menu-popup], [role="menu"]')
            : null
          if (!insideTarget && !insideFocus && !(focusOnBody && foreground === null)) return
          event.preventDefault()
          closePanel()
        }
        const onPointerDown = (event) => {
          const element = panelRef.current
          if (element === null || !(event.target instanceof Node) || element.contains(event.target)) return
          const targetElement = event.target instanceof Element ? event.target : event.target.parentElement
          // Keep the floating card open while the user scrolls or clicks inside the
          // conversation (including its scrollbar); only outside clicks dismiss it.
          if (targetElement !== null && targetElement !== undefined
            && typeof targetElement.closest === 'function'
            && targetElement.closest('[data-conversation-content]') !== null) return
          closePanel(false)
        }
        document.addEventListener('keydown', onKeyDown)
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => {
          document.removeEventListener('keydown', onKeyDown)
          document.removeEventListener('pointerdown', onPointerDown, true)
        }
      }, [panel.open])

      useEffect(() => {
        if (!panel.open) return
        const onResize = () => {
          const viewportWidth = window.innerWidth
          const viewportHeight = window.innerHeight
          const maxWidth = Math.max(0, viewportWidth - 16)
          const maxHeight = Math.max(0, viewportHeight - 16)
          const currentSize = sizeRef.current
          let width
          let height
          if (currentSize === null) {
            const measured = panelRef.current !== null ? panelRef.current.getBoundingClientRect() : null
            width = measured !== null ? measured.width : Math.min(MIN_PANEL_WIDTH, maxWidth)
            height = measured !== null ? measured.height : Math.min(MIN_PANEL_HEIGHT, maxHeight)
          } else {
            width = Math.max(Math.min(MIN_PANEL_WIDTH, maxWidth), Math.min(currentSize.width, maxWidth))
            height = Math.max(Math.min(MIN_PANEL_HEIGHT, maxHeight), Math.min(currentSize.height, maxHeight))
            if (width !== currentSize.width || height !== currentSize.height) {
              sizeRef.current = { width, height }
              setSize({ width, height })
            }
          }
          const element = panelRef.current
          if (element === null && currentSize === null) return
          setPosition(current => {
            if (current === null) return current
            const next = clampPanelPosition(current.left, current.top, width, height, viewportWidth, viewportHeight, 8)
            return next.left === current.left && next.top === current.top ? current : next
          })
        }
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [panel.open])

      useLayoutEffect(() => {
        if (!panel.open) {
          setPosition(null)
          setDragging(false)
          dragRef.current = null
          setResizing(false)
          resizeRef.current = null
          return
        }
        const element = panelRef.current
        if (element === null || panel.anchor === null) return
        const rect = element.getBoundingClientRect()
        const margin = 12
        const viewportWidth = window.innerWidth
        const viewportHeight = window.innerHeight
        if (movedRequestRef.current === panel.requestId) {
          setPosition(current => {
            if (current === null) return current
            const next = clampPanelPosition(current.left, current.top, rect.width, rect.height,
              viewportWidth, viewportHeight, 8)
            return next.left === current.left && next.top === current.top ? current : next
          })
          return
        }
        const anchor = panel.anchor
        const gap = 10
        const centered = anchor.left + (anchor.right - anchor.left) / 2 - rect.width / 2
        let top
        if (anchor.bottom + gap + rect.height <= viewportHeight - margin) top = anchor.bottom + gap
        else if (anchor.top - gap - rect.height >= margin) top = anchor.top - gap - rect.height
        else top = viewportHeight - margin - rect.height
        setPosition(clampPanelPosition(centered, top, rect.width, rect.height, viewportWidth, viewportHeight, margin))
      }, [
        panel.open,
        panel.requestId,
        panel.anchor,
        panel.status,
        panel.translation,
        panel.error,
        panel.usedTarget,
        panel.provider,
        effectiveTarget,
      ])

      useEffect(() => {
        if (panel.open && panelRef.current !== null) panelRef.current.focus({ preventScroll: true })
      }, [panel.open, panel.requestId])

      useEffect(() => {
        if (!panel.open || panel.status !== 'loading') return
        const element = panelRef.current
        if (element === null) return
        const active = document.activeElement
        if (active === null || active === document.body) element.focus({ preventScroll: true })
      }, [panel.open, panel.requestId, panel.status])

      const handleTargetChange = (event) => {
        const value = event.target.value
        if (!isLanguageTag(value)) return
        setTarget(value)
        saveTarget(value)
        resetCopied()
      }

      const handleRetry = () => {
        resetCopied()
        setAttempt(value => value + 1)
      }

      const handleCopy = async () => {
        if (panel.status !== 'done' || panel.translation === '') return
        try {
          if (navigator.clipboard === undefined || typeof navigator.clipboard.writeText !== 'function') {
            throw new Error('clipboard unavailable')
          }
          await navigator.clipboard.writeText(panel.translation)
          setCopied('done')
        } catch {
          setCopied('failed')
        }
        const requestId = panel.requestId
        copyForRequest.current = requestId
        if (copyTimer.current !== undefined) window.clearTimeout(copyTimer.current)
        copyTimer.current = window.setTimeout(() => {
          if (copyForRequest.current === requestId) {
            copyForRequest.current = null
            setCopied('')
          }
        }, 1600)
      }

      const handleDragStart = (event) => {
        if (dragRef.current !== null) return
        if (event.button !== undefined && event.button !== 0) return
        if (event.isPrimary === false) return
        const element = panelRef.current
        if (element === null) return
        const rect = element.getBoundingClientRect()
        dragRef.current = {
          pointerId: event.pointerId,
          offsetX: event.clientX - rect.left,
          offsetY: event.clientY - rect.top,
          width: rect.width,
          height: rect.height,
        }
        movedRequestRef.current = panel.requestId
        setDragging(true)
        if (typeof event.currentTarget.setPointerCapture === 'function' && event.pointerId !== undefined) {
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Pointer capture can be unavailable. */ }
        }
        event.preventDefault()
      }

      const handleDragMove = (event) => {
        const drag = dragRef.current
        if (drag === null) return
        if (drag.pointerId !== undefined && event.pointerId !== undefined && event.pointerId !== drag.pointerId) return
        const element = panelRef.current
        const rect = element !== null ? element.getBoundingClientRect() : drag
        const width = rect.width || drag.width
        const height = rect.height || drag.height
        setPosition(clampPanelPosition(
          event.clientX - drag.offsetX,
          event.clientY - drag.offsetY,
          width,
          height,
          window.innerWidth,
          window.innerHeight,
          8,
        ))
      }

      const finishDrag = (event) => {
        const drag = dragRef.current
        if (drag === null) return
        if (event !== undefined && drag.pointerId !== undefined && event.pointerId !== undefined
          && event.pointerId !== drag.pointerId) return
        dragRef.current = null
        setDragging(false)
      }

      const handleResizeStart = (event) => {
        if (resizeRef.current !== null) return
        if (event.button !== undefined && event.button !== 0) return
        if (event.isPrimary === false) return
        const element = panelRef.current
        if (element === null) return
        const rect = element.getBoundingClientRect()
        resizeRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          startWidth: rect.width,
          startHeight: rect.height,
          left: rect.left,
          top: rect.top,
        }
        movedRequestRef.current = panel.requestId
        setResizing(true)
        if (typeof event.currentTarget.setPointerCapture === 'function' && event.pointerId !== undefined) {
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Pointer capture can be unavailable. */ }
        }
        event.preventDefault()
      }

      const handleResizeMove = (event) => {
        const resize = resizeRef.current
        if (resize === null) return
        if (resize.pointerId !== undefined && event.pointerId !== undefined && event.pointerId !== resize.pointerId) return
        const next = clampPanelSize(
          resize.startWidth + (event.clientX - resize.startX),
          resize.startHeight + (event.clientY - resize.startY),
          window.innerWidth - 8 - resize.left,
          window.innerHeight - 8 - resize.top,
        )
        sizeRef.current = next
        setSize(next)
      }

      const finishResize = (event) => {
        const resize = resizeRef.current
        if (resize === null) return
        if (event !== undefined && resize.pointerId !== undefined && event.pointerId !== undefined
          && event.pointerId !== resize.pointerId) return
        resizeRef.current = null
        setResizing(false)
      }

      const handleResizeKeyDown = (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight'
          && event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        const element = panelRef.current
        if (element === null) return
        const rect = element.getBoundingClientRect()
        const step = event.shiftKey ? 48 : 16
        let width = rect.width
        let height = rect.height
        if (event.key === 'ArrowRight') width += step
        if (event.key === 'ArrowLeft') width -= step
        if (event.key === 'ArrowDown') height += step
        if (event.key === 'ArrowUp') height -= step
        const next = clampPanelSize(width, height,
          window.innerWidth - 8 - rect.left, window.innerHeight - 8 - rect.top)
        movedRequestRef.current = panel.requestId
        sizeRef.current = next
        setSize(next)
      }

      if (!panel.open) return h('style', null, CSS)

      const targetValue = target !== null ? target : configuredTarget
      const status = panel.status
      const language = languageLabel(
        t,
        status === 'done' && panel.usedTarget !== '' ? panel.usedTarget : (effectiveTarget ?? 'auto'),
      )
      let meta = ''
      if (status === 'done') {
        const provider = providerLabel(panel.provider)
        meta = provider === '' ? '' : t('panel.meta', { provider })
      } else if (status === 'loading') {
        meta = (effectiveTarget ?? 'auto') === 'auto' ? t('panel.detecting') : t('panel.translatingTo', { language })
      }
      const errorText = status === 'error' ? errorMessage(t, panel.error, fallbackMax) : ''
      const canCopy = status === 'done' && panel.translation !== ''
      const copyLabel = copied === 'done' ? t('panel.copied')
        : copied === 'failed' ? t('panel.copyFailed') : t('panel.copy')
      let liveText = ''
      if (status === 'loading') liveText = t('panel.loading')
      else if (status === 'error') liveText = errorText
      else if (status === 'done') {
        liveText = copied === 'done' ? t('panel.copied')
          : copied === 'failed' ? t('panel.copyFailed') : t('panel.done')
      }
      const panelStyle = position === null
        ? { left: '-9999px', top: '-9999px', visibility: 'hidden' }
        : { left: `${position.left}px`, top: `${position.top}px`, visibility: 'visible' }
      const renderedSize = size === null
        ? null
        : clampPanelSize(size.width, size.height,
          Math.max(0, window.innerWidth - 16), Math.max(0, window.innerHeight - 16))
      const panelSizeStyle = renderedSize === null
        ? undefined
        : {
          width: `${renderedSize.width}px`,
          height: `${renderedSize.height}px`,
          maxWidth: 'none',
          maxHeight: 'none',
        }

      const header = h('div', { className: 'dst-header' },
        h('span', {
          className: 'dst-title',
          title: t('panel.drag'),
          onPointerDown: handleDragStart,
          onPointerMove: handleDragMove,
          onPointerUp: finishDrag,
          onPointerCancel: finishDrag,
          onLostPointerCapture: finishDrag,
        }, t('panel.title')),
        h('select', {
          className: 'dst-select',
          'aria-label': t('panel.target'),
          title: t('panel.target'),
          value: targetValue,
          onChange: handleTargetChange,
        }, LANGUAGES.map(languageItem => h('option', { key: languageItem.tag, value: languageItem.tag }, t(languageItem.key)))),
        h('button', {
          type: 'button',
          className: 'dst-icon-button',
          'aria-label': t('panel.close'),
          title: t('panel.close'),
          onClick: () => closePanel(),
        }, '×'),
      )

      let result
      if (status === 'loading') {
        result = h('div', { className: 'dst-loading' },
          h('span', { className: 'dst-spinner', 'aria-hidden': 'true' }),
          t('panel.loading'),
        )
      } else if (status === 'error') {
        result = h('div', { className: 'dst-error' }, errorText)
      } else {
        result = h('div', { className: 'dst-result', lang: panel.usedTarget || undefined }, panel.translation)
      }

      const footer = (meta !== '' || canCopy || status === 'error')
        ? h('div', { className: 'dst-footer' },
          h('span', { className: 'dst-meta' }, meta),
          status === 'error'
            ? h('button', { type: 'button', className: 'dst-button', onClick: handleRetry }, t('panel.retry'))
            : null,
          canCopy
            ? h('button', {
              type: 'button',
              className: 'dst-button',
              onClick: handleCopy,
            }, copyLabel)
            : null,
        )
        : null

      const resizeHandle = h('button', {
        type: 'button',
        className: 'dst-resize',
        'aria-label': t('panel.resize'),
        title: t('panel.resize'),
        onPointerDown: handleResizeStart,
        onPointerMove: handleResizeMove,
        onPointerUp: finishResize,
        onPointerCancel: finishResize,
        onLostPointerCapture: finishResize,
        onKeyDown: handleResizeKeyDown,
      },
      h('svg', { width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M11 4L4 11M11 7.5L7.5 11', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      ))

      return h(React.Fragment, null,
        h('style', { key: 'styles' }, CSS),
        h('div', { key: 'layer', className: 'dst-layer', style: panelStyle },
          h('section', {
            ref: panelRef,
            className: 'dst-panel',
            role: 'dialog',
            'aria-label': t('panel.title'),
            'data-dragging': dragging || undefined,
            'data-resizing': resizing || undefined,
            style: panelSizeStyle,
            tabIndex: -1,
          },
          header,
          h('span', { className: 'dst-sr', role: 'status', 'aria-live': 'polite' }, liveText),
          h('div', { className: 'dst-body' },
            h('div', { className: 'dst-label' }, t('panel.source')),
            h('div', { className: 'dst-source' }, panel.text),
            h('div', { className: 'dst-divider' }),
            h('div', { className: 'dst-label' }, t('panel.result')),
            result,
          ),
          footer,
          resizeHandle,
          ),
        ),
      )
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'selection-translate: dictionaries')
      ctx.effect(() => {
        resetStore()
        return resetStore
      }, 'selection-translate: panel state')
      ctx.slots.inject('conversation.chat.selection-actions', () => ctx.slots.register({
        name: 'conversation.chat.selection-actions',
        id: 'selection-translate',
        order: 10,
        locale: NS,
      }, TranslateAction))
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'selection-translate.trigger',
        order: 19,
        locale: NS,
      }, TranslateTrigger))
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'selection-translate.overlay',
        order: 20,
        locale: NS,
      }, TranslateOverlay))
    }
    // Pure selection classifier exposed for unit tests; the plugin loader ignores this property.
    apply.__test = { overlaySelectionText, clampPanelPosition, clampPanelSize }
    return { inject: ['slots', 'locale'], apply }
  },
})
