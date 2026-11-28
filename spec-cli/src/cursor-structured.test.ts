import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import childProcess, { execFileSync, type SpawnOptions } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { processStartToken } from '@spexcode/spec-core'
import { assertCursorRejectedFinalSource, cursorStructuredTurn, stopCursorStructuredTurn, type CursorStructuredExecution } from './cursor-structured.js'
import { managedModel } from './llm-manager-route.js'
import { NATIVE_PROCESS_OBSERVATION_LIMIT_MS, nativeWorktreePrompt, nativeWorktreeResult } from './native-worktree-runtime.js'
import { StructuredSessionError, structuredExecutionPolicy } from './session-structured-policy.js'

const schema = { type: 'object', properties: { marker: { type: 'string' } }, required: ['marker'], additionalProperties: false }
const finalText = '{"marker":"终态"}'
const limitNotice = '\n\nUpgrade your plan to continue\n'
const managedCursor = managedModel({ routeId: 'a'.repeat(64), vendor: 'cursor', model: 'default', kind: 'cli' })
const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex')
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T
type Scenario = 'edit' | 'edit-sticky' | 'external-exit' | 'read' | 'bad-json' | 'bad-schema' | 'duplicate-terminal' | 'wrong-id' | 'auth' | 'rpc-error' | 'usage-notice' | 'usage-notice-with-tool' | 'usage-notice-dirty' | 'usage-notice-json' | 'usage-notice-late-permission' | 'usage-notice-nontext' | 'cancel' | 'cancel-blocked' | 'read-wrong-mode' | 'read-mode-refused' | 'periodic'

