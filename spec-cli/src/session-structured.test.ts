import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type Socket } from 'node:net'
import { chmodSync, mkdtempSync, rmSync, readFileSync, writeFileSync, realpathSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { processStartToken } from '@spexcode/spec-core'
import { codexStructuredTurn } from './codex-harness.js'
import { frozenReaderDisabledFeatures, prepareStructuredRealm, structuredExecutionPolicy, structuredExecutionTimer, structuredRealmRoot, structuredObserverState, StructuredSessionError, StructuredSessionTransportError, type StructuredExecution, type FrozenReaderRuntime } from './session-structured-policy.js'
import { FROZEN_READ_MAX_BYTES, freezeContext, frozenReadOutputTokenLimit, frozenVisibleOutputs, readFrozenRange, type FrozenNativeItem, type FrozenReadReceipt, type FrozenToolResponse } from './frozen-context.js'
import type { ManagedCodexFrozenRuntime, ManagedPersistentCodexTurn } from './llm-manager-host.js'
import { managedModel, type ManagedFrozenReader } from './llm-manager-route.js'

type Rpc = { id?: number; method: string; params: Record<string, unknown> }
const schema = { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'], additionalProperties: false }
const execution = (extra: Partial<StructuredExecution> = {}): StructuredExecution => ({ version: 1, policy: 'codex-read-only-v1', schema, inputDigest: 'immutable-input', purpose: 'test', timeoutMs: 2000, ...extra })
const finalTurn = (id = 'turn-exact', status = 'completed') => ({ id, status, items: [
  { type: 'userMessage', content: [{ type: 'text', text: 'pinned prompt' }] },
  { type: 'agentMessage', phase: 'commentary', text: 'not a result' },
  { type: 'agentMessage', phase: 'final_answer', text: '{"answer":"exact"}' },
] })
async function fixture(handler: (request: Rpc, send: (value: unknown) => void, socket: Socket) => unknown): Promise<{ path: string; close(): Promise<void>; calls: Rpc[] }> {
  const root = mkdtempSync(join(tmpdir(), 'spex-structured-rpc-')); const path = join(root, 'rpc.sock'); const calls: Rpc[] = []
  const sockets = new Set<Socket>()
  const server = createServer((socket) => {
    sockets.add(socket); socket.on('close', () => sockets.delete(socket))
    let buffer = Buffer.alloc(0), upgraded = false
    const nativeTurns = new Map<string, ReturnType<typeof finalTurn>>()
    const send = (value: unknown): void => {
      const notification = value as { params?: { turn?: ReturnType<typeof finalTurn> } }
      if (notification.params?.turn?.items) nativeTurns.set(notification.params.turn.id, notification.params.turn)
      const payload = Buffer.from(JSON.stringify(value))
      let header: Buffer
      if (payload.length < 126) header = Buffer.from([0x81, payload.length])
      else if (payload.length < 65536) header = Buffer.from([0x81, 126, payload.length >> 8, payload.length & 255])
      else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2) }
      socket.write(Buffer.concat([header, payload]))
    }
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk])
      if (!upgraded) {
        const end = buffer.indexOf('\r\n\r\n'); if (end < 0) return
        socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n')
        buffer = buffer.subarray(end + 4); upgraded = true
      }
      while (buffer.length >= 2) {
        const masked = !!(buffer[1] & 128); let length = buffer[1] & 127, offset = 2
        if (length === 126) { if (buffer.length < 4) return; length = buffer.readUInt16BE(2); offset = 4 }
        else if (length === 127) { if (buffer.length < 10) return; length = Number(buffer.readBigUInt64BE(2)); offset = 10 }
        const start = offset + (masked ? 4 : 0); if (buffer.length < start + length) return
        const payload = Buffer.from(buffer.subarray(start, start + length)); if (masked) for (let index = 0; index < length; index++) payload[index] ^= buffer[offset + index % 4]
        buffer = buffer.subarray(start + length)
        const request = JSON.parse(payload.toString()) as Rpc; calls.push(request)
        if (request.id === undefined) continue
        let response = handler(request, send, socket)
        if (request.method === 'thread/resume' && response) {
          const thread = (response as { thread: { turns?: Array<ReturnType<typeof finalTurn>> } }).thread
          for (const turn of thread.turns ?? []) nativeTurns.set(turn.id, turn)
          assert.equal(request.params.excludeTurns, true)
          response = { ...response, thread: { ...thread, turns: [] } }
        }
        if (response === undefined && request.method === 'thread/turns/list') response = { data: [...nativeTurns.values()].map(({ id, status }) => ({ id, status })), nextCursor: null }
        if (response === undefined && request.method === 'thread/items/list') response = { data: (nativeTurns.get(request.params.turnId as string)?.items ?? []).map(item => ({ turnId: request.params.turnId, item })), nextCursor: null }
        if (response !== undefined && response !== null) send({ id: request.id, result: response })
      }
    })
  })
  await new Promise<void>((resolve) => server.listen(path, resolve))
  return { path, calls, close: async () => { for (const socket of sockets) socket.destroy(); await new Promise<void>((resolve) => server.close(() => resolve())); rmSync(root, { recursive: true, force: true }) } }
}
const safePrelude = (request: Rpc): unknown => {
  if (request.method === 'initialize') return {}
  if (request.method === 'config/read') return { config: { sandbox_mode: 'read-only', approval_policy: 'never', features: { apps: false, plugins: false, hooks: false, shell_tool: false, code_mode: false, code_mode_host: false }, mcp_servers: {} } }
  if (request.method === 'hooks/list') return { data: [{ hooks: [], errors: [] }] }
  if (request.method === 'mcpServerStatus/list') return { data: [], nextCursor: null }
  if (request.method === 'thread/start') return { thread: { id: 'thread-exact', turns: [] } }
  return undefined
}
const callbacks = { onThread: async (_id: string): Promise<void> => {}, onTurn: async (_id: string): Promise<void> => {} }

function frozenFixture() {
  const directory = mkdtempSync(join(tmpdir(), 'spex-frozen-rpc-'))
  const ref = freezeContext({ directory, sourceRoot: process.cwd(), binding: { requestKey: 'request', inputDigest: 'immutable-input' }, entries: [{ id: 'source', label: 'source', kind: 'utf8', bytes: Buffer.from('frozen-tail') }] })
  const args = { contextDigest: ref.contextDigest, entryId: 'source', startByte: 0, endByte: 11 }
  const item: FrozenNativeItem = { type: 'dynamicToolCall', id: 'native-call', namespace: null, tool: 'spex_read_frozen', arguments: args, status: 'completed', success: true, contentItems: readFrozenRange(ref, args).response.contentItems }
  const policy = (extra: Partial<StructuredExecution> = {}) => execution({ version: 2, policy: 'codex-frozen-read-only-v2', frozenContext: ref, ...extra })
  const turn = (items = [item]) => ({ ...finalTurn(), items: [...items, ...finalTurn().items] })
  return { ref, directory, args, item, policy, turn, close: () => rmSync(directory, { recursive: true, force: true }) }
}

test('structured settlement pages exact raw items when full history never answers', async () => {
  const data = frozenFixture()
  const secondArgs = { ...data.args, startByte: 6 }
  const items = data.turn([{ ...data.item, arguments: { ...data.args, endByte: 6 }, contentItems: readFrozenRange(data.ref, { ...data.args, endByte: 6 }).response.contentItems },
    { ...data.item, id: 'native-call-2', arguments: secondArgs, contentItems: readFrozenRange(data.ref, secondArgs).response.contentItems }]).items
  const finalText = JSON.stringify({ answer: 'x'.repeat(150_000) })
  items[items.length - 1] = { type: 'agentMessage', phase: 'final_answer', text: finalText }
  const f = await fixture((request, send) => {
    if (request.method === 'turn/start') {
      send({ method: 'turn/completed', params: { threadId: 'thread-exact', turn: { id: 'turn-exact', status: 'completed' } } })
      return { turn: { id: 'turn-exact' } }
    }
    if (request.method === 'thread/turns/list') return { data: [{ id: 'turn-exact', status: 'completed' }], nextCursor: null }
    if (request.method === 'thread/items/list') {
      assert.equal(request.params.turnId, 'turn-exact')
      const offset = Number(request.params.cursor ?? 0)
      return { data: [{ turnId: 'turn-exact', item: items[offset] }], nextCursor: offset + 1 < items.length ? String(offset + 1) : null }
    }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy({ timeoutMs: 500 }), callbacks)
    assert.deepEqual(result.frozenReadProof?.coveredEntryIds, ['source'])
    assert.equal(result.frozenReadProof?.receipts.length, 2)
    assert.equal(result.text, finalText)
    assert.equal(f.calls.filter(call => call.method === 'thread/items/list').length, items.length)
    assert.equal(f.calls.some(call => call.method === 'thread/read'), false)
  } finally { await f.close(); data.close() }
})

