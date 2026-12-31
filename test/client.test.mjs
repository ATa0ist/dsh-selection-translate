import assert from 'node:assert/strict'
import test from 'node:test'

let captured = null
globalThis.window = {
  __ModuleLoader__: {
    load(spec) { captured = spec },
  },
}

await import('../client.js')

const fakeReact = {
  Fragment: Symbol('Fragment'),
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children }
  },
  useState() { return [undefined, () => {}] },
  useEffect() {},
  useLayoutEffect() {},
  useRef() { return { current: null } },
  useCallback(fn) { return fn },
}

const plugin = captured.factory((name) => {
  if (name === 'react') return fakeReact
  throw new Error(`unexpected require: ${name}`)
})

const registrations = []
plugin.apply({
  effect(callback) { return callback() },
  locale: { register() { return () => {} } },
  slots: {
    inject(_name, callback) { return callback() },
    register(options, component) {
      registrations.push({ options, component })
      return () => {}
    },
  },
})

const action = registrations.find(entry => entry.options.id === 'selection-translate').component
const actionProps = {
  readText: () => 'text',
  clearSelection() {},
  dismiss() {},
  sessionId: 'session-1',
  t: key => key,
}
const overlaySelectionText = plugin.apply.__test.overlaySelectionText
const clampPanelPosition = plugin.apply.__test.clampPanelPosition
const clampPanelSize = plugin.apply.__test.clampPanelSize

function siblings(node) {
  const parent = node.parentElement
  if (parent === null) return { previous: null, next: null }
  const index = parent.childNodes.indexOf(node)
  return {
    previous: index > 0 ? parent.childNodes[index - 1] : null,
    next: index >= 0 && index + 1 < parent.childNodes.length ? parent.childNodes[index + 1] : null,
  }
}

class FakeText {
  constructor(data = '') {
    this.nodeType = 3
    this.data = data
    this.parentElement = null
    this.childNodes = []
  }

  get previousSibling() { return siblings(this).previous }
  get nextSibling() { return siblings(this).next }
  get textContent() { return this.data }
}

class FakeElement {
  constructor(tagName, attributes = {}) {
    this.nodeType = 1
    this.tagName = tagName.toUpperCase()
    this.attributes = attributes
    this.parentElement = null
    this.childNodes = []
  }

  get previousSibling() { return siblings(this).previous }
  get nextSibling() { return siblings(this).next }
  get className() { return this.attributes.class ?? '' }
  get textContent() { return this.childNodes.map(child => child.textContent).join('') }

  append(child) {
    child.parentElement = this
    this.childNodes.push(child)
    return child
  }

  appendText(data = '') {
    return this.append(new FakeText(data))
  }

  hasAttribute(name) {
    return Object.hasOwn(this.attributes, name)
  }

  getAttribute(name) {
    return this.hasAttribute(name) ? this.attributes[name] : null
  }

  matches(selector) {
    return selector.split(',').some((part) => {
      const token = part.trim()
      if (token.startsWith('.')) {
        const classes = String(this.attributes.class ?? '').split(/\s+/u)
        return classes.includes(token.slice(1))
      }
      if (token.startsWith('[')) {
        const match = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(token)
        if (match === null) return false
        return match[2] === undefined
          ? this.hasAttribute(match[1])
          : this.getAttribute(match[1]) === match[2]
      }
      return this.tagName === token.toUpperCase()
    })
  }

  closest(selector) {
    let node = this
    while (node !== null) {
      if (node.matches(selector)) return node
      node = node.parentElement
    }
    return null
  }

  contains(node) {
    let current = node
    while (current !== null) {
      if (current === this) return true
      current = current.parentElement
    }
    return false
  }

  querySelectorAll(selector) {
    const found = []
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child instanceof FakeElement) {
          if (child.matches(selector)) found.push(child)
          walk(child)
        }
      }
    }
    walk(this)
    return found
  }
}

function element(tagName, attributes) {
  return new FakeElement(tagName, attributes)
}

function topmost(node) {
  let current = node
  while (current.parentElement !== null) current = current.parentElement
  return current
}

function ancestors(node) {
  const list = []
  let current = node
  while (current !== null) {
    list.push(current)
    current = current.parentElement
  }
  return list
}