function fixture(t: TestContext, scenario: Scenario, model = 'cursor:default', afterTerminal: ReadonlyArray<Record<string, unknown>> = []) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'spex-cursor-fixture-')))
  const bin = join(root, 'bin'), cli = join(bin, 'cursor-agent'), source = join(root, 'source'), workspace = join(root, 'workspace'), realm = join(root, 'realm')
  const originalPath = process.env.PATH
  process.env.PATH = [bin, '/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(delimiter)
  t.after(() => {
    if (originalPath === undefined) delete process.env.PATH
    else process.env.PATH = originalPath
    rmSync(root, { recursive: true, force: true })
  })
  mkdirSync(bin); mkdirSync(source)
  const git = (...args: string[]): string => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  git('init', '-q'); git('config', 'user.name', 'Cursor fixture'); git('config', 'user.email', 'cursor-fixture@example.invalid')
  writeFileSync(join(source, 'seed.txt'), 'immutable seed\n'); git('add', 'seed.txt'); git('commit', '-qm', 'seed')
  const worktree = { baseCommit: git('rev-parse', 'HEAD'), tree: git('rev-parse', 'HEAD^{tree}'), mode: scenario.startsWith('read') ? 'read' as const : 'edit' as const }
  git('worktree', 'add', '--detach', '-q', workspace, worktree.baseCommit)
  writeFileSync(cli, String.raw`#!${process.execPath}
const assert = require('node:assert/strict')
const { execFileSync, spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { existsSync, readFileSync, writeFileSync } = require('node:fs')
const { dirname, join } = require('node:path')
const { createInterface } = require('node:readline')
const args = process.argv.slice(2)
if (args[0] === '--version') { console.log('cursor-test-version/any.1'); process.exit(0) }
const scenario = ${JSON.stringify(scenario)}
const cwd = process.cwd()
const root = dirname(process.env.TMPDIR)
const sessionId = randomUUID()
const edit = !scenario.startsWith('read')
assert.deepEqual(args.slice(0, 5), ['--workspace', cwd, '--sandbox', 'enabled', '--trust'])
assert.equal(args.at(-1), 'acp')
if (!edit) assert.deepEqual(args.slice(5, 7), ['--mode', 'ask'])
let promptId, pendingPermission, releasePoll
let currentModeId = 'agent'
if (scenario === 'edit-sticky') {
  setInterval(() => {}, 1000)
  process.once('SIGTERM', () => process.exit(143))
}
if (scenario === 'cancel-blocked') {
  // Hold the cancellation response until the test releases it, even if a stop probe sends SIGTERM.
  process.on('SIGTERM', () => {})
}
const send = packet => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...packet }) + '\n')
const update = (sessionUpdate, update, session = sessionId) => send({ method: 'session/update', params: { sessionId: session, update: { sessionUpdate, ...update } } })
const text = (value, session) => update('agent_message_chunk', { content: { type: 'text', text: value } }, session)
const reply = (id, result) => send({ id, result })
const finish = () => {
  const value = scenario === 'bad-json' ? '\x60\x60\x60json\n{}\n\x60\x60\x60' : scenario === 'bad-schema' ? '{"marker":1}' : ${JSON.stringify(finalText)}
  text('PRE_TOOL_CANARY')
  update('tool_call', { rawInput: 'TOOL_INPUT_CANARY' })
  text('TOOL_MESSAGE_CANARY')
  update('tool_call_update', { rawOutput: 'TOOL_OUTPUT_CANARY' })
  update('agent_thought_chunk', { content: { type: 'text', text: 'THOUGHT_CANARY' } })
  text(value.slice(0, 8))
  text('FOREIGN_SESSION_CANARY', 'some-other-session')
  text(value.slice(8))
  if (scenario === 'edit') update('config_option_update', { configOptions: [{ category: 'model', type: 'select', currentValue: 'fixture-current-model' }] })
  reply(scenario === 'wrong-id' ? 'some-other-request' : promptId, { stopReason: 'end_turn' })
  for (const { update, ...envelope } of ${JSON.stringify(afterTerminal)})
    send({ method: 'session/update', params: { sessionId, update }, ...envelope })
  if (scenario === 'duplicate-terminal') reply(promptId, { stopReason: 'end_turn' })
  if (scenario === 'external-exit') setImmediate(() => process.exit(143))
}
const permission = (kind, path, expected, after) => {
  const id = 'permission-' + kind
  pendingPermission = { id, expected, after }
  send({ id, method: 'session/request_permission', params: {
    sessionId, toolCall: { kind, toolCallId: id, locations: [{ path }] },
    options: [{ kind: 'allow_once', optionId: 'fixture-allow' }, { kind: 'reject_once', optionId: 'fixture-reject' }],
  } })
}
createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', line => {
  const packet = JSON.parse(line)
  assert.equal(packet.jsonrpc, '2.0')
  if (packet.method === 'initialize') {
    assert.equal(packet.params.protocolVersion, 1)
    assert.deepEqual(packet.params.clientCapabilities, { fs: { readTextFile: false, writeTextFile: false }, terminal: false })
    reply(packet.id, { protocolVersion: 1, authMethods: [{ id: 'cursor_login' }] })
  } else if (packet.method === 'session/new') {
    assert.deepEqual(packet.params, { cwd, mcpServers: [] })
    if (scenario === 'auth' || scenario === 'rpc-error') send({ id: packet.id, error: { code: -32000, message: scenario === 'auth' ? 'Authentication required.' : 'PRIVATE_RPC_ERROR_CANARY' } })
    else reply(packet.id, { sessionId, modes: { currentModeId, availableModes: [{ id: 'agent' }, ...(scenario === 'read-wrong-mode' ? [] : [{ id: 'ask' }])] }, models: scenario === 'edit' ? { currentModelId: 'fixture-initial-model' } : undefined })
  } else if (packet.method === 'session/set_mode') {
    assert.equal(edit, false)
    assert.deepEqual(packet.params, { sessionId, modeId: 'ask' })
    if (scenario === 'read-mode-refused') send({ id: packet.id, error: { code: -32602, message: 'mode refused' } })
    else {
      currentModeId = 'ask'
      reply(packet.id, {})
    }
  } else if (packet.method === 'session/prompt') {
    assert.equal(packet.params.sessionId, sessionId)
    assert.equal(promptId, undefined)
    assert.equal(currentModeId, edit ? 'agent' : 'ask')
    promptId = packet.id
    let descendant
    if (scenario === 'cancel') {
      const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { cwd: dirname(dirname(root)), detached: true, stdio: 'ignore' })
      descendant = child.pid
      child.unref()
    }
    writeFileSync(join(root, 'fixture-started.json'), JSON.stringify({ args, promptId, sessionId, descendant, prompt: packet.params.prompt }), { flag: 'wx' })
    if (scenario === 'cancel' || scenario === 'cancel-blocked') return
    if (scenario.startsWith('usage-notice')) {
      if (scenario === 'usage-notice-with-tool') update('tool_call', { rawInput: 'fixture tool' })
      if (scenario === 'usage-notice-dirty') writeFileSync(join(cwd, 'draft.json'), '{}')
      if (scenario === 'usage-notice-nontext') update('agent_message_chunk', { content: { type: 'image', data: 'YQ==', mimeType: 'image/png' } })
      const notice = scenario === 'usage-notice-json' ? JSON.stringify({ marker: ${JSON.stringify(limitNotice)} }) : ${JSON.stringify(limitNotice)}
      text(notice.slice(0, 8))
      text(notice.slice(8))
      reply(promptId, { stopReason: 'end_turn' })
      if (scenario === 'usage-notice-late-permission')
        send({ method: 'session/request_permission', id: 'post-terminal-permission', params: { sessionId } })
      return
    }
    if (scenario === 'periodic') {
      releasePoll = setInterval(() => {
        if (!existsSync(join(root, 'fixture-release'))) return
        clearInterval(releasePoll)
        finish()
      }, 15)
      return
    }
    if (scenario === 'read') {
      assert.equal(readFileSync(join(cwd, 'seed.txt'), 'utf8'), 'immutable seed\n')
      permission('edit', join(cwd, 'seed.txt'), 'fixture-reject', () => permission('read', join(cwd, 'seed.txt'), 'fixture-allow', finish))
    } else if (['edit', 'edit-sticky', 'bad-json', 'bad-schema'].includes(scenario)) {
      permission('edit', join(cwd, 'draft.json'), 'fixture-allow', () => permission('execute', cwd, 'fixture-reject', () => {
        writeFileSync(join(cwd, 'draft.json'), ${JSON.stringify(finalText)})
        for (const command of [['add', 'draft.json'], ['commit', '-qm', 'fixture native draft']])
          execFileSync('git', command, { stdio: 'ignore' })
        finish()
      }))
    } else finish()
  } else if (packet.method === 'session/cancel') {
    assert.deepEqual(packet.params, { sessionId })
    assert.equal(packet.id, undefined)
    assert(promptId)
    writeFileSync(join(root, 'fixture-cancel.json'), JSON.stringify({ sessionId, promptId }), { flag: 'wx' })
    if (scenario === 'cancel' || scenario === 'periodic') {
      clearInterval(releasePoll)
      reply(promptId, { stopReason: 'cancelled' })
    }
    if (scenario === 'cancel-blocked') {
      const wait = setInterval(() => {
        if (!existsSync(join(root, 'fixture-release'))) return
        clearInterval(wait)
        reply(promptId, { stopReason: 'cancelled' })
      }, 15)
    }
  } else if (packet.id === 'post-terminal-permission') {
    assert.equal(packet.result.outcome.outcome, 'cancelled')
  } else if (pendingPermission && packet.id === pendingPermission.id) {
    const { expected, after } = pendingPermission
    pendingPermission = undefined
    assert.deepEqual(packet.result, { outcome: { outcome: 'selected', optionId: expected } })
    after()
  } else assert.fail('unexpected message')
})
`, { mode: 0o700 })

  const prompt = nativeWorktreePrompt('保留原始输入\n\n第二行 \t ', worktree)
  const dispatch = (id: string) => {
    const sessionRoot = join(realm, id)
    let state: CursorStructuredExecution = { ...structuredExecutionPolicy({ schema, model, nativeConfiguration: 'cli-config-v1', inputDigest: 'fixed-input', purpose: 'cursor-fixture', timeoutMs: null, worktree }), state: 'running' }
    const update = (change: Partial<CursorStructuredExecution>): void => { state = { ...state, ...change } }
    const callbacks: Parameters<typeof cursorStructuredTurn>[4] = {
      onNative: async cursorNative => update({ cursorNative }), onThread: async threadId => update({ threadId }),
      onTurn: async turnId => update({ turnId }), onTurnStarting: async () => update({ turnStartRequested: true }),
    }
    const run = (execution = state, nextCallbacks = callbacks, input = prompt, cwd = workspace) => cursorStructuredTurn(realm, id, input, execution, nextCallbacks, cwd)
    return { run, callbacks, state: () => state, update, sessionRoot, started: join(sessionRoot, 'fixture-started.json') }
  }
  return { ...dispatch('dispatch'), dispatch, git, cli, workspace, worktree, prompt }
}