for (const mode of ['foreign-turn', 'tampered']) test(`structured item pagination rejects ${mode} on a later page`, async () => {
  const data = frozenFixture(), items = data.turn().items
  const f = await fixture(request => {
    if (request.method === 'thread/resume') return { thread: { id: 'thread-exact', turns: [data.turn()] } }
    if (request.method === 'thread/items/list') {
      if (!request.params.cursor) return { data: [{ turnId: 'turn-exact', item: items[1] }], nextCursor: 'tools' }
      const item = mode === 'tampered' ? { ...data.item, contentItems: [{ type: 'inputText', text: 'tampered' }] } : data.item
      return { data: [{ turnId: mode === 'foreign-turn' ? 'foreign' : 'turn-exact', item }, ...items.slice(2).map(item => ({ turnId: 'turn-exact', item }))], nextCursor: null }
    }
    return safePrelude(request)
  })
  try {
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy({ threadId: 'thread-exact', turnId: 'turn-exact' }), callbacks), /different turn|result bytes/)
    assert.equal(f.calls.some(call => call.method === 'turn/start' || call.method === 'thread/read'), false)
  } finally { await f.close(); data.close() }
})

test('structured recovery finds its exact turn beyond the first metadata page', async () => {
  const f = await fixture(request => {
    if (request.method === 'thread/resume') return { thread: { id: 'thread-exact', turns: [] } }
    if (request.method === 'thread/turns/list') return request.params.cursor
      ? { data: [{ id: 'turn-exact', status: 'completed' }], nextCursor: null }
      : { data: [{ id: 'foreign', status: 'completed' }], nextCursor: 'exact' }
    if (request.method === 'thread/items/list') return { data: finalTurn().items.map(item => ({ turnId: 'turn-exact', item })), nextCursor: null }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ threadId: 'thread-exact', turnId: 'turn-exact' }), callbacks)
    assert.equal(result.turnId, 'turn-exact')
    assert.equal(f.calls.some(call => call.method === 'turn/start'), false)
  } finally { await f.close() }
})

test('structured missing completion notification settles through exact turn metadata without another turn', async () => {
  const f = await fixture(request => {
    if (request.method === 'turn/start') return { turn: { id: 'turn-exact' } }
    if (request.method === 'thread/turns/list') return { data: [{ id: 'turn-exact', status: 'completed' }], nextCursor: null }
    if (request.method === 'thread/items/list') return { data: finalTurn().items.map(item => ({ turnId: 'turn-exact', item })), nextCursor: null }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution(), callbacks)
    assert.equal(result.text, '{"answer":"exact"}')
    assert.equal(f.calls.filter(call => call.method === 'turn/start').length, 1)
    assert.equal(f.calls.some(call => call.method === 'thread/read'), false)
  } finally { await f.close() }
})

test('structured completion polling waits through accepted-turn materialization without starting another turn', async () => {
  let polls = 0
  const f = await fixture(request => {
    if (request.method === 'turn/start') return { turn: { id: 'turn-exact' } }
    if (request.method === 'thread/turns/list') return { data: ++polls === 1 ? [] : [{ id: 'turn-exact', status: polls === 2 ? 'inProgress' : 'completed' }], nextCursor: null }
    if (request.method === 'thread/items/list') return { data: finalTurn().items.map(item => ({ turnId: 'turn-exact', item })), nextCursor: null }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ timeoutMs: 5000 }), callbacks)
    assert.equal(result.turnId, 'turn-exact')
    assert.equal(f.calls.filter(call => call.method === 'turn/start').length, 1)
    assert.ok(polls >= 3)
  } finally { await f.close() }
})

test('structured recovery refuses a missing pinned turn instead of treating it as materializing', async () => {
  const f = await fixture(request => request.method === 'thread/resume' ? { thread: { id: 'thread-exact', turns: [] } } : safePrelude(request))
  try {
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ threadId: 'thread-exact', turnId: 'turn-exact' }), callbacks), error => error instanceof StructuredSessionError && error.code === 'stale_result')
    assert.equal(f.calls.some(call => call.method === 'turn/start'), false)
  } finally { await f.close() }
})

test('structured completion waits for its original durable frozen tool work before reading result pages', async () => {
  const data = frozenFixture()
  let durable = false
  const f = await fixture((request, send) => {
    if (request.method === 'turn/start') {
      send({ id: 99, method: 'item/tool/call', params: { threadId: 'thread-exact', turnId: 'turn-exact', callId: 'native-call', tool: 'spex_read_frozen', arguments: data.args } })
      send({ method: 'turn/completed', params: { threadId: 'thread-exact', turn: data.turn() } })
      return { turn: { id: 'turn-exact' } }
    }
    if (request.method === 'thread/items/list') assert.equal(durable, true)
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy(), { ...callbacks, onFrozenRead: async () => { await new Promise(resolve => setTimeout(resolve, 30)); durable = true } })
    assert.equal(result.frozenReadProof?.receipts.length, 1)
  } finally { await f.close(); data.close() }
})

for (const mode of ['cancel', 'timeout']) test(`structured ${mode} while a result page is pending cannot publish output`, async () => {
  const controller = new AbortController()
  const f = await fixture(request => {
    if (request.method === 'thread/resume') return { thread: { id: 'thread-exact', turns: [finalTurn()] } }
    if (request.method === 'thread/items/list') {
      if (!request.params.cursor) return { data: [{ turnId: 'turn-exact', item: finalTurn().items[0] }], nextCursor: 'pending' }
      if (mode === 'cancel') setTimeout(() => controller.abort(), 10)
      return null
    }
    return safePrelude(request)
  })
  try {
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ threadId: 'thread-exact', turnId: 'turn-exact', timeoutMs: 100 }), { ...callbacks, signal: controller.signal }), error => error instanceof StructuredSessionError && error.code === (mode === 'cancel' ? 'cancelled' : 'timeout'))
    assert.equal(f.calls.some(call => call.method === 'turn/start' || call.method === 'turn/interrupt'), false)
  } finally { await f.close() }
})

test('frozen native dynamic requests persist before replying and cannot collide with a client RPC id', async () => {
  const data = frozenFixture(), receipts: unknown[] = []
  const f = await fixture((request, send) => {
    if (request.method === 'thread/start') {
      const tools = request.params.dynamicTools as Array<{ type: string; name: string }>
      assert.deepEqual(tools.map(tool => [tool.type, tool.name]), [['function', 'spex_read_frozen']])
    }
    if (request.method === 'turn/start') {
      send({ id: request.id, method: 'item/tool/call', params: { threadId: 'thread-exact', turnId: 'turn-exact', callId: 'native-call', namespace: null, tool: 'spex_read_frozen', arguments: data.args } })
      return { turn: { id: 'turn-exact' } }
    }
    if (!request.method) {
      assert.equal(receipts.length, 1, 'durable onFrozenRead completes before reply')
      send({ method: 'turn/completed', params: { threadId: 'thread-exact', turn: data.turn() } }); return undefined
    }
    if (request.method === 'thread/read') return { thread: { id: 'thread-exact', turns: [data.turn()] } }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy(), { ...callbacks, onFrozenRead: async receipt => { receipts.push(receipt) } })
    assert.deepEqual(result.frozenReadProof?.coveredEntryIds, ['source'])
    assert.equal(result.frozenReadProof?.receipts[0].callId, 'native-call')
    assert.equal(result.frozenReadProof?.receipts[0].turnId, 'turn-exact')
  } finally { await f.close(); data.close() }
})