function flatten(root) {
  let text = ''
  const ranges = new Map()
  const visit = (node) => {
    if (node instanceof FakeText) {
      const start = text.length
      text += node.data
      ranges.set(node, { start, end: text.length })
      return
    }
    const start = text.length
    for (const child of node.childNodes) visit(child)
    ranges.set(node, { start, end: text.length })
  }
  visit(root)
  return { text, ranges }
}

class FakeRange {
  constructor(startContainer, startOffset, endContainer, endOffset) {
    this.startContainer = startContainer
    this.startOffset = startOffset
    this.endContainer = endContainer
    this.endOffset = endOffset
  }

  cloneRange() {
    return new FakeRange(this.startContainer, this.startOffset, this.endContainer, this.endOffset)
  }

  setStart(node, offset) {
    this.startContainer = node
    this.startOffset = offset
  }

  setEnd(node, offset) {
    this.endContainer = node
    this.endOffset = offset
  }

  get collapsed() {
    return this.startContainer === this.endContainer && this.startOffset === this.endOffset
  }

  get commonAncestorContainer() {
    const endAncestors = new Set(ancestors(this.endContainer))
    return ancestors(this.startContainer).find(node => endAncestors.has(node)) ?? topmost(this.startContainer)
  }

  pointIndex(node, offset, flat) {
    if (node instanceof FakeText) return flat.ranges.get(node).start + Math.min(offset, node.data.length)
    const child = node.childNodes[offset]
    return child === undefined ? flat.ranges.get(node).end : flat.ranges.get(child).start
  }

  bounds(flat) {
    const start = this.pointIndex(this.startContainer, this.startOffset, flat)
    const end = this.pointIndex(this.endContainer, this.endOffset, flat)
    return { start: Math.min(start, end), end: Math.max(start, end) }
  }

  toString() {
    const flat = flatten(topmost(this.startContainer))
    const { start, end } = this.bounds(flat)
    return flat.text.slice(start, end)
  }

  intersectsNode(node) {
    const flat = flatten(topmost(this.startContainer))
    const nodeRange = flat.ranges.get(node)
    if (nodeRange === undefined) return false
    const { start, end } = this.bounds(flat)
    return nodeRange.start < end && nodeRange.end > start
  }
}

function range(startContainer, endContainer = startContainer, startOffset = 0, endOffset = undefined) {
  const end = endOffset ?? (endContainer instanceof FakeText ? endContainer.data.length : 0)
  return new FakeRange(startContainer, startOffset, endContainer, end)
}

function makeConversation(sessionId = 'session-1') {
  const documentRoot = element('div')
  const conversation = documentRoot.append(element('div', {
    'data-conversation-content': '',
    'data-conversation-session': sessionId,
  }))
  const column = conversation.append(element('div', { 'data-chat-flow': '' }))
  return { documentRoot, conversation, column }
}

function flow(column, kind) {
  return column.append(element('div', { 'data-chat-flow-kind': kind }))
}

function textNode(parent, data) {
  return parent.appendText(data)
}

test('TranslateAction is offered in every host selection bar', () => {
  const node = action(actionProps)
  assert.equal(node?.type, 'button')
  assert.equal(node.props.className, 'dst-action')
  assert.equal(node.children[0], 'action.translate')
})

test('offers the plugin trigger for tool-call and command text', () => {
  const { column } = makeConversation()
  const tool = flow(column, 'tool-call')
  const toolText = textNode(tool.append(element('pre')).append(element('code')), 'npm install')
  assert.equal(overlaySelectionText(range(toolText)), 'npm install')

  const command = flow(column, 'command')
  const commandText = textNode(command.append(element('div')), '/compact')
  assert.equal(overlaySelectionText(range(commandText)), '/compact')
})

test('offers the plugin trigger for text spanning multiple conversation items with block boundaries', () => {
  const { column } = makeConversation()
  const user = flow(column, 'user')
  const bubble = user.append(element('div', { 'data-message-bubble': '', 'data-text-interaction-source': '' }))
  const userText = textNode(bubble, 'User question')
  const tool = flow(column, 'tool-call')
  const toolText = textNode(tool.append(element('pre')), 'ls -la')
  assert.equal(overlaySelectionText(range(userText, toolText)), 'User question\nls -la')
})

test('includes conversation button text while skipping hidden and aria-hidden chrome', () => {
  const { column } = makeConversation()
  const box = flow(column, 'tool-call').append(element('div'))
  const before = textNode(box, 'Before ')
  box.append(element('button')).appendText('Copy')
  box.append(element('span', { 'aria-hidden': 'true' })).appendText('icon')
  box.append(element('span', { hidden: '' })).appendText('hidden')
  const after = textNode(box, 'After')
  assert.equal(overlaySelectionText(range(before, after)), 'Before Copy After')
})