const denyDispatch = async (): Promise<never> => assert.fail('original dispatch must not run a second time')
const replayCallbacks = { onNative: denyDispatch, onThread: denyDispatch, onTurn: denyDispatch, onTurnStarting: denyDispatch }

async function until(check: () => boolean): Promise<void> {
  const deadline = performance.now() + 5_000
  while (!check() && performance.now() < deadline) await delay(25)
  assert(check(), 'isolated ACP fixture did not reach the expected phase')
}

type Probe = { script: string; args?: string[] }
const failingProbe: Probe = { script: 'exit 2' }

function censusProbes(t: TestContext, f: ReturnType<typeof fixture>, script: (ordinal: number) => Probe | undefined, since = f.started) {
  const originalSpawn = childProcess.spawn
  let count = 0
  t.mock.method(childProcess, 'spawn', (file: string, args: string[], options: SpawnOptions) => {
    const replacement = file === '/bin/ps' && existsSync(since) ? script(++count) : undefined
    return replacement === undefined ? originalSpawn(file, args, options)
      : originalSpawn('/bin/sh', ['-c', replacement.script, 'cursor-fixture-probe', ...(replacement.args ?? [])], options)
  })
  syncBuiltinESMExports()
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports() })
  return () => count
}

for (const failedProbe of [1, 2]) test(`Cursor settles a proven stopped gate after initial census probe ${failedProbe}`, { timeout: 10_000 }, async t => {
  const f = fixture(t, 'read'), launchFile = join(f.sessionRoot, 'launch.json'), release = join(f.sessionRoot, 'fixture-probe-release')
  const heldFailure = { script: 'while [ ! -f "$1" ]; do /bin/sleep .025; done; exit 2', args: [release] }
  const probes = censusProbes(t, f, ordinal => ordinal === failedProbe ? heldFailure : undefined, launchFile)
  let reserved: CursorStructuredExecution | undefined
  const callbacks = { ...f.callbacks, onTurnStarting: async () => { await f.callbacks.onTurnStarting!(); reserved = f.state() } }
  const flight = f.run(f.state(), callbacks).then(result => ({ result }), error => ({ error }))
  let originalLaunch: string, pid: number
  try {
    await until(() => probes() >= failedProbe)
    assert(reserved && !reserved.cursorNative?.pid && reserved.turnStartRequested)
    originalLaunch = readFileSync(launchFile, 'utf8')
    pid = (JSON.parse(originalLaunch) as { pid: number }).pid
    assert.equal((await stopCursorStructuredTurn({ ...reserved, state: 'cancelling' }, 500)).nativeStopped, false)
    assert.notEqual(processStartToken(pid), null, 'unpublished raw binding must not authorize signaling a live process')
  } finally { writeFileSync(release, ''); await flight }
  const outcome = await flight
  assert('error' in outcome && outcome.error instanceof StructuredSessionError)
  assert.equal(existsSync(f.started), false)
  assert.equal(existsSync(join(f.sessionRoot, 'request.json')), false)
  assert.equal(processStartToken(pid), null)
  const cold = { ...reserved!, state: 'cancelling' as const }
  chmodSync(launchFile, 0o600)
  writeFileSync(launchFile, JSON.stringify({ ...JSON.parse(originalLaunch), receiptDigest: '0'.repeat(64) }))
  assert.equal((await stopCursorStructuredTurn(cold)).nativeStopped, false)
  writeFileSync(launchFile, originalLaunch)
  chmodSync(launchFile, 0o400)
  const ownership = join(f.sessionRoot, 'owned-processes.json'), observedLeader = readFileSync(ownership)
  assert.equal((JSON.parse(observedLeader.toString()) as unknown[]).length, failedProbe - 1)
  writeFileSync(ownership, '{}')
  assert.equal((await stopCursorStructuredTurn(cold)).nativeStopped, false)
  writeFileSync(ownership, observedLeader)
  assert.equal((await stopCursorStructuredTurn({ ...cold, cursorNative: { ...cold.cursorNative!, pid } })).nativeStopped, false)
  assert.deepEqual(await stopCursorStructuredTurn(cold), { nativeStopped: true, acknowledged: false, nativeStatus: 'stopped' })
  assert.deepEqual(readFileSync(ownership), observedLeader)
  assert.equal(cold.cursorNative?.pid, undefined)
  const lastStop = readFileSync(join(f.sessionRoot, 'process-stop-observations.jsonl'), 'utf8').trimEnd().split('\n').at(-1)!
  assert.equal((JSON.parse(lastStop) as { nativeStopped: boolean }).nativeStopped, true)
  assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
  assert.equal(outcome.error.code, 'failed')
})