test('frozen runtime audits the effective output budget while legacy exact-history recovery keeps its old policy', async () => {
  const data = frozenFixture(), previousPath = process.env.PATH
  const bin = join(data.directory, 'bin'); mkdirSync(bin)
  writeFileSync(join(bin, 'codex'), `#!${process.execPath}\nconsole.log('codex-cli 0.160.0')\n`); chmodSync(join(bin, 'codex'), 0o700)
  process.env.PATH = `${bin}:${previousPath}`
  const catalogPath = join(data.directory, 'catalog.json'), catalog = JSON.stringify({ models: [{ slug: 'gpt-6.1-sol', apply_patch_tool_type: null, experimental_supported_tools: [] }] })
  writeFileSync(catalogPath, catalog)
  const base = { cliVersion: 'codex-cli 0.160.0', catalogDigest: createHash('sha256').update(catalog).digest('hex'), catalogPath }
  const toolOutputTokenLimit = frozenReadOutputTokenLimit(data.ref)
  const rolloutPath = join(data.directory, 'visible-rollout.jsonl')
  writeFileSync(rolloutPath, [
    { type: 'session_meta', payload: { id: 'thread-exact', cwd: '/fixture' } },
    { type: 'turn_context', payload: { turn_id: 'turn-exact' } },
    { type: 'response_item', payload: { type: 'custom_tool_call', name: 'exec', call_id: 'outer-exec' } },
    { type: 'response_item', payload: { type: 'custom_tool_call_output', call_id: 'outer-exec', output: [{ type: 'input_text', text: readFrozenRange(data.ref, data.args).response.contentItems[0].text }] }, metadata: { fallback_token_limit_override: Math.ceil(toolOutputTokenLimit * 1.2) } },
    { type: 'event_msg', payload: { type: 'task_complete', turn_id: 'turn-exact' } },
  ].map(record => JSON.stringify(record)).join('\n') + '\n')
  try {
    for (const mode of ['legacy', 'legacy-unacknowledged', 'legacy-new-thread', 'legacy-new-turn', 'exact', 'missing', 'changed'] as const) {
      const readerRuntime: FrozenReaderRuntime = mode.startsWith('legacy') ? { ...base, version: 1 } : { ...base, version: 2, toolOutputTokenLimit }
      const f = await fixture(request => {
        if (request.method === 'config/read') return { config: { sandbox_mode: 'read-only', approval_policy: 'never', model_catalog_json: catalogPath,
          ...(mode === 'exact' ? { tool_output_token_limit: toolOutputTokenLimit } : mode === 'changed' ? { tool_output_token_limit: toolOutputTokenLimit - 1 } : {}),
          features: { apps: false, plugins: false, hooks: false, shell_tool: false, code_mode: false, code_mode_host: true, ...Object.fromEntries(frozenReaderDisabledFeatures.map(feature => [feature, false])) }, mcp_servers: {} } }
        if (request.method === 'thread/resume') return { thread: { id: 'thread-exact', turns: mode === 'legacy-new-turn' ? [] : [data.turn()] } }
        if (request.method === 'thread/read') {
          assert.equal(request.params.includeTurns, false)
          return { thread: { id: 'thread-exact', path: rolloutPath } }
        }
        return safePrelude(request)
      })
      try {
        const refs = mode === 'legacy-new-thread' ? {} : mode === 'legacy-unacknowledged' || mode === 'legacy-new-turn' ? { threadId: 'thread-exact' } : { threadId: 'thread-exact', turnId: 'turn-exact' }
        const result = codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy({ readerRuntime, ...refs }), callbacks)
        if (mode === 'missing' || mode === 'changed' || mode === 'legacy-new-thread' || mode === 'legacy-new-turn') await assert.rejects(result, error => error instanceof StructuredSessionError && error.code === 'unsupported')
        else assert.equal((await result).text, '{"answer":"exact"}')
        assert.equal(f.calls.some(call => call.method === 'turn/start' || call.method === 'thread/start'), false)
      } finally { await f.close() }
    }
  } finally { process.env.PATH = previousPath; data.close() }
})

test('managed Codex keeps full large reader proof and replays only its original durable history', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'spex-managed-codex-proof-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const cwd = '/immutable-candidate', bytes = Buffer.alloc(2 * FROZEN_READ_MAX_BYTES + 111, 0x61)
  const ref = freezeContext({ directory, sourceRoot: process.cwd(), binding: { requestKey: 'managed-request', inputDigest: 'immutable-input' },
    entries: [{ id: 'task', label: 'complete original review task', kind: 'utf8', bytes }] })
  const reader: ManagedFrozenReader = { capability: 'frozen-reader-v2', protocol: 'codex-persistent-v2', model: 'gpt-6.1-sol', cliVersion: 'codex-cli 0.160.0', cliSha256: 'a'.repeat(64) }
  const model = managedModel({ routeId: 'b'.repeat(64), vendor: 'codex', kind: 'cli', model: reader.model, frozenReader: reader })
  const catalogPath = join(directory, 'catalog.json'), catalog = JSON.stringify({ models: [{ slug: reader.model, apply_patch_tool_type: null, experimental_supported_tools: [] }] })
  writeFileSync(catalogPath, catalog)
  const limit = frozenReadOutputTokenLimit(ref), rolloutPath = join(directory, 'rollout-managed.jsonl')
  const seed = { baseCommit: 'b'.repeat(40), tree: 'c'.repeat(40), mode: 'read' as const }
  const request = { schema, inputDigest: 'immutable-input', purpose: 'code_review', timeoutMs: 3000, model, worktree: seed, frozenContext: ref,
    readerRuntime: { version: 2 as const, cliVersion: reader.cliVersion, toolOutputTokenLimit: limit, catalogPath, catalogDigest: createHash('sha256').update(catalog).digest('hex') } }
  assert.throws(() => structuredExecutionPolicy({ ...request, worktree: { ...seed, mode: 'edit' } }), { code: 'unsupported' })
  assert.throws(() => structuredExecutionPolicy({ ...request, frozenContext: undefined }), { code: 'unsupported' })
  const policy = structuredExecutionPolicy(request)
  assert.equal(policy.version, 7)
  const nativeReads: FrozenNativeItem[] = [], receipts: FrozenReadReceipt[] = [], operations: string[] = []
  const turn = { id: 'turn-exact', status: 'completed' }
  const rollout = (crop: boolean): void => writeFileSync(rolloutPath, [
    { type: 'session_meta', payload: { id: 'thread-exact', cwd } },
    { type: 'turn_context', payload: { turn_id: 'turn-exact' } },
    ...nativeReads.flatMap((item, index) => {
      const text = (item.contentItems as FrozenToolResponse['contentItems'])[0].text
      return [{ type: 'response_item', payload: { type: 'custom_tool_call', name: 'exec', call_id: `outer-${index}` } },
        { type: 'response_item', payload: { type: 'custom_tool_call_output', call_id: `outer-${index}`, output: crop && index === 1 ? text.slice(1) : text },
          metadata: { fallback_token_limit_override: Math.ceil(limit * 1.2) } }]
    }),
    { type: 'event_msg', payload: { type: 'task_complete', turn_id: 'turn-exact' } },
  ].map(row => JSON.stringify(row)).join('\n') + '\n')
  class ControlledManagerTransport {
    tool!: (call: Record<string, unknown>) => Promise<string>
    completed!: (threadId: string, turn: ManagedPersistentCodexTurn) => void
    fail!: (error: Error) => void
    async initialize() {}
    async auditReadOnly(input: { cwd: string; readerRuntime?: FrozenReaderRuntime }) { assert.deepEqual(input, { cwd, readerRuntime: request.readerRuntime }) }
    async startThread(input: { cwd: string; model?: string; dynamicTools?: readonly unknown[] }) {
      operations.push('thread'); assert.equal(input.cwd, cwd); assert.equal(input.model, reader.model); assert.equal(input.dynamicTools?.length, 1)
      return { id: 'thread-exact' }
    }
    async startTurn(input: { threadId: string; cwd: string; prompt: string; model?: string }) {
      operations.push('turn'); assert.deepEqual({ threadId: input.threadId, cwd: input.cwd, prompt: input.prompt, model: input.model }, { threadId: 'thread-exact', cwd, prompt: 'frozen index', model: reader.model })
      const read = async (): Promise<void> => {
        for (let startByte = 0; startByte < bytes.length; startByte += FROZEN_READ_MAX_BYTES) {
          const callId = String(startByte), arguments_ = { contextDigest: ref.contextDigest, entryId: 'task', startByte, endByte: Math.min(bytes.length, startByte + FROZEN_READ_MAX_BYTES) }
          const text = await this.tool({ threadId: 'thread-exact', turnId: 'turn-exact', callId, arguments: arguments_ })
          assert.equal(receipts.at(-1)?.callId, callId)
          nativeReads.push({ id: callId, type: 'dynamicToolCall', tool: 'spex_read_frozen', arguments: arguments_, status: 'completed', success: true, contentItems: [{ type: 'inputText', text }] })
        }
        rollout(false); this.completed('thread-exact', turn)
      }
      void read().catch(this.fail)
      return turn.id
    }
    async readThread() { return { id: 'thread-exact', path: rolloutPath } }
    async readExactTurn() { return turn }
    async readItems() { return [...finalTurn().items, ...nativeReads] }
    onFrozenToolCall(toolName: string, handler: ControlledManagerTransport['tool']) { assert.equal(toolName, 'spex_read_frozen'); this.tool = handler }
    onCompleted(handler: ControlledManagerTransport['completed']) { this.completed = handler }
    onFailure(handler: ControlledManagerTransport['fail']) { this.fail = handler }
    async drainToolCalls() {}
    close() {}
  }
  const hosted = {
    reader, CodexPersistentAppServer: ControlledManagerTransport,
    codexAuditFrozenCatalog: ({ path, digest }: { path: string; digest: string }) => assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), digest),
    codexFrozenToolDefinition: () => ({ name: 'spex_read_frozen' }),
    codexFrozenToolOutputTokenLimit: () => limit,
    codexDecodeFrozenItems: () => ({
      finalText: finalTurn().items[0].text,
      reads: nativeReads.map(read => ({ callId: read.id, arguments: read.arguments, text: (read.contentItems as FrozenToolResponse['contentItems'])[0].text })),
    }),
    codexReadFrozenRollout: () => ({ outputs: frozenVisibleOutputs(readFileSync(rolloutPath, 'utf8'), turn.id) }),
    codexValidateFrozenVisibility: (outputs: { output: string }[], _limit: number, responses: string[]) => {
      for (const response of responses) if (!outputs.some(output => output.output === response)) throw new Error('not returned verbatim')
    },
  } as unknown as ManagedCodexFrozenRuntime
  const first = await codexStructuredTurn('/fixture-manager', cwd, 'frozen index', policy, { ...callbacks, onFrozenRead: async receipt => { receipts.push(receipt) } }, hosted)
  assert.equal(first.frozenReadProof?.version, 2)
  assert.equal(receipts.length, 3)
  const replay = { ...policy, state: 'completed' as const, threadId: first.threadId, turnId: first.turnId }
  const refuse = async () => assert.fail('cold replay attempted a new provider effect')
  const replayCallbacks = { onThread: refuse, onTurn: refuse, onFrozenRead: refuse }
  assert.deepEqual(await codexStructuredTurn('/fixture-manager', cwd, 'frozen index', replay, replayCallbacks, hosted), first)
  rollout(true)
  await assert.rejects(codexStructuredTurn('/fixture-manager', cwd, 'frozen index', replay, replayCallbacks, hosted), /not returned verbatim/)
  assert.deepEqual(operations, ['thread', 'turn'])
})