test('leaves host-managed sources to the host selection bar', () => {
  const { column } = makeConversation()
  const assistant = flow(column, 'assistant-step')
  const source = assistant.append(element('div', { 'data-text-interaction-source': '' }))
  const answer = textNode(source.append(element('p')), 'Assistant answer')
  assert.equal(overlaySelectionText(range(answer)), null)

  const thinking = flow(column, 'assistant-step').append(element('div', { 'data-variant': 'think' }))
  const body = thinking.append(element('div', { 'data-text-interaction-source': '' }))
  const thinkText = textNode(body.append(element('p')), 'Thinking')
  assert.equal(overlaySelectionText(range(thinkText)), null)

  const user = flow(column, 'user')
  const bubble = user.append(element('div', { 'data-message-bubble': '', 'data-text-interaction-source': '' }))
  const userText = textNode(bubble, 'User message')
  assert.equal(overlaySelectionText(range(userText)), null)

  assert.equal(overlaySelectionText(range(answer), true), 'Assistant answer')
})

test('host-managed source with a whitespace tail is left to the host bar', () => {
  const { column } = makeConversation()
  const assistant = flow(column, 'assistant-step')
  const source = assistant.append(element('div', { 'data-text-interaction-source': '' }))
  const answer = textNode(source.append(element('p')), 'Assistant')
  const whitespace = textNode(column, '  ')
  assert.equal(overlaySelectionText(range(answer, whitespace)), null)
})

test('offers the plugin trigger when a selection starts in a host source and leaves it', () => {
  const { column } = makeConversation()
  const assistant = flow(column, 'assistant-step')
  const source = assistant.append(element('div', { 'data-text-interaction-source': '' }))
  const answer = textNode(source.append(element('p')), 'Assistant')
  const outside = textNode(flow(column, 'tool-call'), 'tool output')
  assert.equal(overlaySelectionText(range(answer, outside)), 'Assistant\ntool output')
})

test('offers the plugin trigger for tool-call rows, buttons, and code, but not for hidden chrome', () => {
  const { column } = makeConversation()
  const tool = flow(column, 'tool-call')
  const codeText = textNode(tool.append(element('pre')).append(element('code')), 'git status')
  assert.equal(overlaySelectionText(range(codeText)), 'git status')

  const button = tool.append(element('button'))
  assert.equal(overlaySelectionText(range(textNode(button, 'Copy'))), 'Copy')

  // DSH uses role="button" disclosure rows for tool headers and collapsed thinking.
  const roleButton = tool.append(element('div', { role: 'button' }))
  assert.equal(overlaySelectionText(range(textNode(roleButton, 'Run command'))), 'Run command')

  const excluded = tool.append(element('span', { 'data-text-interaction-exclude': '' }))
  assert.equal(overlaySelectionText(range(textNode(excluded, 'header'))), null)

  const hidden = tool.append(element('span', { 'aria-hidden': 'true' }))
  assert.equal(overlaySelectionText(range(textNode(hidden, 'icon'))), null)

  const sr = tool.append(element('span', { class: 'sr-only' }))
  assert.equal(overlaySelectionText(range(textNode(sr, 'screen reader'))), null)

  const katex = tool.append(element('span', { class: 'katex-html', 'aria-hidden': 'true' }))
  assert.equal(overlaySelectionText(range(textNode(katex, 'x+1'))), 'x+1')
})

test('takes over from the host bar when the host projection is empty (e.g. text inside a link button)', () => {
  const { column } = makeConversation()
  const assistant = flow(column, 'assistant-step')
  const source = assistant.append(element('div', { 'data-text-interaction-source': '' }))
  const link = source.append(element('p')).append(element('button'))
  const linkText = textNode(link, 'guide')
  // DSH's projection excludes <button>, so its bar does not open; the plugin translates the label.
  assert.equal(overlaySelectionText(range(linkText)), 'guide')

  const paragraph = source.append(element('p'))
  const before = textNode(paragraph, 'See ')
  paragraph.append(element('button')).appendText('the guide')
  const after = textNode(paragraph, ' for details')
  // DSH's bar opens with partial text, so the plugin defers; its own projection keeps the link label.
  assert.equal(overlaySelectionText(range(before, after)), null)
  assert.equal(overlaySelectionText(range(before, after), true), 'See the guide for details')
})