test('Cursor recovers one transient census fault without replacing the original live prompt', { timeout: 10_000 }, async t => {
  const f = fixture(t, 'periodic'), cancel = join(f.sessionRoot, 'fixture-cancel.json')
  const association = join(f.sessionRoot, 'task-related-processes.json')
  const probes = censusProbes(t, f, ordinal => ordinal === 1 ? failingProbe : undefined)
  const flight = f.run().then(result => ({ result }), error => ({ error }))
  try {
    await until(() => existsSync(f.started))
    const baseline = statSync(association).mtimeMs
    await until(() => probes() >= 2 && statSync(association).mtimeMs > baseline || existsSync(cancel))
  } finally {
    writeFileSync(join(f.sessionRoot, 'fixture-release'), '')
    await flight
  }
  const outcome = await flight
  const latest = readFileSync(join(f.sessionRoot, 'process-stop-observations.jsonl'), 'utf8').trimEnd().split('\n').at(-1)!
  assert.equal((JSON.parse(latest) as { nativeStopped: boolean }).nativeStopped, true)
  if ('error' in outcome) throw outcome.error
  const invocation = readJson<{ sessionId: string; promptId: string }>(f.started)
  assert.deepEqual(outcome.result, { threadId: invocation.sessionId, turnId: invocation.promptId, text: finalText })
  assert.equal(existsSync(cancel), false)
  assert.deepEqual(await f.run(f.state(), replayCallbacks), outcome.result)
})

test('Cursor retries a transient census fault after the original terminal and exact child exit', { timeout: 10_000 }, async t => {
  const f = fixture(t, 'periodic'), release = join(f.sessionRoot, 'fixture-release')
  let stopFaults = 0
  censusProbes(t, f, () => {
    const pid = f.state().cursorNative?.pid
    if (pid && existsSync(release) && processStartToken(pid) === null && stopFaults++ === 0) return failingProbe
    return undefined
  })
  const flight = f.run().then(result => ({ result }), error => ({ error }))
  try { await until(() => existsSync(f.started)) }
  finally { writeFileSync(release, ''); await flight }
  const outcome = await flight
  assert(stopFaults >= 2)
  if ('error' in outcome) throw outcome.error
  assert.deepEqual(outcome.result, { threadId: f.state().cursorNative?.sessionId, turnId: f.state().cursorNative?.requestId, text: finalText })
  const latest = readFileSync(join(f.sessionRoot, 'process-stop-observations.jsonl'), 'utf8').trimEnd().split('\n').at(-1)!
  assert.equal((JSON.parse(latest) as { nativeStopped: boolean }).nativeStopped, true)
})

for (const exactStop of [true, false]) {
  test(`Cursor bounds sustained periodic faults and ${exactStop ? 'settles a proven stop as failure' : 'keeps an unproven stop pending'}`, { timeout: 10_000 }, async t => {
    const f = fixture(t, 'periodic'), cancel = join(f.sessionRoot, 'fixture-cancel.json')
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
    let stopProbes = 0, restoreProbes = false
    const probes = censusProbes(t, f, () => {
      if (!existsSync(cancel)) return failingProbe
      stopProbes++
      return exactStop || restoreProbes ? undefined : failingProbe
    })
    const flight = f.run().then(result => ({ result }), error => ({ error }))
    try {
      await until(() => probes() >= 2)
      assert.equal(existsSync(cancel), false)
      t.mock.timers.tick(NATIVE_PROCESS_OBSERVATION_LIMIT_MS + 1)
      await until(() => existsSync(cancel) && stopProbes > 0)
      if (!exactStop) t.mock.timers.tick(NATIVE_PROCESS_OBSERVATION_LIMIT_MS * 2)
      const outcome = await flight
      assert('error' in outcome && outcome.error instanceof StructuredSessionError)
      assert.equal(outcome.error.code, exactStop ? 'failed' : 'cancellation_pending')
      if (exactStop) {
        assert.equal(outcome.error.message, 'Cursor periodic native process observation did not recover')
        assert(outcome.error.cause instanceof StructuredSessionError)
        assert.equal(outcome.error.cause.code, 'cancellation_pending')
      } else assert.equal(existsSync(join(f.sessionRoot, 'process-stop-observations.jsonl')), false)
      assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
      restoreProbes = true
      assert.deepEqual(await stopCursorStructuredTurn(f.state()), { nativeStopped: true, acknowledged: false, nativeStatus: 'stopped' })
      await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'cancellation_pending' })
    } finally {
      writeFileSync(join(f.sessionRoot, 'fixture-release'), '')
      await flight
    }
  })
}

test('Cursor stops the original turn immediately after a non-transient census fault', { timeout: 10_000 }, async t => {
  const f = fixture(t, 'periodic'), cancel = join(f.sessionRoot, 'fixture-cancel.json')
  const fault = new Error('fixture non-transient spawn fault')
  let activeProbes = 0
  censusProbes(t, f, () => {
    if (!existsSync(cancel) && ++activeProbes === 1) throw fault
    return undefined
  })
  const outcome = await f.run().then(result => ({ result }), error => ({ error }))
  assert('error' in outcome && outcome.error instanceof StructuredSessionError)
  assert.equal(outcome.error.code, 'failed')
  assert.equal(outcome.error.cause, fault)
  assert.equal(activeProbes, 1)
  assert.equal((await stopCursorStructuredTurn(f.state())).nativeStopped, true)
  assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
})