for (const mode of ['foreign-thread', 'foreign-turn', 'wrong-digest', 'path']) test(`frozen ${mode} request is refused before any successful response`, async () => {
  const data = frozenFixture()
  const f = await fixture((request, send) => {
    if (request.method === 'turn/start') {
      send({ id: 99, method: 'item/tool/call', params: { threadId: mode === 'foreign-thread' ? 'foreign' : 'thread-exact', turnId: mode === 'foreign-turn' ? 'foreign' : 'turn-exact', callId: 'native-call', tool: 'spex_read_frozen', arguments: { ...data.args, ...(mode === 'wrong-digest' ? { contextDigest: 'wrong' } : {}), ...(mode === 'path' ? { path: '/host/live' } : {}) } } })
      return { turn: { id: 'turn-exact' } }
    }
    return safePrelude(request)
  })
  try {
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy(), callbacks), (error: unknown) => error instanceof StructuredSessionError && error.code === 'cancellation_pending')
    assert.equal(f.calls.some(call => !call.method && call.id === 99), false)
  } finally { await f.close(); data.close() }
})

test('frozen exact completed history recovers without another tool call, turn/start or reply', async () => {
  const data = frozenFixture()
  const f = await fixture(request => request.method === 'thread/resume' || request.method === 'thread/read' ? { thread: { id: 'thread-exact', turns: [data.turn()] } } : safePrelude(request))
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy({ threadId: 'thread-exact', turnId: 'turn-exact' }), { ...callbacks, onFrozenRead: async () => assert.fail('completed history cannot issue a new tool call') })
    assert.deepEqual(result.frozenReadProof?.coveredEntryIds, ['source'])
    assert.equal(f.calls.some(call => call.method === 'turn/start' || !call.method), false)
  } finally { await f.close(); data.close() }
})

test('frozen pending disconnected turn requires existing cancellation and never fabricates an old RPC response', async () => {
  const data = frozenFixture()
  const f = await fixture(request => request.method === 'thread/resume' ? { thread: { id: 'thread-exact', turns: [{ ...data.turn([{ ...data.item, status: 'inProgress', success: null, contentItems: null }]), status: 'inProgress' }] } } : safePrelude(request))
  try {
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy({ threadId: 'thread-exact', turnId: 'turn-exact' }), callbacks), (error: unknown) => error instanceof StructuredSessionError && error.code === 'cancellation_pending')
    assert.equal(f.calls.some(call => call.method === 'turn/start' || !call.method), false)
  } finally { await f.close(); data.close() }
})

test('frozen final answer requires real complete coverage and authentic return bytes in exact history', async () => {
  for (const mode of ['missing', 'tampered', 'partial']) {
    const data = frozenFixture()
    const partial = { ...data.args, endByte: 6 }
    const items = mode === 'missing' ? [] : mode === 'tampered' ? [{ ...data.item, contentItems: [{ type: 'inputText', text: 'unrelated source bytes' }] }] : [{ ...data.item, arguments: partial, contentItems: readFrozenRange(data.ref, partial).response.contentItems }]
    const f = await fixture(request => request.method === 'thread/resume' || request.method === 'thread/read' ? { thread: { id: 'thread-exact', turns: [data.turn(items)] } } : safePrelude(request))
    try { await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', data.policy({ threadId: 'thread-exact', turnId: 'turn-exact' }), callbacks), /completely read|result bytes/) }
    finally { await f.close(); data.close() }
  }
})

test('structured first-turn subscription captures early completion and never selects foreign or old final answers', async () => {
  const identities: string[] = []
  const f = await fixture((request, send) => {
    if (request.method === 'turn/start') {
      assert.deepEqual(request.params.sandboxPolicy, { type: 'readOnly' }); assert.deepEqual(request.params.outputSchema, schema)
      send({ method: 'turn/completed', params: { threadId: 'foreign', turn: finalTurn() } })
      send({ method: 'turn/completed', params: { threadId: 'thread-exact', turn: finalTurn() } })
      return { turn: { id: 'turn-exact' } }
    }
    if (request.method === 'thread/read') return { thread: { id: 'thread-exact', turns: [finalTurn(), { ...finalTurn('old-turn'), items: [{ type: 'agentMessage', phase: 'final_answer', text: '{"answer":"wrong"}' }] }] } }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution(), { onThread: async (id) => { identities.push(id) }, onTurn: async (id) => { identities.push(id) } })
    assert.deepEqual(result, { threadId: 'thread-exact', turnId: 'turn-exact', text: '{"answer":"exact"}' })
    assert.deepEqual(identities, ['thread-exact', 'turn-exact'])
    assert.equal(f.calls.some((call) => call.method === 'turn/steer'), false)
  } finally { await f.close() }
})

for (const status of ['failed', 'interrupted']) test(`structured ${status} turn cannot become completed output`, async () => {
  const f = await fixture((request, send) => {
    if (request.method === 'turn/start') { send({ method: 'turn/completed', params: { threadId: 'thread-exact', turn: finalTurn('turn-exact', status) } }); return { turn: { id: 'turn-exact' } } }
    if (request.method === 'thread/read') return { thread: { id: 'thread-exact', turns: [finalTurn('turn-exact', status)] } }
    return safePrelude(request)
  })
  try { await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution(), callbacks), (error: unknown) => error instanceof StructuredSessionError && error.code === (status === 'interrupted' ? 'cancelled' : 'failed')) }
  finally { await f.close() }
})