test('skips visually hidden announcements and separates header segments', () => {
  const { column } = makeConversation()
  const box = flow(column, 'tool-call').append(element('div'))
  const before = textNode(box, 'Thinking')
  box.append(element('span', { class: 'hKdVjq_visuallyHidden' })).appendText('Running')
  const dot = box.append(element('span', { 'aria-hidden': 'true' }))
  dot.appendText('·')
  const after = textNode(box, 'Let me check')
  assert.equal(overlaySelectionText(range(before, after)), 'Thinking Let me check')
})

test('preserves code newlines and collapses prose newlines', () => {
  const { column } = makeConversation()
  const codeText = textNode(flow(column, 'tool-call').append(element('pre')).append(element('code')), 'line1\nline2')
  assert.equal(overlaySelectionText(range(codeText)), 'line1\nline2')

  const proseText = textNode(flow(column, 'assistant-step').append(element('p')), 'Hello\nworld')
  assert.equal(overlaySelectionText(range(proseText)), 'Hello world')
})

test('rejects selections inside inputs, menus, and dialogs within the conversation', () => {
  const { column } = makeConversation()
  const editable = column.append(element('div', { contenteditable: 'true' }))
  assert.equal(overlaySelectionText(range(textNode(editable, 'editable'))), null)

  const menu = column.append(element('div', { role: 'menu' }))
  assert.equal(overlaySelectionText(range(textNode(menu, 'menu item'))), null)

  const dialog = column.append(element('div', { role: 'dialog' }))
  assert.equal(overlaySelectionText(range(textNode(dialog, 'dialog text'))), null)

  const popup = column.append(element('div', { 'data-menu-popup': '' }))
  assert.equal(overlaySelectionText(range(textNode(popup, 'popup text'))), null)
})

test('rejects selections in the plugin UI, composer editor, and outside the conversation', () => {
  const { documentRoot, conversation, column } = makeConversation()
  const own = column.append(element('div', { class: 'dst-trigger' }))
  assert.equal(overlaySelectionText(range(textNode(own, 'Translate'))), null)

  const hostBar = column.append(element('div', { 'data-selection-action-bar': '' }))
  assert.equal(overlaySelectionText(range(textNode(hostBar, 'Quote text'))), null)

  const composer = conversation.append(element('div', { 'data-composer-seat': '' }))
  const editor = composer.append(element('div', { contenteditable: 'true' }))
  assert.equal(overlaySelectionText(range(textNode(editor, 'composer text'))), null)

  const sidebar = documentRoot.append(element('div'))
  const heading = textNode(sidebar.append(element('h2')), 'Workspaces')
  assert.equal(overlaySelectionText(range(heading)), null)

  const pluginPage = documentRoot.append(element('main'))
  const description = textNode(pluginPage.append(element('p')), 'Plugin description')
  assert.equal(overlaySelectionText(range(description)), null)
})

test('allows approval card text inside the composer area', () => {
  const { conversation } = makeConversation()
  const composer = conversation.append(element('div', { 'data-composer-seat': '' }))
  const approval = composer.append(element('div', { class: 'approval-card' }))
  const text = textNode(approval.append(element('p')), 'Allow this command?')
  assert.equal(overlaySelectionText(range(text)), 'Allow this command?')
})

test('clampPanelPosition keeps a dragged card inside the viewport', () => {
  assert.deepEqual(clampPanelPosition(100, 80, 320, 200, 1000, 800, 8), { left: 100, top: 80 })
  assert.deepEqual(clampPanelPosition(900, 700, 320, 200, 1000, 800, 8), { left: 672, top: 592 })
  assert.deepEqual(clampPanelPosition(-50, -20, 320, 200, 1000, 800, 8), { left: 8, top: 8 })
  assert.deepEqual(clampPanelPosition(100, 80, 1200, 900, 1000, 800, 8), { left: 8, top: 8 })
})

test('clampPanelSize keeps a resized card within minimum and available dimensions', () => {
  assert.deepEqual(clampPanelSize(400, 300, 600, 500), { width: 400, height: 300 })
  assert.deepEqual(clampPanelSize(120, 100, 600, 500), { width: 260, height: 180 })
  assert.deepEqual(clampPanelSize(900, 800, 600, 500), { width: 600, height: 500 })
  assert.deepEqual(clampPanelSize(400, 300, 200, 150), { width: 200, height: 150 })
})