for (const action of ['terminal', 'cancel'] as const) {
  test(`Cursor ${action} supersedes a late failed recovery probe for the same turn`, { timeout: 10_000 }, async t => {
    const f = fixture(t, 'periodic'), controller = new AbortController()
    const gate = join(f.sessionRoot, 'fixture-probe-release'), release = join(f.sessionRoot, 'fixture-release')
    const held: Probe = { script: 'while [ ! -f "$1" ]; do /bin/sleep .025; done; exit 2', args: [gate] }
    const probes = censusProbes(t, f, ordinal => ordinal === 1 ? failingProbe : ordinal === 2 ? held : undefined)
    const flight = f.run(f.state(), { ...f.callbacks, signal: controller.signal }).then(result => ({ result }), error => ({ error }))
    try {
      await until(() => probes() >= 2)
      if (action === 'terminal') writeFileSync(release, '')
      else controller.abort()
      await until(() => processStartToken(f.state().cursorNative!.pid!) === null)
      assert.equal(existsSync(join(f.sessionRoot, 'process-stop-observations.jsonl')), false)
    } finally {
      writeFileSync(release, '')
      writeFileSync(gate, '')
      await flight
    }
    const outcome = await flight
    if (action === 'terminal') {
      const invocation = readJson<{ sessionId: string; promptId: string }>(f.started)
      assert.deepEqual(outcome, { result: { threadId: invocation.sessionId, turnId: invocation.promptId, text: finalText } })
      assert.equal(existsSync(join(f.sessionRoot, 'fixture-cancel.json')), false)
    } else {
      assert('error' in outcome && outcome.error instanceof StructuredSessionError)
      assert.equal(outcome.error.code, 'cancelled')
      assert.equal((await stopCursorStructuredTurn(f.state())).acknowledged, true)
      assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
    }
  })
}

test('Cursor rejects an unavailable CLI version before reserving the original dispatch', async t => {
  const f = fixture(t, 'read')
  writeFileSync(f.cli, `#!${process.execPath}\nprocess.stdout.write('public-version-fixture'); process.exitCode = 1\n`)
  await assert.rejects(f.run(), { code: 'unsupported', message: 'Cursor CLI did not report a version' })
  assert.equal(existsSync(f.sessionRoot), false)
})

test('Cursor ACP binds native session, exact client request, reported model and real Git draft', async t => {
  const f = fixture(t, 'edit', 'cursor:opaque/vendor +preview ')
  const manager = join(dirname(f.cli), 'manager.mjs'), entry = join(dirname(f.cli), 'manager-entry')
  const bundled = new URL('../llm-manager/native-runtime.mjs', import.meta.url).href
  writeFileSync(manager, `export * from ${JSON.stringify(bundled)}
import { cursorReplay } from ${JSON.stringify(bundled)}
const { CursorAcpError, prepareCursorInvocation, connectCursorInvocation, cursorTerminalCompleted, cursorCloseMatches, cursorPromptQuotaFailure } = cursorReplay
export const loadNativeAdapter = vendor => {
  if (vendor !== 'cursor') throw new Error('unexpected adapter')
  return { CursorAcpError, prepareCursorInvocation, connectCursorInvocation, cursorTerminalCompleted, cursorCloseMatches, cursorPromptQuotaFailure }
}
`)
  writeFileSync(entry, `#!${process.execPath}
process.stdout.write(JSON.stringify({ version: 1, path: ${JSON.stringify(manager)} }))
`, { mode: 0o700 })
  const previousPython = process.env.SPEX_LLM_MANAGER_PYTHON, previousConfig = process.env.SPEX_LLM_MANAGER_CONFIG
  process.env.SPEX_LLM_MANAGER_PYTHON = entry
  process.env.SPEX_LLM_MANAGER_CONFIG = join(dirname(f.cli), 'config.json')
  t.after(() => {
    if (previousPython === undefined) delete process.env.SPEX_LLM_MANAGER_PYTHON
    else process.env.SPEX_LLM_MANAGER_PYTHON = previousPython
    if (previousConfig === undefined) delete process.env.SPEX_LLM_MANAGER_CONFIG
    else process.env.SPEX_LLM_MANAGER_CONFIG = previousConfig
  })
  const result = await f.run()
  const invocation = readJson<{ args: string[]; promptId: string; sessionId: string; prompt: unknown }>(f.started)
  assert.deepEqual(invocation.args, ['--workspace', f.workspace, '--sandbox', 'enabled', '--trust', '--model', 'opaque/vendor +preview ', 'acp'])
  assert.deepEqual(invocation.prompt, [{ type: 'text', text: `Return exactly one JSON value matching this JSON Schema, without prose or Markdown: ${JSON.stringify(schema)}\n\n${f.prompt}` }])
  assert.deepEqual(result, { threadId: invocation.sessionId, turnId: invocation.promptId, text: finalText })
  assert.equal(f.state().cursorNative?.sessionId, invocation.sessionId)
  assert.equal(f.state().cursorNative?.requestId, invocation.promptId)
  assert.equal(readJson<{ cliVersion: string }>(join(f.sessionRoot, 'plan.json')).cliVersion, 'cursor-test-version/any.1')
  assert.equal(readJson<{ reportedModel: string }>(join(f.sessionRoot, 'request.json')).reportedModel, 'fixture-initial-model')
  const output = readFileSync(join(f.sessionRoot, 'result.json'), 'utf8')
  assert.equal(JSON.parse(output).reportedModel, 'fixture-current-model')
  assert(!output.includes('CANARY'))
  const gitResult = nativeWorktreeResult(f.workspace, f.worktree)
  assert.notEqual(gitResult.headCommit, f.worktree.baseCommit)
  assert.equal(f.git('show', `${gitResult.headCommit}:draft.json`), finalText)
  assert.equal(f.git('rev-parse', 'HEAD'), f.worktree.baseCommit)

  f.update({ state: 'completed', output: JSON.parse(result.text), resultDigest: sha256(result.text), resultWorktree: gitResult })
  f.git('worktree', 'remove', f.workspace); renameSync(f.cli, f.cli + '.unavailable')
  assert.deepEqual(await f.run(f.state(), replayCallbacks), result)
  await assert.rejects(f.run(f.state(), replayCallbacks, f.prompt + '\n'), { code: 'stale_result' })
  await assert.rejects(f.run({ ...f.state(), schema: { type: 'number' } }, replayCallbacks), { code: 'stale_result' })
  await assert.rejects(f.run({ ...f.state(), threadId: 'other-thread' }, replayCallbacks), { code: 'stale_result' })
  await assert.rejects(f.run({ ...f.state(), turnId: 'other-request' }, replayCallbacks), { code: 'stale_result' })
  await assert.rejects(f.run(f.state(), replayCallbacks, f.prompt, f.workspace + '-wrong'), { code: 'stale_result' })
  rmSync(join(f.sessionRoot, 'process-stop-observations.jsonl'))
  await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'stale_result' })
})