for (const mode of ['cancel', 'timeout']) test(`structured ${mode} detaches its observer without claiming native settlement`, async () => {
  const controller = new AbortController()
  const f = await fixture((request) => request.method === 'turn/start' ? { turn: { id: 'turn-exact' } } : safePrelude(request))
  try {
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ timeoutMs: mode === 'timeout' ? 80 : 2000 }), { ...callbacks, signal: controller.signal, onTurn: async () => { if (mode === 'cancel') controller.abort() } }), (error: unknown) => error instanceof StructuredSessionError && error.code === (mode === 'cancel' ? 'cancelled' : 'timeout'))
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.equal(f.calls.some((request) => request.method === 'turn/interrupt'), false, 'native cancellation is owned by the durable session control seam')
  } finally { await f.close() }
})

test('all structured providers share explicit null call timers and preserve finite policy versions', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let finite = 0, unlimited = 0
  assert.equal(structuredExecutionTimer(null, () => { unlimited++ }), undefined)
  const timer = structuredExecutionTimer(1200000, () => { finite++ })
  t.mock.timers.tick(1199999); assert.equal(finite, 0); assert.equal(unlimited, 0)
  t.mock.timers.tick(2); assert.equal(finite, 1); assert.equal(unlimited, 0)
  clearTimeout(timer)
  for (const [model, version] of [[undefined, 1], ['gpt-6.1-sol', 2], ['claude:MiniMax-M3.1-Flash', 3], ['zcode:bigmodel-api/GLM-5.3-Flash', 4]] as const) {
    const request = { schema, inputDigest: 'input', purpose: 'test', timeoutMs: 1000, ...(model ? { model, frozenContext: { version: 1 as const, contextDigest: 'a'.repeat(64), manifestPath: '/private/frozen/manifest.json' }, ...(model === 'gpt-6.1-sol' ? { readerRuntime: { version: 2 as const, cliVersion: 'fixture', catalogDigest: 'b'.repeat(64), catalogPath: '/private/catalog', toolOutputTokenLimit: 1024 } } : {}) } : {}) }
    const finitePolicy = structuredExecutionPolicy(request), unlimitedPolicy = structuredExecutionPolicy({ ...request, timeoutMs: null })
    assert.equal(finitePolicy.version, version); assert.equal(unlimitedPolicy.version, 5)
    assert.equal(unlimitedPolicy.policy, finitePolicy.policy)
    assert.notEqual(structuredRealmRoot(unlimitedPolicy, '/private/runtime'), null)
    assert.equal(structuredRealmRoot(unlimitedPolicy, '/private/runtime'), structuredRealmRoot(finitePolicy, '/private/runtime'))
    assert.equal(structuredRealmRoot({ ...unlimitedPolicy, version: 99 }, '/private/runtime'), null)
  }
})

test('structured null timeout keeps observing past the finite window and detaches only on explicit abort', async () => {
  const controller = new AbortController()
  let accepted = false, timedOut = false
  let onStarted: () => void = () => {}
  const started = new Promise<void>(resolve => { onStarted = resolve })
  const f = await fixture(request => request.method === 'turn/start' ? { turn: { id: 'turn-exact' } } : safePrelude(request))
  try {
    const running = codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ timeoutMs: null, version: 5 }), { ...callbacks, signal: controller.signal, onTimeout: async () => { timedOut = true }, onTurn: async () => { accepted = true; onStarted() } })
    await started
    await new Promise(resolve => setTimeout(resolve, 120))
    assert.equal(accepted, true); assert.equal(timedOut, false)
    controller.abort()
    await assert.rejects(running, { code: 'cancelled' })
    assert.equal(f.calls.some(request => request.method === 'turn/interrupt'), false, '精确native停止仍由持久控制接缝完成')
  } finally { controller.abort(); await f.close() }
})

test('structured recovery reuses exact persisted thread/turn without launching another turn', async () => {
  const f = await fixture((request) => {
    if (request.method === 'thread/resume' || request.method === 'thread/read') return { thread: { id: 'thread-exact', turns: [finalTurn(), finalTurn('old')] } }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ threadId: 'thread-exact', turnId: 'turn-exact' }), callbacks)
    assert.equal(result.turnId, 'turn-exact'); assert.equal(f.calls.some((call) => call.method === 'turn/start'), false)
  } finally { await f.close() }
})

test('lost turn acceptance is recoverable only for the sole turn with pinned user input', async () => {
  const f = await fixture((request) => {
    if (request.method === 'thread/resume' || request.method === 'thread/read') return { thread: { id: 'thread-exact', turns: [finalTurn()] } }
    return safePrelude(request)
  })
  try {
    const result = await codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution({ threadId: 'thread-exact' }), callbacks)
    assert.equal(result.turnId, 'turn-exact'); assert.equal(f.calls.some((call) => call.method === 'turn/start'), false)
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'different prompt', execution({ threadId: 'thread-exact' }), callbacks), (error: unknown) => error instanceof StructuredSessionError && error.code === 'stale_result')
  } finally { await f.close() }
})

for (const mode of ['reset', 'websocket-close']) test(`structured ${mode} preserves exact accepted native identities for recovery`, async () => {
  const ids: string[] = []
  const f = await fixture((request, _send, socket) => {
    if (request.method === 'turn/start') { setTimeout(() => { if (mode === 'reset') socket.destroy(); else socket.write(Buffer.from([0x88, 0])) }, 20); return { turn: { id: 'turn-exact' } } }
    return safePrelude(request)
  })
  try {
    await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution(), { onThread: async (id) => { ids.push(id) }, onTurn: async (id) => { ids.push(id) } }), (error: unknown) => error instanceof StructuredSessionTransportError)
    assert.deepEqual(ids, ['thread-exact', 'turn-exact'])
  } finally { await f.close() }
})

for (const unsafe of ['config', 'hooks', 'mcp']) test(`structured ${unsafe} preflight refuses external writing capabilities before thread creation`, async () => {
  const f = await fixture((request) => {
    if (unsafe === 'config' && request.method === 'config/read') return { config: { sandbox_mode: 'danger-full-access' } }
    if (unsafe === 'hooks' && request.method === 'hooks/list') return { data: [{ hooks: [{ command: 'write-files' }], errors: [] }] }
    if (unsafe === 'mcp' && request.method === 'mcpServerStatus/list') return { data: [{ name: 'write-server' }] }
    return safePrelude(request)
  })
  try { await assert.rejects(codexStructuredTurn(f.path, '/fixture', 'pinned prompt', execution(), callbacks), (error: unknown) => error instanceof StructuredSessionError && error.code === 'unsupported'); assert.equal(f.calls.some((call) => call.method === 'thread/start'), false) }
  finally { await f.close() }
})