test('Cursor read mode preserves the exact Git seed and two dispatches use independent ACP sessions', async t => {
  const f = fixture(t, 'read')
  const first = await f.run(), second = await f.dispatch('second').run()
  assert.notEqual(first.threadId, second.threadId)
  assert.notEqual(first.turnId, second.turnId)
  assert.equal(first.text, finalText)
  assert.equal(second.text, finalText)
  assert.deepEqual(readJson<{ args: string[] }>(f.started).args, ['--workspace', f.workspace, '--sandbox', 'enabled', '--trust', '--mode', 'ask', 'acp'])
  assert.equal(readJson<{ reportedModel?: string }>(join(f.sessionRoot, 'result.json')).reportedModel, undefined)
  const gitResult = nativeWorktreeResult(f.workspace, f.worktree)
  assert.equal(gitResult.headCommit, f.worktree.baseCommit)
  assert.equal(gitResult.tree, f.worktree.tree)
})

test('Cursor binds intentional shutdown of a persistent ACP server to the exact successful terminal', async t => {
  const f = fixture(t, 'edit-sticky')
  const result = await f.run()
  const closePath = join(f.sessionRoot, 'close.json')
  const close = readFileSync(closePath, 'utf8')
  const settlement = readJson<{ closeDigest: string; exit: unknown }>(join(f.sessionRoot, 'settlement.json'))
  assert.deepEqual(settlement.exit, { code: 143, signal: null })
  assert.equal(settlement.closeDigest, sha256(close))
  assert.equal(JSON.parse(close).signal, 'SIGTERM')
  assert.equal(existsSync(join(f.sessionRoot, 'cancel.json')), false)
  assert.deepEqual(await f.run(f.state(), replayCallbacks), result)
  rmSync(closePath)
  await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'stale_result' })
})

test('Cursor does not accept an external 143 exit with an otherwise valid terminal', async t => {
  const f = fixture(t, 'external-exit')
  await assert.rejects(f.run(), { code: 'failed', message: 'Cursor ACP prompt did not complete successfully' })
  assert.equal(existsSync(join(f.sessionRoot, 'close.json')), false)
  assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
})

const commandAdvertisement = {
  sessionUpdate: 'available_commands_update',
  availableCommands: [
    { name: 'review', description: 'COMMAND_METADATA_CANARY', input: { hint: 'Select a scope' } },
    { name: 'status', description: 'Show status', input: null },
    { name: 'verify', description: 'Verify changes' },
  ],
}

test('Cursor settles the original prompt despite late ACP command and session metadata notifications', async t => {
  const f = fixture(t, 'edit', 'cursor:fixture-model', [
    { update: commandAdvertisement },
    { update: { ...commandAdvertisement, availableCommands: [], _meta: { extension: true } } },
    { update: { sessionUpdate: 'session_info_update', title: 'SESSION_TITLE_CANARY' } },
  ])
  const result = await f.run()
  assert.deepEqual(result, { threadId: f.state().threadId, turnId: f.state().turnId, text: finalText })
  const output = readJson<{ text: string; reportedModel: string; stopReason: string }>(join(f.sessionRoot, 'result.json'))
  assert.equal(output.text, finalText)
  assert.equal(output.reportedModel, 'fixture-current-model')
  assert.equal(output.stopReason, 'end_turn')
  assert(existsSync(join(f.sessionRoot, 'settlement.json')))
  assert(!existsSync(join(f.sessionRoot, 'cancel.json')))
  assert.deepEqual(await stopCursorStructuredTurn(f.state()), { nativeStopped: true, acknowledged: false, nativeStatus: 'stopped' })
  assert.deepEqual(await f.run(f.state(), replayCallbacks), result)
})

for (const [label, update] of [
  ['assistant text', { update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'late text' } } }],
  ['tool', { update: { sessionUpdate: 'tool_call_update', toolCallId: 'late-call' } }],
  ['mode', { update: { sessionUpdate: 'current_mode_update', currentModeId: 'ask' } }],
  ['configuration', { update: { sessionUpdate: 'config_option_update', configOptions: [] } }],
  ['unknown', { update: { sessionUpdate: 'unknown_update' } }],
  ['malformed commands', { update: { ...commandAdvertisement, availableCommands: [{ name: 'invalid', input: { hint: 1 } }] } }],
  ['malformed session metadata', { update: { sessionUpdate: 'session_info_update', title: { text: 'untyped' } } }],
  ['malformed notification', { id: null, update: commandAdvertisement }],
] as const) {
  test(`Cursor rejects a late ACP ${label} update`, async t => {
    const f = fixture(t, 'edit', 'cursor:fixture-model', [update])
    await assert.rejects(f.run(), { code: 'cancellation_pending', message: 'Cursor ACP emitted session updates after its original prompt terminal' })
    assert(!existsSync(join(f.sessionRoot, 'result.json')))
    assert(!existsSync(join(f.sessionRoot, 'settlement.json')))
    assert.deepEqual(await stopCursorStructuredTurn(f.state()), { nativeStopped: true, acknowledged: false, nativeStatus: 'stopped' })
  })
}

for (const scenario of ['bad-json', 'bad-schema'] as const) {
  test(`Cursor ${scenario} leaves an authenticated rejected final and true Git draft for repair`, async t => {
    const f = fixture(t, scenario)
    await assert.rejects(f.run(), (error: unknown) => {
      assert(error instanceof StructuredSessionError)
      assert.equal(error.code, 'structured_output_format_invalid')
      assert.equal(error.threadId, f.state().threadId)
      assert.equal(error.turnId, f.state().turnId)
      assert(error.rejectedOutput)
      f.update({ state: 'failed', errorCode: error.code, rejectedOutput: error.rejectedOutput })
      return true
    })
    const stop = await stopCursorStructuredTurn(f.state())
    assert.deepEqual(stop, { nativeStopped: true, acknowledged: false, nativeStatus: 'stopped' })
    f.update({ cancellation: { ...stop, requestedAt: Date.now(), reason: 'cancelled' } })
    assertCursorRejectedFinalSource(f.prompt, f.state(), f.workspace)
    assert.notEqual(nativeWorktreeResult(f.workspace, f.worktree).headCommit, f.worktree.baseCommit)
    const outputPath = join(f.sessionRoot, 'result.json')
    const original = readJson<Record<string, unknown>>(outputPath)
    rmSync(outputPath)
    writeFileSync(outputPath, JSON.stringify({ ...original, text: finalText }))
    assert.throws(() => assertCursorRejectedFinalSource(f.prompt, f.state(), f.workspace), { code: 'stale_result' })
  })
}

test('Cursor settles a bare managed ACP usage notice as provider quota and retains the original terminal', async t => {
  const f = fixture(t, 'usage-notice', managedCursor)
  await assert.rejects(f.run(), { code: 'provider_quota_exhausted' })
  const request = readJson<{ sessionId: string; requestId: string }>(join(f.sessionRoot, 'request.json'))
  const terminal = readJson<{ text: string; stopReason: string }>(join(f.sessionRoot, 'result.json'))
  const receiptPath = join(f.sessionRoot, 'provider-quota.json')
  const receipt = readJson<Record<string, unknown>>(receiptPath)
  assert.equal(terminal.text, limitNotice)
  assert.equal(terminal.stopReason, 'end_turn')
  assert.deepEqual(receipt, { requestDigest: sha256(JSON.stringify(request)), sessionId: request.sessionId, requestId: request.requestId,
    evidence: 'usage_limit', source: 'acp_terminal', outputDigest: sha256(JSON.stringify(terminal)) })
  const settlementPath = join(f.sessionRoot, 'settlement.json')
  const { quotaDigest, ...oldSettlement } = readJson<Record<string, unknown>>(settlementPath)
  assert.equal(quotaDigest, sha256(JSON.stringify(receipt)))
  await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'provider_quota_exhausted' })
  await assert.rejects(f.run({ ...f.state(), state: 'completed' }, replayCallbacks), { code: 'stale_result' })
  rmSync(receiptPath)
  await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'stale_result' })
  writeFileSync(receiptPath, JSON.stringify(receipt))
  rmSync(settlementPath)
  writeFileSync(settlementPath, JSON.stringify(oldSettlement))
  await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'stale_result' })
  rmSync(receiptPath)
  await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'structured_output_format_invalid' })
})

test('Cursor keeps unmanaged notices, edited worktrees and mixed ACP activity as rejected output', async t => {
  for (const [scenario, model] of [['usage-notice', 'cursor:default'], ['usage-notice-with-tool', managedCursor], ['usage-notice-dirty', managedCursor], ['usage-notice-nontext', managedCursor]] as const) {
    await t.test(scenario, async t => {
      const f = fixture(t, scenario, model)
      await assert.rejects(f.run(), (error: unknown) => {
        assert(error instanceof StructuredSessionError)
        assert.equal(error.code, 'structured_output_format_invalid')
        assert.equal(error.rejectedOutput?.text, limitNotice)
        return true
      })
      assert.equal(existsSync(join(f.sessionRoot, 'provider-quota.json')), false)
    })
  }
})

test('Cursor preserves the native reply when the Git check for a usage notice fails', async t => {
  const f = fixture(t, 'usage-notice', managedCursor)
  writeFileSync(join(dirname(f.cli), 'git'), '#!/bin/sh\nif [ "$1" = "--no-optional-locks" ]; then exit 19; fi\nexec /usr/bin/git "$@"\n', { mode: 0o700 })
  await assert.rejects(f.run(), { status: 19 })
  assert.equal(readJson<{ text: string }>(join(f.sessionRoot, 'result.json')).text, limitNotice)
  assert.equal(existsSync(join(f.sessionRoot, 'provider-quota.json')), false)
})

test('Cursor accepts valid business JSON containing a usage notice as normal structured output', async t => {
  const f = fixture(t, 'usage-notice-json', managedCursor)
  assert.deepEqual(JSON.parse((await f.run()).text), { marker: limitNotice })
  assert.equal(existsSync(join(f.sessionRoot, 'provider-quota.json')), false)
})

test('Cursor does not treat a notice followed by a same-session permission request as quota', async t => {
  const f = fixture(t, 'usage-notice-late-permission', managedCursor)
  await assert.rejects(f.run(), (error: unknown) => {
    assert.notEqual((error as StructuredSessionError).code, 'provider_quota_exhausted')
    return true
  })
  assert.equal(existsSync(join(f.sessionRoot, 'provider-quota.json')), false)
})