test('outer runtime realm permits rollout writes and rejects source/config writes', { skip: process.platform !== 'darwin' }, () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'spex-structured-policy-')))
  try {
    prepareStructuredRealm(join(root, 'realm'))
    const protectedFile = join(root, 'source'); writeFileSync(protectedFile, 'original')
    const inside = join(root, 'realm/data/probe'); mkdirSync(inside)
    const config = join(root, 'realm/data/codex-home/config.toml')
    execFileSync('/usr/bin/sandbox-exec', ['-f', join(root, 'realm/policy.sb'), '/bin/sh', '-c', 'printf allowed > "$1/result"; printf forbidden > "$2" 2>/dev/null; rm "$3" 2>/dev/null; test -f "$1/result"', 'probe', inside, protectedFile, config], { stdio: 'ignore' })
    assert.equal(readFileSync(protectedFile, 'utf8'), 'original')
    assert.equal(readFileSync(config, 'utf8'), 'approval_policy = "never"\nsandbox_mode = "read-only"\nweb_search = "disabled"\n[features]\napps = false\nplugins = false\nhooks = false\nmulti_agent = false\nshell_tool = false\ncode_mode = false\ncode_mode_host = false\nunified_exec = false\n[mcp_servers]\n')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

for (const deadline of [
  { name: 'unlimited-default', configured: undefined, requestMs: null, expectedMs: 30_000 },
  { name: 'unlimited-max-create', configured: '900000', requestMs: null, expectedMs: 120_000 },
  { name: 'default', configured: undefined, requestMs: 90_000, expectedMs: 30_000 },
  { name: 'configured', configured: '120000', requestMs: 90_000, expectedMs: 90_000 },
  { name: 'request-bound', configured: '120000', requestMs: 2000, expectedMs: 2000 },
  { name: 'configured-bound', configured: '500', requestMs: 2000, expectedMs: 500 },
]) test(`structured completed receipts preserve identity and ${deadline.name} creation deadline`, { skip: process.platform !== 'darwin' }, async t => {
  const { createHash } = await import('node:crypto')
  const { sessionCreateRequest, sessionIdForCreateKey } = await import('./sessions.js')
  const { fromRaw, writeRecord, readRecord } = await import('./session-record.js')
  const { configuredSessionApplication } = await import('./session-application.js')
  const { runStructuredSession } = await import('./session-structured.js')
  const previousTimeout = process.env.SPEXCODE_SESSION_CREATE_TIMEOUT_MS
  if (deadline.configured === undefined) delete process.env.SPEXCODE_SESSION_CREATE_TIMEOUT_MS
  else process.env.SPEXCODE_SESSION_CREATE_TIMEOUT_MS = deadline.configured
  t.after(() => {
    if (previousTimeout === undefined) delete process.env.SPEXCODE_SESSION_CREATE_TIMEOUT_MS
    else process.env.SPEXCODE_SESSION_CREATE_TIMEOUT_MS = previousTimeout
  })
  const requestKey = `structured-replay-${process.pid}-${deadline.name}`
  const id = sessionIdForCreateKey(requestKey)
  const prompt = 'pinned structured input @parent:must-not-be-a-directive'
  const policy = structuredExecutionPolicy(execution({ timeoutMs: deadline.requestMs }))
  const output = { answer: 'exact' }
  const sha = (value: string): string => createHash('sha256').update(value).digest('hex')
  configuredSessionApplication().createSession({ sessionId: id, status: 'awaiting', proposal: 'nothing' })
  const rec = fromRaw({ session_id: id, governed: true, worktree_path: process.cwd(), branch: null,
    title: null, name: null, status: 'awaiting', proposal: 'nothing', merges: 0, note: null, sortkey: null,
    createdAt: 1, stopped: false, archived: false, harness: 'codex-headless', launch_cmd: 'codex',
    create_request_id: sha(requestKey), create_payload_hash: sha(JSON.stringify({ prompt, parent: null, launcher: null, structuredExecution: policy })) })
  rec.structuredExecution = { ...policy, state: 'completed', threadId: 'thread-exact', turnId: 'turn-exact', output, resultDigest: sha(JSON.stringify(output)) }
  rec.harnessSessionId = 'thread-exact'; writeRecord(rec)
  const request = { root: process.cwd(), prompt, schema, requestKey, inputDigest: policy.inputDigest, purpose: policy.purpose, timeoutMs: policy.timeoutMs }
  const creationTimer = t.mock.method(globalThis, 'setTimeout')
  const first = await runStructuredSession(request)
  assert.equal(creationTimer.mock.calls[0]?.arguments[1], deadline.expectedMs, 'the real create transaction must use the configured deadline within the caller budget')
  assert.deepEqual(await runStructuredSession(request), first)
  assert.equal(first.sessionId, id)
  assert.equal(readRecord(id)?.structuredExecution?.policy, 'codex-read-only-v1')
  await assert.rejects(runStructuredSession({ ...request, schema: { type: 'object', properties: {} } }), (error: unknown) => error instanceof StructuredSessionError && error.code === 'key_reused')
  writeRecord({ ...rec, structuredExecution: { ...rec.structuredExecution, inputDigest: 'old-input' } })
  await assert.rejects(runStructuredSession(request), (error: unknown) => error instanceof StructuredSessionError && error.code === 'stale_result' && error.sessionId === id && error.threadId === 'thread-exact' && error.turnId === 'turn-exact')
  writeRecord({ ...rec, structuredExecution: { ...rec.structuredExecution, resultDigest: 'corrupt-result' } })
  await assert.rejects(runStructuredSession(request), (error: unknown) => error instanceof StructuredSessionError && error.code === 'stale_result')
  const publicAttempt = await sessionCreateRequest({ prompt: 'input', structuredExecution: policy })
  assert.equal(publicAttempt.status, 400)
})

test('structured cancellation settles an exactly bound dead generation without reclaim or native RPC', { skip: process.platform === 'win32' }, async () => {
  const { runtimeRoot, sessionArtifactPath } = await import('@spexcode/spec-core')
  const { fromRaw, writeRecord, readRecord } = await import('./session-record.js')
  const { configuredSessionApplication } = await import('./session-application.js')
  const { cancelStructuredSession } = await import('./session-structured.js')
  const { legacyCodexGenerationEndpoint } = await import('./codex-runtime-generations.js')
  const { spawnDetachedRuntime } = await import('./runtime-ownership.js')
  const root = join(runtimeRoot(), 'structured-read-only-v1', 'control'), endpoint = legacyCodexGenerationEndpoint(root)
  mkdirSync(root, { recursive: true })
  const identity = spawnDetachedRuntime({ cwd: root, logFile: endpoint.logFile, pidFile: endpoint.pidFile, receiptFile: endpoint.receiptFile, command: process.execPath, args: ['-e', 'setInterval(() => {}, 1000)'] })
  const id = `structured-generation-gone-${process.pid}`, threadId = 'exact-rejected-first-thread'
  const ledger = { version: 3, revision: 1, current: endpoint.id, pending: null, generations: { [endpoint.id]: { state: 'current', endpoint } }, bindings: { [id]: { generationId: endpoint.id, threadId } } }
  const ledgerPath = join(root, 'codex-app-server-generations.json')
  const writeLedger = () => writeFileSync(ledgerPath, JSON.stringify(ledger))
  const receipt = readFileSync(endpoint.receiptFile, 'utf8')
  try {
    configuredSessionApplication().createSession({ sessionId: id, status: 'error' })
    const rec = fromRaw({ session_id: id, governed: true, worktree_path: process.cwd(), branch: null, title: null, name: null, status: 'error', proposal: null, merges: 0, note: null, sortkey: null, createdAt: 1, stopped: false, archived: false, harness: 'codex-headless', launch_cmd: 'codex', harness_session_id: threadId })
    rec.structuredExecution = execution({ state: 'failed', threadId, turnStartRequested: true, error: 'first turn refused' })
    writeRecord(rec); writeLedger()
    const launch = sessionArtifactPath(id, 'launch'); mkdirSync(join(launch, '..'), { recursive: true }); writeFileSync(launch, 'pinned prompt')
    const live = await cancelStructuredSession(id)
    assert.equal(live.nativeStopped, false, 'live PID with missing socket stays pending')
    ledger.generations[endpoint.id].state = 'reclaimed'; writeLedger()
    assert.equal((await cancelStructuredSession(id)).nativeStopped, false, 'a reclaimed marker cannot release a live native generation')
    ledger.generations[endpoint.id].state = 'current'; writeLedger()
    ledger.bindings[id].threadId = 'wrong-thread'; writeLedger()
    assert.equal((await cancelStructuredSession(id)).nativeStopped, false, 'mismatched exact binding stays pending')
    ledger.bindings[id].threadId = threadId; writeLedger()
    process.kill(-identity.pid, 'SIGTERM')
    for (let attempt = 0; attempt < 100 && processStartToken(identity.pid); attempt++) await new Promise(resolve => setTimeout(resolve, 20))
    const wrong = JSON.parse(receipt) as Record<string, unknown>; wrong.processGroupId = identity.pid + 1
    writeFileSync(endpoint.receiptFile, JSON.stringify(wrong))
    assert.equal((await cancelStructuredSession(id)).nativeStopped, false, 'wrong receipt does not release capacity')
    rmSync(endpoint.receiptFile)
    assert.equal((await cancelStructuredSession(id)).nativeStopped, false, 'missing receipt leaves native stop unproven')
    writeFileSync(endpoint.receiptFile, receipt)
    const before = readFileSync(ledgerPath, 'utf8'), stopped = await cancelStructuredSession(id)
    assert.equal(stopped.nativeStopped, true)
    assert.equal(stopped.nativeStatus, 'generationGone')
    assert.equal(stopped.acknowledged, false, 'no native interrupt acknowledgement was invented')
    assert.equal(stopped.threadId, threadId); assert.equal(stopped.turnId, undefined)
    assert.equal(readRecord(id)?.structuredExecution?.state, 'cancelled')
    assert.equal(readFileSync(ledgerPath, 'utf8'), before, 'settlement neither reclaims nor rebinds the generation')
  } finally {
    if (processStartToken(identity.pid) === identity.startToken) process.kill(-identity.pid, 'SIGTERM')
    rmSync(root, { recursive: true, force: true })
  }
})


test('structured observer ownership distinguishes live, released, replaced and unproven identities', () => {
  const startToken = processStartToken(process.pid)!
  assert.ok(startToken)
  assert.equal(structuredObserverState(execution({ state: 'running', observer: { pid: process.pid, startToken } })), 'live')
  assert.equal(structuredObserverState(execution({ state: 'running', observer: null })), 'gone')
  assert.equal(structuredObserverState(execution({ state: 'running', observer: { pid: process.pid, startToken: 'previous-process-start' } })), 'gone')
  assert.equal(structuredObserverState(execution({ state: 'running' })), 'unproven')
  assert.equal(structuredObserverState(execution({ state: 'running', observer: { pid: process.pid, startToken: '' } })), 'unproven')
})

test('structured recovery settles a Claude API report without confirmed upstream quota as an ordinary failure', { skip: process.platform === 'win32' }, async t => {
  const { configuredSessionApplication } = await import('./session-application.js')
  const { fromRaw, readRecord, writeRecord } = await import('./session-record.js')
  const { cancelStructuredSession } = await import('./session-structured.js')
  const { spawnDetachedRuntime } = await import('./runtime-ownership.js')
  const { sampleNativeWorktreeProcesses } = await import('./native-worktree-runtime.js')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'spex-claude-api-quota-recovery-')))
  const bridge = join(root, 'manager'), receiptFile = join(root, 'process.json'), trace = join(root, 'settlement.json')
  const processBoundary = { root, workspace: root, receiptFile }
  await sampleNativeWorktreeProcesses(processBoundary)
  const child = spawnDetachedRuntime({ cwd: root, logFile: join(root, 'child.log'), pidFile: join(root, 'pid'), receiptFile,
    command: process.execPath, args: ['-e', 'setInterval(() => {}, 1000)'] })
  t.after(() => {
    if (processStartToken(child.pid) === child.startToken) process.kill(-child.pid, 'SIGTERM')
    rmSync(root, { recursive: true, force: true })
  })
  await sampleNativeWorktreeProcesses({ ...processBoundary, pid: child.pid })
  writeFileSync(bridge, `#!${process.execPath}
const fs = require('node:fs')
fs.writeFileSync(${JSON.stringify(trace)}, fs.readFileSync(0))
console.log(JSON.stringify({ ok: true, value: { outcome: 'stopped' } }))
`, { mode: 0o700 })
  for (const [key, value] of Object.entries({ SPEX_LLM_MANAGER_CONFIG: join(root, 'manager.json'), SPEX_LLM_MANAGER_PYTHON: bridge })) {
    const original = process.env[key]
    process.env[key] = value
    t.after(() => { if (original === undefined) delete process.env[key]; else process.env[key] = original })
  }
  const id = `claude-api-quota-settlement-${process.pid}`
  const route = { routeId: 'a'.repeat(64), vendor: 'claude', kind: 'anthropic-messages', model: 'fixture' } as const
  const worktree = { mode: 'read', baseCommit: 'a'.repeat(40), tree: 'b'.repeat(40) } as const
  const policy = structuredExecutionPolicy(execution({ model: managedModel(route), worktree, nativeConfiguration: 'cli-config-v1' }))
  const native = { version: 2 as const, root, sessionId: 'original-claude-session', userUuid: 'original-user-turn', pid: child.pid, receiptFile }
  const policyDigest = createHash('sha256').update(JSON.stringify(policy)).digest('hex')
  writeFileSync(join(root, 'plan.json'), JSON.stringify({ ...native, workspace: root, policyDigest }))
  configuredSessionApplication().createSession({ sessionId: id, status: 'error' })
  const rec = fromRaw({ session_id: id, governed: true, worktree_path: root, branch: null, title: null, name: null,
    status: 'error', proposal: null, merges: 0, note: null, sortkey: null, createdAt: 1, stopped: false, archived: false,
    harness: 'claude-structured', launch_cmd: 'claude', harness_session_id: native.sessionId })
  const error = 'Claude original native turn reported HTTP 429'
  rec.structuredExecution = { ...policy, state: 'cancelling', threadId: native.sessionId, turnId: native.userUuid, claudeNative: native, error,
    cancellation: { reason: 'cancelled', requestedAt: Date.now(), nativeStopped: false, acknowledged: false, pendingManagerQuota: { routeId: route.routeId } } }
  writeRecord(rec)
  const result = await cancelStructuredSession(id, { wakeQueue: false })
  assert.equal(result.nativeStopped, true, result.error)
  assert.equal(result.state, 'failed')
  const settled = readRecord(id)?.structuredExecution
  assert.equal(settled?.error, error)
  assert.equal(settled?.errorCode, undefined)
  assert.equal(settled?.cancellation?.pendingManagerQuota, undefined)
  assert.deepEqual(JSON.parse(readFileSync(trace, 'utf8')), { action: 'settle', route, sessionId: id, outcome: 'quota' })
})