for (const scenario of ['duplicate-terminal', 'wrong-id'] as const) {
  test(`Cursor rejects ${scenario} without dispatching a second prompt`, async t => {
    const f = fixture(t, scenario)
    await assert.rejects(f.run(), { code: 'cancellation_pending' })
    assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
    await assert.rejects(f.run(f.state(), replayCallbacks), { code: 'cancellation_pending' })
    assert.equal((await stopCursorStructuredTurn(f.state())).nativeStopped, true)
  })
}

test('Cursor sends ACP cancel and proves an owned descendant outside its process group and worktree stopped', { timeout: 10_000 }, async t => {
  const f = fixture(t, 'cancel')
  const controller = new AbortController()
  const rejected = assert.rejects(f.run(f.state(), { ...f.callbacks, signal: controller.signal }), { code: 'cancelled' })
  try {
    await until(() => existsSync(f.started))
    const invocation = readJson<{ sessionId: string; promptId: string; descendant: number }>(f.started)
    const descendantStart = processStartToken(invocation.descendant)
    assert(descendantStart)
    t.after(() => {
      if (processStartToken(invocation.descendant) === descendantStart) process.kill(-invocation.descendant, 'SIGTERM')
    })
    const owned = join(f.sessionRoot, 'owned-processes.json')
    await until(() => readJson<Array<{ pid: number }>>(owned).some(item => item.pid === invocation.descendant))
    assert(readJson<Array<{ pid: number; startToken: string }>>(owned).some(item => item.pid === invocation.descendant && item.startToken === descendantStart.replace(/\s+/g, ' ')))
    const native = f.state().cursorNative!
    const wrong = await stopCursorStructuredTurn({ ...f.state(), cursorNative: { ...native, pid: native.pid! + 1 } }, 100)
    assert.equal(wrong.nativeStopped, false)
    assert.equal(existsSync(join(f.sessionRoot, 'fixture-cancel.json')), false)
    controller.abort()
    await rejected
    assert.deepEqual(readJson(join(f.sessionRoot, 'fixture-cancel.json')), { sessionId: invocation.sessionId, promptId: invocation.promptId })
    assert.deepEqual(await stopCursorStructuredTurn(f.state()), { nativeStopped: true, acknowledged: true, nativeStatus: 'stopped' })
    assert.throws(() => process.kill(invocation.descendant, 0), { code: 'ESRCH' })
    assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
  } finally {
    controller.abort()
    await rejected
  }
})

test('Cursor refuses to settle a live prompt before matching cancellation and process stop', { timeout: 10_000 }, async t => {
  const f = fixture(t, 'cancel-blocked')
  const rejected = assert.rejects(f.run(), { code: 'cancelled' })
  const release = join(f.sessionRoot, 'fixture-release')
  try {
    await until(() => existsSync(f.started))
    const early = await stopCursorStructuredTurn({ ...f.state(), state: 'cancelling' }, 150)
    assert.equal(early.nativeStopped, false)
    assert.equal(early.acknowledged, false)
    await until(() => existsSync(join(f.sessionRoot, 'fixture-cancel.json')))
    assert.doesNotThrow(() => process.kill(f.state().cursorNative!.pid!, 0))
  } finally {
    writeFileSync(release, '')
    await rejected
  }
  assert.deepEqual(await stopCursorStructuredTurn(f.state()), { nativeStopped: true, acknowledged: true, nativeStatus: 'stopped' })
  assert.equal(existsSync(join(f.sessionRoot, 'settlement.json')), false)
})

test('Cursor stops before dispatch when cancelled while the prompt identity is being pinned', async t => {
  const f = fixture(t, 'edit')
  const controller = new AbortController()
  await assert.rejects(f.run(f.state(), { ...f.callbacks, signal: controller.signal, onTurn: async id => {
    await f.callbacks.onTurn(id)
    controller.abort()
  } }), { code: 'cancelled' })
  assert.equal(existsSync(f.started), false)
  assert.deepEqual(await stopCursorStructuredTurn(f.state()), { nativeStopped: true, acknowledged: false, nativeStatus: 'stopped' })
})

test('Cursor surfaces authentication requirement without raw RPC errors and refuses an unverified read mode', async t => {
  await t.test('authentication required', async t => {
    const f = fixture(t, 'auth')
    await assert.rejects(f.run(), { code: 'failed', message: 'Cursor CLI authentication is required' })
    assert.equal(existsSync(f.started), false)
    assert.equal((await stopCursorStructuredTurn(f.state())).nativeStopped, true)
  })
  await t.test('generic error code stays generic', async t => {
    const f = fixture(t, 'rpc-error')
    await assert.rejects(f.run(), { code: 'failed', message: 'Cursor ACP session could not be started' })
    assert.equal(existsSync(f.started), false)
    assert.equal((await stopCursorStructuredTurn(f.state())).nativeStopped, true)
  })
  await t.test('read mode mismatch', async t => {
    const f = fixture(t, 'read-wrong-mode')
    await assert.rejects(f.run(), { code: 'unsupported', message: 'Cursor ACP session does not advertise the ask mode' })
    assert.equal(existsSync(f.started), false)
    assert.equal((await stopCursorStructuredTurn(f.state())).nativeStopped, true)
  })
  await t.test('read mode switch refused', async t => {
    const f = fixture(t, 'read-mode-refused')
    await assert.rejects(f.run(), { code: 'failed', message: 'Cursor ACP session could not be started' })
    assert.equal(existsSync(f.started), false)
    assert.equal((await stopCursorStructuredTurn(f.state())).nativeStopped, true)
  })
})