for (const quotaStatus of [402, undefined] as const) test(`structured recovery settles the original managed Grok HTTP ${quotaStatus ?? 429} after a lost settlement response`, async t => {
  const { configuredSessionApplication } = await import('./session-application.js')
  const { sessionArtifactPath } = await import('@spexcode/spec-core')
  const { fromRaw, readRecord, writeRecord } = await import('./session-record.js')
  const { cancelStructuredSession, executeQueuedStructuredSession } = await import('./session-structured.js')
  const { assertGrokUnpublishedExitSource } = await import('./grok-structured.js')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'spex-grok-quota-recovery-')))
  const cli = join(root, 'grok'), bridge = join(root, 'manager'), workspace = join(root, 'repo'), trace = join(root, 'settlements')
  const runtime = fileURLToPath(new URL('../llm-manager/native-runtime.mjs', import.meta.url))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const billing = { message: 'API error (status 402 Payment Required): Grok Build usage balance exhausted', http_status: 402 }
  const providerError = quotaStatus === 402 ? `Error: Internal error: ${JSON.stringify(billing, null, 2)}\n` : 'HTTP 429: rate limited\n'
  writeFileSync(cli, `#!${process.execPath}
const args = process.argv.slice(2)
if (args[0] === '--version') console.log('grok 1.0.77 (fixture) [stable]')
else if (args[0] === '--help') console.log('Options: --output-format <FORMAT>')
else if (!args.includes('--help')) {
  require('node:fs').appendFileSync(${JSON.stringify(join(root, 'dispatches'))}, 'started\\n')
  process.stderr.write(${JSON.stringify(providerError)}, () => process.exit(1))
}
`, { mode: 0o700 })
  writeFileSync(bridge, `#!${process.execPath}
const fs = require('node:fs')
if (process.argv[3] === '-m') {
  console.log(JSON.stringify({ version: 1, path: ${JSON.stringify(runtime)} }))
} else {
  const request = JSON.parse(fs.readFileSync(0, 'utf8'))
  if (request.action === 'settle') {
    const trace = ${JSON.stringify(trace)}
    const retransmission = fs.existsSync(trace)
    fs.appendFileSync(trace, JSON.stringify(request) + '\\n')
    if (!retransmission) process.exit(1)
  }
  console.log(JSON.stringify({ ok: true, value: { outcome: request.outcome } }))
}
`, { mode: 0o700 })
  const env = { PATH: `${root}:/usr/bin:/bin:/usr/sbin:/sbin`, SPEX_LLM_MANAGER_CONFIG: join(root, 'manager.json'), SPEX_LLM_MANAGER_PYTHON: bridge }
  for (const [key, value] of Object.entries(env)) {
    const original = process.env[key]
    process.env[key] = value
    t.after(() => { if (original === undefined) delete process.env[key]; else process.env[key] = original })
  }
  mkdirSync(workspace)
  const git = (...args: string[]): string => execFileSync('git', ['-C', workspace, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  git('init', '-q'); git('-c', 'user.name=quota-fixture', '-c', 'user.email=quota-fixture@example.invalid', 'commit', '--allow-empty', '-qm', 'fixture')
  const id = `grok-quota-settlement-${quotaStatus ?? 429}-${process.pid}`
  const route = { routeId: '4'.repeat(64), vendor: 'grok', kind: 'cli', model: 'default' } as const
  const worktree = { mode: 'read', baseCommit: git('rev-parse', 'HEAD'), tree: git('rev-parse', 'HEAD^{tree}') } as const
  configuredSessionApplication().createSession({ sessionId: id, status: 'queued' })
  const rec = fromRaw({ session_id: id, governed: true, worktree_path: workspace, branch: null, title: null, name: null, status: 'queued', proposal: null, merges: 0, note: null, sortkey: null, createdAt: 1, stopped: false, archived: false, harness: 'grok-structured', launch_cmd: 'grok' })
  rec.structuredExecution = structuredExecutionPolicy(execution({ purpose: 'elaboration_review', model: managedModel(route), worktree, timeoutMs: null, nativeConfiguration: 'cli-config-v1' }))
  writeRecord(rec)
  const launch = sessionArtifactPath(id, 'launch')
  mkdirSync(join(launch, '..'), { recursive: true }); writeFileSync(launch, 'pinned quota fixture prompt')
  const requests = (): unknown[] => readFileSync(trace, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  const expected = { action: 'settle', route, sessionId: id, outcome: 'quota', ...(quotaStatus === undefined ? {} : { quotaStatus }) }
  assert.equal(await executeQueuedStructuredSession(id), 'cancelling')
  assert.deepEqual(requests(), [expected])
  const interrupted = readRecord(id)!.structuredExecution!
  assert.match(interrupted.error!, /quota|balance/iu)
  assert.equal(interrupted.cancellation?.nativeStopped, false)
  const receiptPath = interrupted.grokNative!.receiptFile!
  const receipt = readFileSync(receiptPath)
  rmSync(receiptPath)
  assert.equal((await cancelStructuredSession(id, { wakeQueue: false })).nativeStopped, false)
  assert.deepEqual(requests(), [expected], 'missing original process receipt cannot settle the Manager reservation')
  writeFileSync(receiptPath, receipt)
  const recovered = await cancelStructuredSession(id, { wakeQueue: false })
  assert.deepEqual(requests(), [expected, expected])
  assert.equal(recovered.nativeStopped, true)
  assert.equal(recovered.state, 'failed')
  const failure = readRecord(id)!.structuredExecution!
  assert.equal(failure.errorCode, 'provider_quota_exhausted')
  assert.equal(failure.error, interrupted.error)
  assert.equal(failure.grokNative?.sessionId, interrupted.grokNative?.sessionId)
  assert.equal(failure.output, undefined)
  assert.equal(failure.resultWorktree, undefined)
  assertGrokUnpublishedExitSource(id, 'pinned quota fixture prompt', failure, workspace, 'elaboration_review', 'quota')
  const cancellation = join(failure.grokNative!.root, 'cancel.json')
  const cancellationBytes = readFileSync(cancellation)
  rmSync(cancellation)
  assert.throws(() => assertGrokUnpublishedExitSource(id, 'pinned quota fixture prompt', failure, workspace, 'elaboration_review', 'quota'), { code: 'stale_result' })
  writeFileSync(cancellation, cancellationBytes)
  assert.equal(await executeQueuedStructuredSession(id), 'failed')
  assert.deepEqual(await cancelStructuredSession(id, { wakeQueue: false }), recovered)
  assert.deepEqual(requests(), [expected, expected])
  assert.equal(readFileSync(join(root, 'dispatches'), 'utf8'), 'started\n')

  const cancelledId = `${id}-user-cancelled`
  configuredSessionApplication().createSession({ sessionId: cancelledId, status: 'queued' })
  writeRecord({ ...rec, session: cancelledId })
  const cancelled = await cancelStructuredSession(cancelledId, { wakeQueue: false })
  assert.equal(cancelled.state, 'cancelled')
  assert.equal(readRecord(cancelledId)?.structuredExecution?.errorCode, undefined)
  assert.deepEqual(requests(), [expected, expected, { action: 'settle', route, sessionId: cancelledId, outcome: 'stopped' }])
})

for (const scenario of ['confirmed', 'transport', 'invalid-response', 'native-identity'] as const) test(`structured managed reservation rejection requires exact absence of native startup (${scenario})`, async t => {
  const { sessionArtifactPath } = await import('@spexcode/spec-core')
  const { configuredSessionApplication } = await import('./session-application.js')
  const { fromRaw, readRecord, writeRecord } = await import('./session-record.js')
  const { cancelStructuredSession, executeQueuedStructuredSession } = await import('./session-structured.js')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'spex-managed-reservation-rejection-')))
  const trace = join(root, 'bridge.ndjson')
  const bridge = join(root, 'manager')
  const runtime = fileURLToPath(new URL('../llm-manager/native-runtime.mjs', import.meta.url))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(bridge, `#!${process.execPath}
const fs = require('node:fs')
if (process.argv[3] === '-m') console.log(JSON.stringify({ version: 1, path: ${JSON.stringify(runtime)} }))
else {
  const request = JSON.parse(fs.readFileSync(0, 'utf8'))
  fs.appendFileSync(${JSON.stringify(trace)}, JSON.stringify(request) + '\\n')
  if (request.action === 'reserve' && ${JSON.stringify(scenario)} === 'transport') process.exit(1)
  if (request.action === 'reserve' && ${JSON.stringify(scenario)} === 'invalid-response') return console.log('invalid bridge response')
  console.log(JSON.stringify(request.action === 'reserve'
    ? { ok: false, code: 'llm_manager_route_unavailable' }
    : { ok: true, value: { outcome: 'stopped' } }))
}
`, { mode: 0o700 })
  const env = { PATH: `${root}:/usr/bin:/bin:/usr/sbin:/sbin`, SPEX_LLM_MANAGER_CONFIG: join(root, 'manager.json'), SPEX_LLM_MANAGER_PYTHON: bridge }
  for (const [key, value] of Object.entries(env)) {
    const original = process.env[key]
    process.env[key] = value
    t.after(() => { if (original === undefined) delete process.env[key]; else process.env[key] = original })
  }
  const id = `structured-route-unavailable-${scenario}-${process.pid}`
  const route = { routeId: '5'.repeat(64), vendor: 'grok', kind: 'cli', model: 'default' } as const
  const worktree = { mode: 'edit', baseCommit: 'a'.repeat(40), tree: 'b'.repeat(40) } as const
  configuredSessionApplication().createSession({ sessionId: id, status: 'queued' })
  const rec = fromRaw({ session_id: id, governed: true, worktree_path: root, branch: null, title: null, name: null, status: 'queued', proposal: null, merges: 0, note: null, sortkey: null, createdAt: 1, stopped: false, archived: false, harness: 'grok-structured', launch_cmd: 'grok' })
  rec.structuredExecution = structuredExecutionPolicy(execution({ purpose: 'elaboration_generate', model: managedModel(route), worktree, timeoutMs: null, nativeConfiguration: 'cli-config-v1' }))
  if (scenario === 'native-identity') rec.structuredExecution.grokNative = { version: 1, root, sessionId: 'previous-grok-session' }
  writeRecord(rec)
  const launch = sessionArtifactPath(id, 'launch')
  mkdirSync(join(launch, '..'), { recursive: true }); writeFileSync(launch, 'original frozen prompt')
  assert.equal(await executeQueuedStructuredSession(id), scenario === 'confirmed' ? 'failed' : 'cancelling')
  const state = readRecord(id)!.structuredExecution!
  assert.equal(state.turnStartRequested, undefined)
  if (scenario === 'confirmed') {
    assert.equal(state.error, 'llm_manager_route_unavailable')
    assert.equal(state.errorCode, 'llm_manager_route_unavailable')
    assert.equal(state.grokNative, undefined)
    assert.equal(state.cancellation?.nativeStopped, true)
    assert.equal(state.cancellation?.nativeStatus, 'notStarted')
    assert.equal((await cancelStructuredSession(id, { wakeQueue: false })).state, 'failed')
  } else {
    assert.equal(state.errorCode, undefined)
    assert.equal(state.cancellation?.nativeStopped, false)
    assert.equal(state.grokNative?.sessionId, scenario === 'native-identity' ? 'previous-grok-session' : undefined)
  }
  assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n').map(line => JSON.parse(line)), [{ action: 'reserve', route, sessionId: id }])
})
