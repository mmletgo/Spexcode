import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { buildContractGraph, CONTRACT_COLUMNS, parseContract, parseFrontmatter, parseParts } from '@spexcode/spec-core/contracts'
import type { ContractFinding } from '@spexcode/spec-core/contracts'
import { StructuredSessionError, rejectedFinalOutput } from '../session-structured-policy.js'
import { nativeWorktreePrompt, nativeWorktreeResult } from '../native-worktree-runtime.js'
import { draftVerificationOwnershipMatches, elaborate, elaborationMaterialContext, elaborationDigest, freezeElaborationInput, incrementalDraftCommand, matchesProviderDraftSeed, sealPartitionedElaboration, verifyElaborationDraftCache, withDraftVerificationRows } from './elaboration.js'
import { ELABORATION_BOUNDARIES, ELABORATION_COMPACT_CONTEXT, ELABORATION_GENERATION_GUIDANCE } from './elaboration-types.js'
import type { ElaborationCrossFreezeAuthor, ElaborationInput, ElaborationRepairDiagnostics, ElaborationRunner, ElaborationSessionRequest } from './elaboration-types.js'
import { captureInputSnapshot, contentHash, readEvidence, readObject, readTree, writeEvidence, writeObject, writeTree } from './snapshot.js'
import { captureStageDraft, overlayStageTree, readStageDraft, readStoppedPhysicalDraft, stageDraftEditorPath, stageWorktree, type StageDraftMaterialRequest } from './stage-worktree.js'
import { syncCheckpointArtifacts } from './checkpoint-evidence.js'
import { freezeCandidate } from './candidate.js'
import { bindElaborationTargets, projectVerificationTable, renderElaboration } from './elaboration-markdown.js'
import { elaborateSyncPartitions } from './partition-execution.js'
import type { PartitionCheckpoints } from './partition-execution.js'
import type { ElaborationResult, ReadonlySpecRepair } from './elaboration-types.js'
import type { GeneratedTargetElaboration, ContractCell } from './elaboration-markdown.js'
import type { SyncPartitionPlan } from './partitioning.js'
import type { CodeBehaviorAnalysis, CodeBehaviorEvidence } from './writeback-types.js'

const git = (root: string, ...args: string[]): string => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } }).trim()
const path = '.spec/export/export-contract/spec.md'
const rows = { version: 'elaboration-target-rows-v3', changes: [], applicability: ELABORATION_BOUNDARIES.map(boundary => ({ boundary, applies: false, basis: '沿用已有冻结契约', affectedIds: [] })) }
const ancestorPath = '.spec/ancestor/spec.md'
const ancestor = (body: string): string => `---\ntitle: 上层接口\n---\n## raw source\n祖先原意\n\n## expanded spec\n${body}\n`

async function fixture(t: test.TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'sync-owner-draft-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(new URL('../../test/fixtures/spec-sync/export-repo/', import.meta.url), root, { recursive: true })
  mkdirSync(dirname(join(root, ancestorPath)), { recursive: true }); writeFileSync(join(root, ancestorPath), ancestor('旧父接口'))
  git(root, 'init', '-b', 'main'); git(root, 'config', 'user.name', 'draft fixture'); git(root, 'config', 'user.email', 'draft@example.invalid'); git(root, 'add', '.'); git(root, 'commit', '-m', 'base')
  const snapshot = await captureInputSnapshot(root), commonDir = snapshot.source.commonDir, source = readFileSync(join(root, path), 'utf8')
  const input: ElaborationInput = { root, worktree: stageWorktree(commonDir, snapshot.headCommit, snapshot.immutableTree), historyInput: snapshot, draftProtocol: 'elaboration-draft-v1', requestKey: 'draft-round', intent: { nodeId: 'export-contract', rawSource: parseParts(source)!.rawSource! }, targets: [{ nodeId: 'export-contract', path, source, sourceDigest: elaborationDigest(source) }], context: [{ nodeId: 'ancestor', path: ancestorPath, source: ancestor('旧父接口') }], files: new Map(), maxRepairs: 1, implementationWritePaths: [] }
  const requests: ElaborationSessionRequest[] = [], workspaces: string[] = []
  const run = (generate: (request: ElaborationSessionRequest, workspace: string, draftPath: string) => string): ElaborationRunner => async request => {
    requests.push(request)
    const seed = request.worktree!
    assert.equal(seed.mode, request.purpose === 'elaboration_generate' ? 'edit' : 'read')
    const workspace = join(root, `wt-${requests.length}`); workspaces.push(workspace)
    git(root, 'worktree', 'add', '--detach', workspace, seed.baseCommit)
    if (request.purpose === 'elaboration_generate') {
      assert.match(request.prompt, /Native final与业务草稿JSON是两份不同内容.*形式为\{"summary":"简短处理摘要"\}.*final前后不附说明.*Markdown代码围栏/s)
      const draftPath = /草稿文件=([^\s]+)/.exec(request.prompt)![1]
      assert.deepEqual(request.schema, { type: 'object', additionalProperties: false, properties: { summary: { type: 'string' } }, required: ['summary'] })
      const schemaPath = /\n草稿业务schema只读文件=([^；]+)/.exec(request.prompt)![1]
      const businessSchema = JSON.parse(readFileSync(join(workspace, schemaPath), 'utf8')) as Record<string, unknown>
      const businessProperties = businessSchema.properties as Record<string, unknown>
      assert.deepEqual(Object.keys(businessProperties).sort(), ['applicability', 'changes', 'version'])
      assert.deepEqual(businessProperties.version, { enum: ['elaboration-target-rows-v3'] }, '只读sidecar保留原业务行schema')
      assert.notDeepEqual(request.schema, businessSchema, 'Native final使用独立的summary回执schema')
      assert.match(request.prompt, /禁止修改schema/)
      const text = generate(request, workspace, draftPath)
      mkdirSync(dirname(join(workspace, draftPath)), { recursive: true }); writeFileSync(join(workspace, draftPath), text)
      git(workspace, 'add', draftPath); git(workspace, 'commit', '--allow-empty', '-m', `draft ${requests.length}`)
    }
    const output = request.purpose === 'elaboration_generate' ? { summary: '已提交草稿' } : { verdict: 'accept', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [] }
    return { sessionId: `draft-session-${requests.length}`, threadId: `draft-thread-${requests.length}`, turnId: 'turn', output, resultDigest: contentHash(JSON.stringify(output)), worktree: nativeWorktreeResult(workspace, seed) }
  }
  return { root, commonDir, snapshot, input, requests, workspaces, run }
}

for (const failure of ['syntax', 'schema'] as const) test(`P1真实Git草稿${failure}失败后原路径实际编辑，小回执不冒充业务JSON或Native失败`, async t => {
  const f = await fixture(t)
  const invalid = failure === 'syntax' ? `{"version":"elaboration-target-rows-v3",\n"changes": [ BROKEN 草稿${'x'.repeat(38_000)}\n` : JSON.stringify({ ...rows, applicability: 'INVALID_SCHEMA_BODY' })
  let generation = 0
  const result = await elaborate(f.input, { runner: f.run((request, workspace, draftPath) => {
    if (++generation === 2) {
      assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), invalid)
      assert.match(request.prompt, failure === 'syntax' ? /output_json/ : /output_schema/)
      assert.ok(!request.prompt.includes(invalid)); assert.ok(!request.prompt.includes('INVALID_SCHEMA_BODY'))
    }
    return generation === 1 ? invalid : JSON.stringify(rows)
  }) })
  assert.equal(result.status, 'complete', JSON.stringify(result.failure))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_generate', 'elaboration_review'])
  const first = result.rounds[0], last = result.rounds[1]
  assert.equal(first.rejectedOutput, undefined); assert.deepEqual(first.output, { summary: '已提交草稿' }); assert.equal(first.candidate, null)
  assert.ok(first.findings.some(issue => issue.code === (failure === 'syntax' ? 'output_json' : 'output_schema')))
  assert.equal(readObject(f.commonDir, first.draft!.oid).toString('utf8'), invalid)
  assert.equal(git(f.root, 'rev-parse', `refs/spex-sync/drafts/${first.draft!.ownerDigest}/${first.draft!.resultCommit}`), first.draft!.resultCommit)
  assert.ok(!JSON.stringify(first).includes(invalid)); assert.equal(last.draft!.path, first.draft!.path)
  const checkpointRef = writeEvidence(f.commonDir, first)
  assert.deepEqual(syncCheckpointArtifacts(first, checkpointRef), [{ kind: 'json', ref: checkpointRef }])
  assert.deepEqual(readTree(f.commonDir, f.requests[2].worktree!.tree).filter(entry => entry.path.startsWith('.spex-sync-drafts/')), [])
  assert.ok(result.changes.every(change => change.path.startsWith('.spec/')))
  assert.deepEqual(readTree(f.commonDir, last.draft!.resultTree).filter(entry => !entry.path.startsWith('.spec/') && !entry.path.startsWith('.spex-sync-drafts/')), readTree(f.commonDir, f.snapshot.immutableTree).filter(entry => !entry.path.startsWith('.spec/')))
})

test('P1候选消费已核验Git字节，冷验草稿只读一次原seed树', async t => {
  const f = await fixture(t)
  const protectedOids = ['src/export.js', 'tests/export.test.mjs'].map(path => git(f.root, 'rev-parse', `HEAD:${path}`))
  const childProcess = createRequire(import.meta.url)('node:child_process') as typeof import('node:child_process'), original = childProcess.execFileSync
  const calls: string[][] = []
  childProcess.execFileSync = ((...args: Parameters<typeof execFileSync>) => {
    if (args[0] === 'git') calls.push(args[1] as string[])
    return Reflect.apply(original, childProcess, args)
  }) as typeof execFileSync
  syncBuiltinESMExports()
  try {
    const result = await elaborate(f.input, { runner: f.run(() => JSON.stringify(rows)) })
    assert.equal(result.status, 'complete', JSON.stringify(result.failure))
    const perBlobReads = calls.filter(args => args.includes('cat-file') && protectedOids.includes(args.at(-1)!))
    assert.equal(perBlobReads.length, 0, '原源码和测试直接使用完整树扫描中的已核验字节')

    const draft = result.rounds.at(-1)!.draft!
    calls.length = 0
    assert.equal(readStageDraft(f.commonDir, draft, draft), JSON.stringify(rows))
    assert.equal(calls.filter(args => args.includes('ls-tree') && args.at(-1) === draft.seed.tree).length, 1)
    assert.equal(calls.filter(args => args.includes('ls-tree') && args.at(-1) === draft.resultTree).length, 1)
  } finally { childProcess.execFileSync = original; syncBuiltinESMExports() }
})

test('Native P1续修AC.test坏稿只用真实已有测试ID和可信VERIFY', async t => {
  const f = await fixture(t)
  const invalid = draftRows(f.input.targets[0].source!), acceptance = invalid.changes[0].tables.AC
  acceptance[0].test = 'tests/export.test.mjs'
  acceptance[1].test = 'tests/export.test.mjs::test_export'
  acceptance[2].test = 'tests/export.test.mjs#重复导出保留首次结果'
  const invalidSource = JSON.stringify(invalid)
  const failed = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: f.run(request => {
    assert.doesNotMatch(request.prompt, /AC\.test.*仓库相对测试路径#稳定用例ID/)
    assert.doesNotMatch(request.prompt, /登记JSON本身不是契约行/)
    return invalidSource
  }) })
  const oldDraft = failed.rounds[0].draft!
  assert.equal(failed.reviewPassed, false)
  assert.deepEqual(failed.rounds[0].findings.filter(issue => issue.code === 'invalid-test-binding').map(issue => issue.itemId), acceptance.slice(0, 3).map(row => row.id))
  assert.equal(readStageDraft(f.commonDir, oldDraft, oldDraft), invalidSource)
  const nextInput = { ...f.input, requestKey: 'ac-test-binding-repair', generationGuidance: 'ac-test-binding-v1' as const }
  const repaired = await elaborate(nextInput, { draft: oldDraft, runner: f.run((request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), invalidSource)
    assert.match(request.prompt, /invalid-test-binding/)
    assert.match(request.prompt, /AC\.test.*仓库相对测试路径#稳定用例ID/)
    assert.match(request.prompt, /AC\.command.*可信登记.*VERIFY/)
    assert.match(request.prompt, /禁止裸路径、pytest `::`、自然语言.*伪造ID/)
    assert.match(request.prompt, /包装测试只有实际声明稳定ID、确实运行并覆盖本条断言才可引用/)
    assert.doesNotMatch(request.prompt, /登记JSON本身不是契约行/)
    assert.match(request.prompt, /源码与全部测试只读/)
    return JSON.stringify(draftRows(f.input.targets[0].source!))
  }) })
  assert.equal(repaired.status, 'complete', JSON.stringify(repaired.failure))
  assert.equal(repaired.inputDigest, failed.inputDigest)
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_generate', 'elaboration_review'])
  assert.equal(repaired.rounds[0].draft!.schemaDigest, oldDraft.schemaDigest)
  assert.equal(readStageDraft(f.commonDir, oldDraft, oldDraft), invalidSource)
  assert.deepEqual(readTree(f.commonDir, repaired.rounds[0].draft!.resultTree).filter(entry => !entry.path.startsWith('.spex-sync-drafts/')), readTree(f.commonDir, repaired.rounds[0].draft!.seed.tree).filter(entry => !entry.path.startsWith('.spex-sync-drafts/')))
  const forged = draftRows(f.input.targets[0].source!)
  forged.changes[0].tables.AC[0].test = 'tests/export.test.mjs#AC-NOT-DECLARED-01'
  const unverified = await elaborate({ ...nextInput, requestKey: 'forged-test-id', maxRepairs: 0 }, { runner: f.run(() => JSON.stringify(forged)) })
  assert.equal(unverified.reviewPassed, false)
  assert.ok(unverified.rounds[0].findings.some(issue => issue.code === 'readonly_implementation_gap' && issue.message.includes('AC-NOT-DECLARED-01')))
  assert.equal(f.requests.at(-1)!.purpose, 'elaboration_generate')
})

test('原生只读P1仅按授权记录未执行覆盖，保留原契约义务、独审和严格封口', async t => {
  const f = await fixture(t)
  const target = f.input.targets[0], source = target.source!
  const raw = source.slice(0, source.indexOf('## expanded spec'))
  const input: ElaborationInput = {
    ...f.input,
    requestKey: 'unverified-coverage',
    worktree: stageWorktree(f.commonDir, f.snapshot.headCommit, overlayStageTree(f.commonDir, f.snapshot.immutableTree, [{ path, source: raw }])),
    targets: [{ ...target, source: raw, sourceDigest: elaborationDigest(raw) }],
    facts: [{ source: 'decision:EXPORT-POLICY', text: '沿用固定验收夹具中用户明确给出的演示政策' }],
    maxRepairs: 0,
  }
  const noAcceptance = draftRows(source)
  noAcceptance.changes[0].tables.AC = []
  const strict = await elaborate(input, { runner: f.run(() => JSON.stringify(noAcceptance)) })
  assert.equal(strict.reviewPassed, false)
  assert.ok(strict.rounds[0].findings.some(issue => issue.code === 'missing-acceptance' && issue.itemId === 'REQ-EXPORT-01'))

  const authorized: ElaborationInput = { ...input, recordUnverifiedCoverage: true, requestKey: 'authorized-coverage' }
  const recorded = await elaborate(authorized, { runner: f.run(() => JSON.stringify(noAcceptance)) })
  assert.equal(recorded.status, 'complete', JSON.stringify(recorded.rounds[0].findings.filter(issue => issue.severity === 'error')))
  assert.notEqual(recorded.inputDigest, strict.inputDigest)
  assert.equal(recorded.implementationReady, false)
  assert.equal(recorded.runtimeVerification, 'not_run')
  assert.deepEqual(recorded.rounds[0].traces.map(trace => trace.purpose), ['elaboration_generate', 'elaboration_review'])
  const eligible = recorded.coverage!.items.filter(item => ['REQ', 'RULE', 'TR'].includes(item.kind)).map(item => item.id).sort()
  const recordedIds = (findings: ElaborationResult['rounds'][number]['findings']) => findings
    .filter(issue => issue.code === 'acceptance-not-executed' && issue.severity === 'warning').map(issue => issue.itemId).sort()
  assert.deepEqual(recordedIds(recorded.rounds[0].findings), eligible)
  assert.ok(recorded.contracts.every(contract => contract.items.every(item => item.kind !== 'AC')))
  assert.match(f.requests.at(-2)!.prompt, /原来已绑定的验收和冻结计划中的mandatory独立测试继续完整验证/)
  assert.match(f.requests.at(-1)!.prompt, /"unverifiedContractIds":\[[^\]]*"REQ-EXPORT-01"/)
  assert.match(f.requests.at(-1)!.prompt, /具体实现缺陷、已知测试缺陷及错误绑定仍须报修复/)
  const sealed = sealPartitionedElaboration(authorized, recorded.changes, recorded.rounds[0].candidate!.applicability)
  assert.equal(sealed.seal.passed, true)
  assert.deepEqual(recordedIds(sealed.seal.findings), eligible)

  const forged = draftRows(source)
  forged.changes[0].tables.AC[0].test = 'tests/export.test.mjs#AC-NOT-DECLARED-01'
  const invalid = await elaborate({ ...authorized, requestKey: 'invalid-coverage-binding' }, { runner: f.run(() => JSON.stringify(forged)) })
  assert.equal(invalid.reviewPassed, false)
  assert.ok(invalid.rounds[0].findings.some(issue => issue.code === 'readonly_implementation_gap' && issue.message.includes('AC-NOT-DECLARED-01')))
  assert.equal(f.requests.at(-1)!.purpose, 'elaboration_generate')

  const dropping = draftRows(source)
  dropping.changes[0].removeIds = dropping.changes[0].tables.AC.map(row => String(row.id))
  dropping.changes[0].tables.AC = []
  const lostCoverage = await elaborate({ ...f.input, recordUnverifiedCoverage: true, maxRepairs: 0, requestKey: 'old-coverage-loss' }, { runner: f.run(() => JSON.stringify(dropping)) })
  assert.equal(lostCoverage.reviewPassed, false)
  assert.ok(lostCoverage.rounds[0].findings.some(issue => issue.code === 'missing-acceptance' && issue.itemId === 'REQ-EXPORT-01'))
  assert.deepEqual(recordedIds(lostCoverage.rounds[0].findings), [])
  await assert.rejects(elaborate({ ...authorized, implementationWritePaths: ['src/export.js'] }), /原生只读完整细化/)
})

test('Native P1续修状态事件和无状态END坏稿，保留实际Git草稿与拒因', async t => {
  const f = await fixture(t), valid = draftRows(f.input.targets[0].source!), invalid = structuredClone(valid)
  const tables = invalid.changes[0].tables
  tables.STATE.find(row => row.initial === false)!.object = '无对应事件和初态的误归属对象'
  tables.FLOW[0].terminal = 'END'
  tables.STEP.find(row => row.flow === tables.FLOW[0].id)!.rules = []
  const invalidSource = JSON.stringify(invalid)
  const oldInput = { ...f.input, generationGuidance: 'ac-test-binding-v1' as const, maxRepairs: 0 }
  const failed = await elaborate(oldInput, { runner: f.run(request => {
    assert.match(request.prompt, /仓库相对测试路径#稳定用例ID/)
    assert.ok(!request.prompt.includes('TR.from、TR.event'))
    assert.ok(!request.prompt.includes('每个业务REQ至少由一个主FLOW.req直接覆盖。'))
    return invalidSource
  }) })
  const oldDraft = failed.rounds[0].draft!
  const errorCodes = ['transition-object', 'missing-object-event', 'missing-initial-state', 'missing-stateless-rationale', 'incomplete-stateless-step']
  for (const code of errorCodes) assert.ok(oldDraft.errors.some(issue => issue.code === code), code)
  assert.equal(failed.reviewPassed, false)
  assert.equal(readStageDraft(f.commonDir, oldDraft, oldDraft), invalidSource)
  const nextInput = { ...oldInput, requestKey: 'flow-binding-repair', generationGuidance: 'ac-test-flow-binding-v2' as const }
  const repaired = await elaborate(nextInput, { draft: oldDraft, runner: f.run((request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), invalidSource)
    for (const code of errorCodes) assert.ok(request.prompt.includes(code), code)
    assert.ok(request.prompt.includes('TR.from、TR.event'))
    assert.ok(request.prompt.includes('STEP.input、STEP.output'))
    assert.ok(request.prompt.includes('不虚构状态'))
    assert.ok(request.prompt.includes('仓库相对测试路径#稳定用例ID'))
    assert.ok(request.prompt.includes('每个业务REQ至少由一个主FLOW.req直接覆盖。'))
    assert.doesNotMatch(request.prompt, /登记JSON本身不是契约行/)
    return JSON.stringify(valid)
  }) })
  assert.equal(repaired.status, 'complete', JSON.stringify(repaired.failure))
  assert.equal(repaired.inputDigest, failed.inputDigest)
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_generate', 'elaboration_review'])
  assert.ok(!f.requests[2].prompt.includes('TR.from、TR.event'))
  assert.doesNotMatch(f.requests[2].prompt, /包装测试只有实际声明稳定ID/)
  assert.equal(repaired.rounds[0].draft!.schemaDigest, oldDraft.schemaDigest)
  assert.equal(readStageDraft(f.commonDir, oldDraft, oldDraft), invalidSource)
})

test('Native完整P1独审逐项核对冻结VERIFY实际执行并覆盖AC断言', async t => {
  const f = await fixture(t)
  const result = await elaborate({ ...f.input, generationGuidance: ELABORATION_GENERATION_GUIDANCE }, { runner: f.run(() => JSON.stringify(rows)) })
  assert.equal(result.status, 'complete', JSON.stringify(result.failure))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.match(f.requests[0].prompt, /包装测试只有实际声明稳定ID、确实运行并覆盖本条断言才可引用/)
  assert.match(f.requests[0].prompt, /TR.from、TR.event/)
  assert.match(f.requests[1].prompt, /包装测试只有实际声明稳定ID、确实运行并覆盖本条断言才可引用/)
  assert.match(f.requests[1].prompt, /沿冻结VERIFY命令和包装器的实际调用逐项核对.*P1提出普通repair，不改文件/)
  assert.match(f.requests[1].prompt, /只读实现范围下不派发P2/)
  assert.doesNotMatch(f.requests[1].prompt, /TR.from、TR.event/)
})

test('Native完整P1的真实只读实现缺口保持返修', async t => {
  const f = await fixture(t)
  const input = { ...f.input, files: new Map([['tests/export.test.mjs', readFileSync(join(f.root, 'tests/export.test.mjs'), 'utf8')]]) }
  const output = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [{
    code: 'implementation-review', kind: 'repair', affectedIds: ['AC-EXPORT-03'], message: '导出结果与验收不符',
    evidence: 'tests/export.test.mjs#AC-EXPORT-03 对重复完成后查询首次结果的断言失败', decision: '保留验收，修复导出结果',
  }] }
  const run = f.run(() => JSON.stringify(rows))
  const result = await elaborate(input, { runner: async request => {
    const session = await run(request)
    return request.purpose === 'elaboration_review' ? { ...session, output, resultDigest: contentHash(JSON.stringify(output)) } : session
  } })
  assert.equal(result.structurePassed, true)
  assert.equal(result.reviewPassed, false)
  assert.equal(result.failure?.code, 'repair_budget_exhausted')
  assert.deepEqual(result.rounds[0].findings.filter(issue => issue.severity === 'error').map(issue => issue.code), ['readonly_implementation_gap'])
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review', 'elaboration_generate', 'elaboration_review'])
})

for (const inherited of [false, true]) test(`Native完整P1的VERIFY冻结登记按只读父接口决定是否声明 inherited=${inherited}`, async t => {
  const f = await fixture(t), [target] = f.input.targets
  const verification = { id: 'VERIFY-EXPORT-01', command: ['node', '--test', 'tests/export.test.mjs'], cwd: '.', timeoutMs: 10000 }
  const source = projectVerificationTable(target.source!, [])
  const parent = inherited ? projectVerificationTable(ancestor('旧父接口').replace('title: 上层接口\n', 'title: 上层接口\ncontract-schema: sync-v1\n'), [verification]) : ancestor('旧父接口')
  writeFileSync(join(f.root, path), source); writeFileSync(join(f.root, ancestorPath), parent)
  git(f.root, 'add', path, ancestorPath); git(f.root, 'commit', '-m', 'freeze VERIFY registration fixture')
  const snapshot = await captureInputSnapshot(f.root)
  const input: ElaborationInput = { ...f.input, generationGuidance: ELABORATION_GENERATION_GUIDANCE, historyInput: snapshot, worktree: stageWorktree(f.commonDir, snapshot.headCommit, snapshot.immutableTree), targets: [{ ...target, source, sourceDigest: elaborationDigest(source) }], context: [{ nodeId: 'ancestor', path: ancestorPath, source: parent }], verifications: [verification], maxRepairs: 0 }
  const result = await elaborate(input, { runner: f.run((request, workspace) => {
    const task = JSON.parse(request.prompt.split('\n任务:\n')[1].split('\n')[0])
    assert.deepEqual(task.verifications, [verification])
    assert.equal(readFileSync(join(workspace, path), 'utf8'), source)
    assert.equal(readFileSync(join(workspace, ancestorPath), 'utf8'), parent)
    const draft = draftRows(source), [leaf] = draft.changes
    assert.equal(leaf.tables.VERIFY.length, 0)
    assert.ok(leaf.tables.AC.length > 0 && leaf.tables.AC.every(ac => ac.command === verification.id))
    if (!inherited && request.prompt.includes('须从精确冻结登记新增该VERIFY定义')) {
      leaf.tables.VERIFY = draftRows(target.source!).changes[0].tables.VERIFY
    }
    return JSON.stringify(draft)
  }) })
  assert.equal(result.status, 'complete', JSON.stringify(result.rounds[0].findings.find(issue => issue.code === 'dangling-reference') ?? result.failure))
  assert.match(f.requests[0].prompt, /只读context已有该ID时直接引用，不得在本target重复定义.*登记JSON本身不是契约行/)
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.doesNotMatch(f.requests[1].prompt, /须从精确冻结登记新增该VERIFY定义/)
  assert.deepEqual(result.contracts.flatMap(contract => contract.items.flatMap(item => item.kind === 'VERIFY' ? [[contract.path, item.id, item.command, item.cwd, item.timeoutMs]] : [])), [[inherited ? ancestorPath : path, verification.id, verification.command, verification.cwd, verification.timeoutMs]])
  assert.equal(result.runtimeVerification, 'not_run')
})

test('Native P1根级适用性按任务汇总，原稿续修区分缺失和重复', async t => {
  const f = await fixture(t)
  const input = { ...f.input, applicabilityGuidance: 'root-summary-v1' as const }
  assert.equal(freezeElaborationInput(input).inputDigest, freezeElaborationInput(f.input).inputDigest)
  const repeated = JSON.stringify({ ...rows, applicability: Array.from({ length: 6 }, () => rows.applicability).flat() })
  const baseline = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: f.run(request => {
    assert.doesNotMatch(request.prompt, /根级 applicability 按本轮全部目标汇总/)
    return repeated
  }) })
  assert.ok(baseline.rounds[0].findings.filter(issue => issue.code === 'applicability_missing').every(issue => issue.message.startsWith('边界需唯一适用性判断:')))
  const initial = await elaborate({ ...input, requestKey: 'root-applicability-repeated', maxRepairs: 0 }, { runner: f.run(() => repeated) })
  assert.equal(initial.status, 'exhausted')
  assert.match(f.requests.at(-1)!.prompt, /根级 applicability 按本轮全部目标汇总.*10 种边界各恰好一条/)
  const originalDraft = initial.rounds[0].draft!
  assert.equal(readStageDraft(f.commonDir, originalDraft, originalDraft), repeated)
  const errors = initial.rounds[0].findings.filter(issue => issue.severity === 'error')
  assert.equal(errors.length, 10)
  assert.ok(errors.every(issue => issue.code === 'applicability_missing' && issue.message.includes('实际 6 条')))

  const withOmission = JSON.stringify({ ...rows, applicability: [...rows.applicability.slice(1), rows.applicability[1]] })
  let attempts = 0
  const result = await elaborate({ ...input, requestKey: 'root-applicability-repaired' }, { draft: originalDraft, runner: f.run((request, worktree, draftPath) => {
    assert.match(request.prompt, /根级 applicability 按本轮全部目标汇总/)
    assert.equal(readFileSync(join(worktree, draftPath), 'utf8'), attempts === 0 ? repeated : withOmission)
    if (++attempts === 1) return withOmission
    assert.match(request.prompt, /permissions.*实际 0 条/)
    assert.match(request.prompt, /mutation.*实际 2 条/)
    return JSON.stringify(rows)
  }) })
  assert.equal(result.status, 'complete', JSON.stringify(result.failure))
  assert.deepEqual(f.requests.slice(-3).map(request => request.purpose), ['elaboration_generate', 'elaboration_generate', 'elaboration_review'])
  assert.doesNotMatch(f.requests.at(-1)!.prompt, /根级 applicability 按本轮全部目标汇总/)
  assert.deepEqual(result.rounds.at(-1)!.candidate!.applicability, rows.applicability)
})

test('Native完整P1在共享VERIFY由重复变为缺失后，只给原Git稿一个合法技术归属', async t => {
  const f = await fixture(t), [target] = f.input.targets
  const peerPath = '.spec/export/peer-contract/spec.md'
  const verification = { id: 'VERIFY-EXPORT-01', command: ['node', '--test', 'tests/export.test.mjs'], cwd: '.', timeoutMs: 10000 }
  const source = projectVerificationTable(target.source!, [])
  const peer = source.replaceAll('export-job', 'peer-job').replaceAll('export-contract', 'peer-contract').replaceAll('EXPORT', 'PEER').replaceAll('VERIFY-PEER-01', verification.id).replaceAll('tests/export.test.mjs', 'tests/peer.test.mjs')
  mkdirSync(dirname(join(f.root, peerPath)), { recursive: true })
  writeFileSync(join(f.root, path), source); writeFileSync(join(f.root, peerPath), peer)
  writeFileSync(join(f.root, 'tests/peer.test.mjs'), readFileSync(join(f.root, 'tests/export.test.mjs'), 'utf8').replaceAll('EXPORT', 'PEER'))
  git(f.root, 'add', '.'); git(f.root, 'commit', '-m', 'freeze two targets for shared verification repair')
  const snapshot = await captureInputSnapshot(f.root)
  const input: ElaborationInput = { ...f.input, historyInput: snapshot, worktree: stageWorktree(f.commonDir, snapshot.headCommit, snapshot.immutableTree),
    targets: [{ ...target, source, sourceDigest: elaborationDigest(source) }, { nodeId: 'peer-contract', path: peerPath, source: peer, sourceDigest: elaborationDigest(peer) }],
    files: new Map(readTree(f.commonDir, snapshot.immutableTree).map(entry => [entry.path, readObject(f.commonDir, entry.oid).toString('utf8')])), verifications: [verification], maxRepairs: 0,
  }
  const broken = draftRows(source)
  broken.changes.push({ ...draftRows(peer).changes[0], targetIndex: 1 })
  const repeated = structuredClone(broken), verifyRows = draftRows(target.source!).changes[0].tables.VERIFY
  for (const leaf of repeated.changes) leaf.tables.VERIFY = verifyRows
  const historical = { ...input, generationGuidance: 'ac-test-flow-review-binding-v3' } as const
  const duplicate = await elaborate(historical, { runner: f.run(() => JSON.stringify(repeated)) })
  assert.equal(duplicate.status, 'exhausted')
  assert.ok(duplicate.rounds[0].findings.some(issue => issue.code === 'duplicate-id' && issue.itemId === verification.id))
  const missing = await elaborate({ ...historical, requestKey: 'shared-verify-deleted' }, { draft: duplicate.rounds[0].draft, runner: f.run((request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), JSON.stringify(repeated))
    assert.doesNotMatch(request.prompt, /共享VERIFY返修/)
    return JSON.stringify(broken)
  }) })
  assert.equal(missing.status, 'exhausted')
  const prior = missing.rounds[0].draft!
  assert.ok(prior.errors.some(issue => issue.code === 'dangling-reference' && issue.relatedIds?.includes(verification.id)))
  assert.ok(prior.errors.some(issue => issue.code === 'missing-acceptance'))
  const repairInput: ElaborationInput = { ...input, generationGuidance: ELABORATION_GENERATION_GUIDANCE, requestKey: 'shared-verify-repaired' }
  let firstRequest: Omit<ElaborationSessionRequest, 'signal'> | undefined
  const interrupted = await elaborate(repairInput, { draft: prior, runner: async ({ signal: _signal, ...request }) => {
    firstRequest = request
    throw Object.assign(new Error('在相同请求重建前中止'), { code: 'fixture_stop' })
  } })
  assert.equal(interrupted.failure?.code, 'fixture_stop')
  const repaired = await elaborate(repairInput, { draft: prior, runner: f.run(({ signal: _signal, ...request }, workspace, draftPath) => {
    assert.deepEqual(request, firstRequest, '同一冻结输入和旧Git稿重建完整带提示请求')
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), JSON.stringify(broken))
    const hint = request.prompt.split('\n').filter(line => line.startsWith('共享VERIFY返修'))
    assert.equal(hint.length, 1, '共有验证定义的失败需要一个明确位置')
    assert.match(hint[0], /VERIFY-EXPORT-01.*targetIndex=0/)
    assert.doesNotMatch(hint[0], /targetIndex=1/)
    const diagnostics = request.prompt.split('\n失败诊断（不是新授权）:\n')[1].split('\n草稿业务schema只读文件=')[0]
    assert.equal(JSON.stringify(JSON.parse(diagnostics).priorDraft.errors), JSON.stringify(prior.errors))
    const next = structuredClone(broken)
    next.changes[0].tables.VERIFY = verifyRows
    return JSON.stringify(next)
  }) })
  assert.equal(repaired.status, 'complete', JSON.stringify(repaired.failure))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_generate', 'elaboration_generate', 'elaboration_review'])
  assert.equal(readStageDraft(f.commonDir, prior, prior), JSON.stringify(broken))
  assert.deepEqual(repaired.contracts.flatMap(contract => contract.items.filter(item => item.kind === 'VERIFY').map(item => [contract.path, item.id])), [[path, verification.id]])
  assert.equal(repaired.runtimeVerification, 'not_run')
})

for (const mode of ['frozen', 'readonly', 'unchanged', 'preserve', 'interface', 'unrelated', 'fresh'] as const) test(`Native共享VERIFY返修遵守冻结归属和目标写范围 mode=${mode}`, async t => {
  const f = await fixture(t), [target] = f.input.targets
  const verification = { id: 'VERIFY-EXPORT-01', command: ['node', '--test', 'tests/export.test.mjs'], cwd: '.', timeoutMs: 10000 }
  const { id } = verification
  const noVerify = projectVerificationTable(target.source!, [])
  const readonlyParent = projectVerificationTable(ancestor('旧父接口').replace('title: 上层接口\n', 'title: 上层接口\ncontract-schema: sync-v1\n'), [verification])
  const sha = contentHash('current unaffected verification analysis')
  const analysis: CodeBehaviorAnalysis = { version: 'code-behavior-v1', inputId: f.snapshot.id, baselinePairId: null, composedDigest: sha, readSetDigest: sha, policyDigest: sha, inputDigest: sha, changes: [], findings: [], facts: [], authorizedChanges: [], nodeChanges: [], newNodes: [], resolutions: [], traces: [], reviewPassed: true }
  const input: ElaborationInput = { ...f.input, generationGuidance: ELABORATION_GENERATION_GUIDANCE, verifications: [verification], maxRepairs: 0,
    ...(mode === 'frozen' ? { targets: [{ nodeId: 'new-contract', path: '.spec/new-contract/spec.md', rawSource: '新目标', source: null, sourceDigest: null }, target] } : {}),
    ...(mode === 'readonly' ? { targets: [{ ...target, source: noVerify, sourceDigest: elaborationDigest(noVerify) }], context: [{ nodeId: 'ancestor', path: ancestorPath, source: readonlyParent }] } : {}),
    ...(mode === 'preserve' ? { mode: 'preserve_business', targets: [{ ...target, source: noVerify, sourceDigest: elaborationDigest(noVerify) }] } : {}),
    ...(mode === 'unchanged' ? { analysis: { analysis, ref: { sha256: contentHash(JSON.stringify(analysis)) } } } : {}),
    ...(mode === 'interface' ? { phase: 'interface_seed', intent: { nodeId: 'ancestor', rawSource: '祖先原意' }, targets: f.input.context!.map(parent => ({ ...parent, sourceDigest: elaborationDigest(parent.source) })), context: [] } : {}),
  }
  const errors = mode === 'unrelated' ? [{ code: 'missing-acceptance', message: `引用 ${id} 的其他诊断` }] : [{ code: 'duplicate-id', itemId: id, message: `${id} 必须在同步范围全局唯一` }]
  const result = await elaborate(input, { ...(mode === 'fresh' ? {} : { draftMaterial: { source: JSON.stringify(rows), errors } }), runner: async request => {
    assert.equal(request.purpose, 'elaboration_generate')
    const hints = request.prompt.split('\n').filter(line => line.startsWith('共享VERIFY返修'))
    if (mode === 'frozen') {
      assert.equal(hints.length, 1)
      assert.match(hints[0], /VERIFY-EXPORT-01.*targetIndex=1/)
    } else if (mode === 'readonly') {
      assert.equal(hints.length, 1)
      assert.ok(hints[0].includes(ancestorPath))
      assert.doesNotMatch(hints[0], /targetIndex=/)
    } else {
      assert.equal(hints.length, 0)
    }
    throw Object.assign(new Error('只核对生成提示'), { code: 'fixture_stop' })
  } })
  assert.equal(result.failure?.code, 'fixture_stop', JSON.stringify(result.failure))
})

for (const missing of ['case', 'files'] as const) test(`Native完整P1把原授权的待实现诊断交给P2，V3实测前不算既有覆盖 missing=${missing}`, async t => {
  const f = await fixture(t), testPath = 'tests/export.test.mjs'
  const [target] = f.input.targets, sourcePath = 'src/export.js'
  const source = missing === 'files' ? target.source!.replace(`code:\n  - ${sourcePath}#ExportService\n`, '') : target.source!
  if (missing === 'files') {
    rmSync(join(f.root, testPath)); rmSync(join(f.root, sourcePath))
    writeFileSync(join(f.root, path), source)
  } else {
    const frozenTests = readFileSync(join(f.root, testPath), 'utf8').replace("test('AC-EXPORT-03 ", "test('AC-EXPORT-OTHER ")
    writeFileSync(join(f.root, testPath), frozenTests)
  }
  git(f.root, 'add', '-A'); git(f.root, 'commit', '-m', 'freeze pending acceptance')
  const snapshot = await captureInputSnapshot(f.root)
  const base = f.run(() => JSON.stringify(rows))
  const result = await elaborate({ ...f.input, targets: [{ ...target, source, sourceDigest: elaborationDigest(source) }], generationGuidance: ELABORATION_GENERATION_GUIDANCE, historyInput: snapshot, worktree: stageWorktree(f.commonDir, snapshot.headCommit, snapshot.immutableTree), implementationWritePaths: missing === 'files' ? [sourcePath, testPath] : [testPath], maxRepairs: 0 }, { runner: async request => {
    const native = await base(request)
    if (request.purpose !== 'elaboration_review') return native
    assert.match(request.prompt, /原授权可写范围.*冻结VERIFY.*原结构诊断交P2，由V3实测/)
    assert.match(request.prompt, /仅在有可绑定的真实冻结证据.*另报implementation-review/)
    assert.match(request.prompt, /待实现不算既有覆盖/)
    return native
  } })
  assert.equal(result.status, 'complete', JSON.stringify(result.failure))
  assert.equal(result.reviewPassed, true)
  assert.deepEqual([...new Set(result.deferredImplementationFindings.map(issue => issue.code))].sort(), missing === 'files' ? ['missing-implementation', 'missing-test-file'] : ['missing-test-case'])
  assert.deepEqual(result.rounds[0].review!.findings, [])
  assert.equal(result.runtimeVerification, 'not_run')
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
})

for (const mode of ['editable', 'readonly'] as const) test(`Native完整P1冷稿区分原阻断与待实现发现 ${mode}`, async t => {
  const f = await fixture(t), source = f.input.targets[0].source!
  const oldId = 'AC-EXPORT-03', futureId = 'AC-EXPORT-FUTURE-01', testPath = 'tests/future-export.test.mjs'
  const original = parseContract({ nodeId: 'export-contract', path, source }).contract!.items.find(item => item.kind === 'VERIFY')!
  const pending = { id: 'VERIFY-EXPORT-FUTURE', command: ['node', '--test', testPath], cwd: '.', timeoutMs: 10000 }
  const input: ElaborationInput = {
    ...f.input, generationGuidance: ELABORATION_GENERATION_GUIDANCE, sharedDraftDiagnostics: true, maxRepairs: 0,
    implementationWritePaths: mode === 'editable' ? [testPath] : [],
    verifications: [{ id: original.id, command: original.command, cwd: original.cwd, timeoutMs: original.timeoutMs }, pending],
  }
  const repaired = draftRows(source), tables = repaired.changes[0].tables
  const old = tables.AC.find(item => item.id === oldId)!
  tables.AC.push({ ...old, id: futureId, action: '当前所有者下载首次结果', assertion: '返回首次完成的结果引用', test: `${testPath}#${futureId}`, command: pending.id })
  tables.VERIFY.push({ id: pending.id, command: pending.command, cwd: pending.cwd, 'timeout-ms': pending.timeoutMs })
  const broken = structuredClone(repaired)
  broken.changes[0].tables.AC.find(item => item.id === oldId)!.assertion = '非所有者请求也返回结果'
  const originalDraft = JSON.stringify(broken)
  const failed = await elaborate(input, { runner: f.run(() => originalDraft) })
  assert.equal(failed.reviewPassed, false)
  assert.equal(failed.failure?.code, 'repair_budget_exhausted')
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate'])
  const resultRef = writeEvidence(f.commonDir, failed), originalResult = readEvidence(f.commonDir, resultRef)
  const saved = JSON.parse(originalResult.toString('utf8')) as ElaborationResult, round = saved.rounds[0], draft = round.draft!
  assert.deepEqual(draft.errors, round.findings)
  assert.ok(round.findings.some(issue => issue.code === 'acceptance_update_unauthorized' && issue.itemId === oldId), JSON.stringify(round.findings))
  const expectedCode = mode === 'editable' ? 'missing-test-file' : 'readonly_implementation_gap'
  const implementation = round.findings.find(issue => issue.code === expectedCode && issue.itemId === futureId)
  assert.ok(implementation, JSON.stringify(round.findings))
  assert.ok(implementation.message.includes(testPath))
  assert.equal(implementation.severity, 'error')
  assert.deepEqual(saved.deferredImplementationFindings, mode === 'editable' ? [implementation] : [])
  const repairDiagnostics = { requestKey: input.requestKey, inputDigest: saved.inputDigest, resultRef, failure: saved.failure!, round }
  for (const workspace of f.workspaces) git(f.root, 'worktree', 'remove', workspace)
  const run = async (retry: ElaborationInput) => {
    const start = f.requests.length
    const result = await elaborate(retry, { draft, repairDiagnostics, runner: f.run((_request, workspace, draftPath) => {
      assert.equal(git(workspace, 'rev-parse', `HEAD:${draftPath}`), draft.oid)
      assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), originalDraft)
      return JSON.stringify(repaired)
    }) })
    const requests = f.requests.slice(start), request = requests[0]
    assert.equal(result.inputDigest, saved.inputDigest)
    assert.deepEqual(requests.map(item => item.purpose), mode === 'editable' ? ['elaboration_generate', 'elaboration_review'] : ['elaboration_generate'])
    const diagnostics = elaborationMaterialContext(f.commonDir, request, { binding: draft, worktree: request.worktree!, inputDigest: result.inputDigest })!.diagnostics
    return { result, diagnostics }
  }
  const legacy = mode === 'editable' ? await run({ ...input, requestKey: 'cold-diagnostics-legacy' }) : null
  const disposition = { draftRepairDisposition: true } as const
  const current = await run({ ...input, ...disposition, requestKey: 'cold-diagnostics-current' })
  assert.equal(readStageDraft(f.commonDir, draft, draft), originalDraft)
  assert.deepEqual(readEvidence(f.commonDir, resultRef), originalResult)
  assert.deepEqual(current.result.repairDiagnostics, repairDiagnostics)
  const { deferredImplementationPolicy, ...currentDiagnostics } = current.diagnostics
  const prior = currentDiagnostics.priorDraft as { sourceInputId: string; errors: typeof draft.errors }
  const originalPrior = { sourceInputId: draft.sourceInputId, errors: draft.errors }
  if (legacy) {
    assert.equal(legacy.result.reviewPassed, true, JSON.stringify(legacy.result.failure))
    assert.deepEqual(legacy.diagnostics.priorDraft, originalPrior)
    assert.equal(legacy.diagnostics.deferredImplementationPolicy, undefined)
    assert.deepEqual(currentDiagnostics, { ...legacy.diagnostics, priorDraft: { ...originalPrior, errors: draft.errors.map(issue => issue.code === expectedCode && issue.itemId === futureId ? { ...issue, deferToImplementation: true } : issue) } })
    assert.match(String(deferredImplementationPolicy), /P2/)
    assert.match(String(deferredImplementationPolicy), /保留.*AC/)
    assert.equal(current.result.reviewPassed, true)
    assert.equal(JSON.stringify(current.result.deferredImplementationFindings), JSON.stringify([implementation]))
  } else {
    assert.equal(current.result.reviewPassed, false)
    assert.equal(deferredImplementationPolicy, undefined)
    assert.deepEqual(prior, originalPrior)
    assert.ok(current.result.rounds[0].findings.some(issue => issue.code === 'readonly_implementation_gap' && issue.itemId === futureId))
  }
  const acceptedRows = current.result.contracts.find(contract => contract.path === path)!.items
  assert.equal(acceptedRows.find(item => item.kind === 'AC' && item.id === futureId)?.kind, 'AC')
})

test('provider 停态续稿仅重建本 owner 编辑请求键和未批准草稿槽', async t => {
  const f = await fixture(t), oldKey = 'sync:old:elaborate:partition:owner', newKey = 'sync:new:elaborate:partition:owner'
  const input = { ...f.input, incrementalDraft: incrementalDraftCommand() }
  const source = JSON.stringify(rows)
  await elaborate({ ...input, requestKey: oldKey }, { draftMaterial: { source, errors: [] }, runner: f.run(() => source) })
  let observed: StageDraftMaterialRequest | undefined
  await elaborate({ ...input, requestKey: newKey }, { loadDraftMaterial: (_, request) => { observed = request; return null }, runner: f.run(() => source) })
  const current = observed!
  assert.ok(current)
  const previous = f.requests[0].worktree!, editor = stageDraftEditorPath(current.binding)
  assert.notEqual(previous.tree, current.worktree.tree)
  assert.ok(readTree(f.commonDir, previous.tree).some(entry => entry.path === current.binding.path))
  assert.ok(!readTree(f.commonDir, current.worktree.tree).some(entry => entry.path === current.binding.path))
  assert.equal(matchesProviderDraftSeed(f.commonDir, previous, oldKey, current, newKey), true)
  assert.equal(matchesProviderDraftSeed(f.commonDir, previous, oldKey, current, newKey + ':foreign'), false)
  const editorObject = readTree(f.commonDir, current.worktree.tree).find(item => item.path === editor)!
  const sidecar = JSON.parse(readObject(f.commonDir, editorObject.oid).toString('utf8'))
  for (const changed of [{ path: editor, source: JSON.stringify({ ...sidecar, input: { ...sidecar.input, implementationWritePaths: ['src/export.js'] } }) },
    { path: editor, source: null }, { path: editor, source: '{ INVALID' }, { path: 'tests/export.test.mjs', source: 'foreign' }]) {
    const worktree = stageWorktree(f.commonDir, f.snapshot.headCommit, overlayStageTree(f.commonDir, current.worktree.tree, [changed]), 'edit')
    assert.equal(matchesProviderDraftSeed(f.commonDir, previous, oldKey, { ...current, worktree }, newKey), false, changed.path)
  }
})

test('跨source/父上下文只迁移同owner草稿；新seed保留新父Spec、全部源码/tests对象与absence', async t => {
  const f = await fixture(t), invalid = '{ prior invalid draft, do not discard'
  const failed = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: f.run(() => invalid) })
  const oldDraft = structuredClone(failed.rounds[0].draft!), oldResult = JSON.stringify(failed)
  for (const workspace of f.workspaces) git(f.root, 'worktree', 'remove', workspace)
  writeFileSync(join(f.root, ancestorPath), ancestor('新父接口'))
  writeFileSync(join(f.root, 'src/new-source.mjs'), 'export const added = true\n'); chmodSync(join(f.root, 'src/new-source.mjs'), 0o755)
  git(f.root, 'add', '.'); git(f.root, 'commit', '-m', 'new frozen source and ancestor')
  const snapshot = await captureInputSnapshot(f.root)
  const nextInput = { ...f.input, requestKey: 'new-parent', historyInput: snapshot, worktree: stageWorktree(f.commonDir, snapshot.headCommit, snapshot.immutableTree), context: [{ nodeId: 'ancestor', path: ancestorPath, source: ancestor('新父接口') }], maxRepairs: 0 }
  const next = await elaborate(nextInput, { draft: oldDraft, runner: f.run((request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), invalid)
    assert.equal(readFileSync(join(workspace, ancestorPath), 'utf8'), ancestor('新父接口'))
    assert.equal(readFileSync(join(workspace, 'src/new-source.mjs'), 'utf8'), 'export const added = true\n')
    assert.ok(!request.prompt.includes(invalid)); assert.match(request.prompt, /旧accept不继承/)
    return JSON.stringify(rows)
  }) })
  assert.equal(next.status, 'complete', JSON.stringify(next.failure)); assert.notEqual(next.inputDigest, failed.inputDigest)
  assert.equal(JSON.stringify(failed), oldResult); assert.equal(oldDraft.sourceInputId, f.snapshot.id); assert.equal(next.rounds[0].draft!.sourceInputId, snapshot.id)
  const resultTree = next.rounds[0].draft!.resultTree
  assert.equal(readTree(f.commonDir, resultTree).find(entry => entry.path === 'src/new-source.mjs')!.mode, '100755')
  assert.deepEqual(readTree(f.commonDir, resultTree).filter(entry => !entry.path.startsWith('.spex-sync-drafts/')), readTree(f.commonDir, snapshot.immutableTree))
  assert.equal(readStageDraft(f.commonDir, oldDraft, oldDraft), invalid)
})

async function crossFreezeAuthorFixture(t: test.TestContext, replaceTarget = false) {
  const f = await fixture(t), partitionId = 'export-owner'
  const oldInput: ElaborationInput = { ...f.input, partitionBinding: { planDigest: 'old-plan', partitionId }, maxRepairs: 0 }
  const old = await elaborate(oldInput, { runner: f.run(() => JSON.stringify(rows)) })
  assert.equal(old.status, 'complete', JSON.stringify({ failure: old.failure, findings: old.rounds[0].findings }))
  const { draft, output: receipt, traces } = old.rounds[0]
  const oldResultRef = writeEvidence(f.commonDir, old)
  for (const workspace of f.workspaces) git(f.root, 'worktree', 'remove', workspace)
  f.workspaces.length = 0
  f.requests.length = 0
  const nextSource = replaceTarget ? `---
title: 本轮首次细化
---

## raw source

${f.input.intent.rawSource}
` : f.input.targets[0].source!
  if (replaceTarget) writeFileSync(join(f.root, path), nextSource)
  const newPath = 'src/changed-on-second-freeze.js'
  const newCode = 'export const frozenInSecondVersion = true\n'
  writeFileSync(join(f.root, newPath), newCode)
  git(f.root, 'add', '.'); git(f.root, 'commit', '-m', 'second freeze')
  const snapshot = await captureInputSnapshot(f.root)
  const current: ElaborationInput = { ...oldInput, requestKey: 'second-freeze', historyInput: snapshot, partitionBinding: { planDigest: 'new-plan', partitionId },
    targets: [{ ...oldInput.targets[0], source: nextSource, sourceDigest: elaborationDigest(nextSource) }],
    worktree: stageWorktree(f.commonDir, snapshot.headCommit, snapshot.immutableTree) }
  const impact = { sessionId: 'impact-session', threadId: 'impact-thread' }
  const author: ElaborationCrossFreezeAuthor = { draft: draft!, trace: traces[0], receipt, independentOf: [traces[1], impact],
    proof: { version: 'elaboration-cross-freeze-author-v1', oldOperationId: 'old-operation', oldAttemptId: 'old-attempt',
      oldPartitionId: partitionId, oldResultRef, oldInputId: f.snapshot.id, oldInputDigest: old.inputDigest, oldAuthorRequestDigest: traces[0].inputDigest,
      bindingRef: writeEvidence(f.commonDir, { old: f.snapshot.id, current: snapshot.id }), impactReviewRef: writeEvidence(f.commonDir, impact) } }
  const runner: ElaborationRunner = async request => {
    const next = await f.run((_request, workspace, draftPath) => {
      assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), JSON.stringify(rows), '本轮有效业务返修沿旧原稿在新Git seed继续')
      return JSON.stringify(rows)
    })(request)
    return { ...next, sessionId: `second-${next.sessionId}`, threadId: `second-${next.threadId}` }
  }
  return { ...f, current, snapshot, old, author, oldResultRef, newPath, newCode, runner }
}

test('跨冻结P1只派发当前只读独审并保持旧Git原稿、回执、trace和影响引用', async t => {
  const f = await crossFreezeAuthorFixture(t)
  f.current.crossFreezeDraftRepair = 'dangling-reference-v1'
  const old = JSON.stringify(f.old)
  const result = await elaborate(f.current, {
    loadCrossFreezeAuthor: (inputDigest, binding) => {
      assert.equal(inputDigest, freezeElaborationInput(f.current).inputDigest)
      assert.equal(binding.sourceInputId, f.snapshot.id)
      assert.equal(binding.ownerDigest, f.author.draft.ownerDigest)
      return f.author
    },
    runner: async request => {
      assert.equal(request.purpose, 'elaboration_review')
      const native = await f.runner(request)
      assert.equal(readFileSync(join(f.workspaces[0], f.newPath), 'utf8'), f.newCode)
      return native
    },
  })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds[0].findings }))
  const round = result.rounds[0]
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_review'])
  assert.deepEqual(round.draft, f.author.draft); assert.deepEqual(round.output, f.author.receipt)
  assert.deepEqual(round.crossFreezeAuthor, f.author.proof); assert.deepEqual(round.traces[0], f.author.trace)
  assert.notEqual(round.traces[1].inputDigest, f.author.trace.inputDigest)
  assert.notEqual(result.inputDigest, f.author.proof.oldInputDigest)
  assert.equal(round.review!.inputDigest, result.inputDigest)
  assert.equal(round.review!.candidateDigest, result.candidateDigest)
  assert.equal(round.traces[1].inputDigest, f.requests[0].inputDigest)
  assert.equal(JSON.stringify(f.old), old); assert.deepEqual(JSON.parse(readEvidence(f.commonDir, f.oldResultRef).toString()), JSON.parse(old))
  assert.equal(verifyElaborationDraftCache(f.current, result, true, f.author), true)
  assert.throws(() => verifyElaborationDraftCache(f.current, result, true), /精确跨冻结作者原件/)
  const forged = structuredClone(result)
  forged.rounds[0].traces[1].threadId = f.author.independentOf[1].threadId
  assert.equal(verifyElaborationDraftCache(f.current, forged, true, f.author), false)
  await assert.rejects(elaborate(f.current, { loadCrossFreezeAuthor: () => ({ ...f.author, receipt: { summary: '被替换的回执' } }), runner: async () => assert.fail('原回执摘要失配不能派发') }), /缺少同一已认证的旧作者及回执/)
})

test('跨冻结P1的原稿缺少当前必建目标时从正常作者开始', async t => {
  const f = await crossFreezeAuthorFixture(t, true)
  f.current.crossFreezeDraftRepair = 'dangling-reference-v1'
  const run = f.run((_request, workspace, draftPath) => {
    assert.throws(() => readFileSync(join(workspace, draftPath), 'utf8'), { code: 'ENOENT' })
    const fullDraft = draftRows(f.input.targets[0].source!)
    fullDraft.changes[0].tables.RULE = fullDraft.changes[0].tables.RULE.map(rule => ({ ...rule, source: 'user:raw' }))
    return JSON.stringify(fullDraft)
  })
  const result = await elaborate(f.current, { loadCrossFreezeAuthor: () => f.author, runner: async request => {
    const response = await run(request)
    return { ...response, sessionId: 'current-' + response.sessionId, threadId: 'current-' + response.threadId }
  } })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds[0].findings }))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.equal(result.rounds[0].crossFreezeAuthor, undefined)
  assert.equal(result.rounds[0].draft?.sourceInputId, f.snapshot.id)
})

test('跨冻结P1独审引用或独立身份错误时保留同一Git原稿续审', async t => {
  const f = await crossFreezeAuthorFixture(t)
  const findings = [{ code: 'review-business', kind: 'repair', affectedIds: ['REQ-EXPORT-01'],
    message: '导出说明遗漏结果复查边界', evidence: 'src/export.js#ExportService', decision: '说明重复查询保留首次发布结果' }]
  const decisions = [
    { verdict: 'repair', checkedBoundaries: [], findings },
    { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings },
  ]
  let reviews = 0
  const result = await elaborate({ ...f.current, maxRepairs: 2 }, { loadCrossFreezeAuthor: () => f.author, runner: async request => {
    assert.equal(request.purpose, 'elaboration_review')
    const native = await f.runner(request)
    const output = decisions[reviews++]
    return output ? { ...native, output, resultDigest: contentHash(JSON.stringify(output)), ...(reviews === 2 ? { threadId: f.author.independentOf[0].threadId } : {}) } : native
  } })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.map(round => round.findings) }))
  assert.deepEqual(f.requests.map(request => request.purpose), Array(3).fill('elaboration_review'))
  assert.ok(result.rounds[0].findings.some(issue => issue.code === 'review_schema'))
  assert.ok(result.rounds[1].findings.some(issue => issue.code === 'review_not_independent'))
  for (const round of result.rounds) {
    assert.deepEqual(round.draft, f.author.draft)
    assert.deepEqual(round.crossFreezeAuthor, f.author.proof)
    assert.equal(round.candidateDigest, result.candidateDigest)
  }
  assert.equal(verifyElaborationDraftCache(f.current, result, true, f.author), true)
})

test('跨冻结P1有效业务返修沿原字节由当前真实Git作者提交后重新独审', async t => {
  const f = await crossFreezeAuthorFixture(t)
  let reviews = 0
  const result = await elaborate({ ...f.current, maxRepairs: 1 }, { loadCrossFreezeAuthor: () => f.author, runner: async request => {
    const native = await f.runner(request)
    if (request.purpose === 'elaboration_review' && ++reviews === 1) {
      const output = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [
        { code: 'review-business', kind: 'repair', affectedIds: ['REQ-EXPORT-01'], message: '核对实际业务边界', evidence: f.newPath, decision: '保留原意并补此场景说明' },
      ] }
      return { ...native, output, resultDigest: contentHash(JSON.stringify(output)) }
    }
    return native
  } })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.map(round => round.findings) }))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_review', 'elaboration_generate', 'elaboration_review'])
  assert.deepEqual(result.rounds[0].crossFreezeAuthor, f.author.proof)
  assert.equal(result.rounds[0].review?.verdict, 'repair')
  assert.equal(result.rounds[1].draft?.sourceInputId, f.snapshot.id)
  assert.equal(result.rounds[1].crossFreezeAuthor, undefined)
  assert.equal(verifyElaborationDraftCache(f.current, result, true, f.author), true)
})

for (const variant of ['mixed-business', 'binding-only', 'mixed-bindings', 'invalid-boundary'] as const) test(`跨冻结P1按独审绑定和业务发现分流 variant=${variant}`, async t => {
  const f = await crossFreezeAuthorFixture(t), frozen = f.current.historyInput!
  const analysis: CodeBehaviorAnalysis = {
    version: 'code-behavior-v1', inputId: frozen.id, baselinePairId: null, composedDigest: frozen.immutableTree,
    readSetDigest: contentHash('cross-freeze read set'), policyDigest: contentHash('cross-freeze policy'), inputDigest: contentHash('cross-freeze analysis'),
    changes: [{ id: 'current-export-change', kind: 'allowed_change', paths: [f.newPath], affectedIds: ['REQ-EXPORT-01'], ruleIds: [],
      originalIntent: '查询导出结果', previousBehavior: '返回首次发布结果', sourceBehavior: '返回首次发布结果', deliveryBehavior: '返回首次发布结果',
      evidence: f.newPath, counterexample: '说明未描述结果复查边界' }],
    findings: [], facts: [], authorizedChanges: [], nodeChanges: [], newNodes: [], resolutions: [], traces: [], reviewPassed: true,
  }
  const parent = ancestor('### REQ\n\n| id | goal | source | constraints | success | depends-on |\n| --- | --- | --- | --- | --- | --- |\n| REQ-ANCESTOR-01 | 保留上层职责 | user:raw | 不变 | 职责不变 | - |\n')
    .replace('title: 上层接口\n', 'title: 上层接口\ncontract-schema: sync-v1\n')
  const current: ElaborationInput = { ...f.current, maxRepairs: 1, analysis: { ref: writeEvidence(f.commonDir, analysis), analysis },
    validationScope: 'partition_local', context: [{ nodeId: 'ancestor', path: ancestorPath, source: parent }] }
  const unknown = { code: 'review-unknown', kind: 'repair', affectedIds: ['REQ-UNKNOWN-01'], message: '无法关联的条目', evidence: f.newPath, decision: '定位原条目' }
  const business = { code: 'review-business', kind: 'repair', affectedIds: ['REQ-EXPORT-01'], message: '导出说明遗漏结果复查边界', evidence: 'src/export.js#ExportService', decision: '说明重复查询保留首次发布结果' }
  const missingLocation = { ...business, code: 'implementation-review', message: '实现发现没有定位到真实冻结治理文件', evidence: f.newPath }
  const review = {
    verdict: 'repair',
    checkedBoundaries: variant === 'invalid-boundary' ? [...ELABORATION_BOUNDARIES, ELABORATION_BOUNDARIES[0]] : [...ELABORATION_BOUNDARIES],
    findings: variant === 'binding-only' ? [unknown] : variant === 'mixed-bindings' ? [unknown, missingLocation] : [unknown, business],
  }
  const source = current.targets[0].source!, sourceParts = parseParts(source)!
  const fixed = draftRows(source), clarification = '重复查询只读取首次发布的结果。'
  fixed.changes[0].description = String(parseFrontmatter(source).fm.desc)
  fixed.changes[0].prose = `${sourceParts.expandedSpec.split(/^### /m)[0].trim()}\n\n${clarification}`
  const previous = readEvidence(f.commonDir, f.oldResultRef)
  const repair = f.run((request, workspace, draftPath) => {
    assert.equal(variant, 'mixed-business')
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), readObject(f.commonDir, f.author.draft.oid).toString('utf8'))
    assert.match(request.prompt, /只可修改此草稿/)
    assert.match(request.prompt, /review_binding/)
    assert.match(request.prompt, /导出说明遗漏结果复查边界/)
    return JSON.stringify(fixed)
  })
  const result = await elaborate(current, { loadCrossFreezeAuthor: () => f.author, runner: async request => {
    if (request.purpose === 'elaboration_generate') return repair(request)
    const response = await f.runner(request)
    return f.requests.length === 1 ? { ...response, output: review, resultDigest: contentHash(JSON.stringify(review)) } : response
  } })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.map(round => round.findings) }))
  assert.deepEqual(f.requests.map(request => request.purpose), variant === 'mixed-business'
    ? ['elaboration_review', 'elaboration_generate', 'elaboration_review'] : ['elaboration_review', 'elaboration_review'])
  const [first, last] = result.rounds
  assert.deepEqual(first.reviewOutput, review)
  assert.deepEqual(first.draft, f.author.draft)
  assert.deepEqual(first.crossFreezeAuthor, f.author.proof)
  assert.deepEqual(first.traces[0], f.author.trace)
  assert.deepEqual(readEvidence(f.commonDir, f.oldResultRef), previous)
  assert.deepEqual(first.findings.filter(issue => issue.severity === 'error').map(issue => issue.code),
    variant === 'mixed-business' ? ['review_binding', business.code]
      : variant === 'mixed-bindings' ? ['review_binding', 'review_implementation_binding']
        : variant === 'invalid-boundary' ? ['review_boundary_missing', 'review_binding'] : ['review_binding'])
  if (variant === 'mixed-business') {
    assert.equal(last.draft?.sourceInputId, frozen.id)
    assert.equal(readStageDraft(f.commonDir, last.draft!, last.draft!), JSON.stringify(fixed))
    const repairedSource = result.changes.find(change => change.path === path)!.source
    assert.ok(repairedSource.includes(clarification))
    assert.equal(parseParts(repairedSource)?.rawSource, sourceParts.rawSource)
    assert.deepEqual(new Map(parseContract({ nodeId: 'export-contract', path, source: repairedSource }).contract!.items.map(({ line: _line, ...item }) => [item.id, item])),
      new Map(parseContract({ nodeId: 'export-contract', path, source }).contract!.items.map(({ line: _line, ...item }) => [item.id, item])))
    const protectedFiles = (tree: string) => readTree(f.commonDir, tree).filter(entry => entry.path.startsWith('src/') || entry.path.startsWith('tests/'))
    assert.deepEqual(protectedFiles(last.draft!.resultTree), protectedFiles(frozen.immutableTree))
  } else {
    assert.equal(last.candidateDigest, first.candidateDigest)
    assert.deepEqual(last.draft, f.author.draft)
    assert.deepEqual(f.requests[1].worktree, f.requests[0].worktree)
    assert.ok(f.requests[1].prompt.includes(JSON.stringify(review)))
  }
  assert.equal(verifyElaborationDraftCache(current, result, true, f.author), true)
})

test('跨冻结P1正式续审须冷验相同原作者和影响复核，保留同一候选', async t => {
  const f = await crossFreezeAuthorFixture(t)
  const stopped = await elaborate(f.current, { loadCrossFreezeAuthor: () => f.author, runner: async request => {
    f.requests.push(request)
    throw Object.assign(new Error('已结算的独审失败'), { code: 'fixture_settled_review', sessionId: 'old-failed-current', threadId: 'old-failed-thread', turnId: 'old-failed-turn' })
  } })
  assert.equal(stopped.failure?.code, 'fixture_settled_review')
  const firstRequest = f.requests[0], firstRound = stopped.rounds[0]
  const repairDiagnostics: ElaborationRepairDiagnostics = { requestKey: f.current.requestKey, inputDigest: stopped.inputDigest,
    resultRef: writeEvidence(f.commonDir, stopped), failure: stopped.failure!, round: firstRound,
    settledReview: { prompt: firstRequest.prompt, schema: firstRequest.schema, worktree: firstRequest.worktree } }
  const current = { ...f.current, requestKey: 'same-current-candidate-formal-retry' }
  await assert.rejects(elaborate(current, { repairDiagnostics, runner: async () => assert.fail('缺证据不能续审') }), /同一已认证原作者及影响复核/)
  const result = await elaborate(current, { repairDiagnostics, loadCrossFreezeAuthor: () => f.author, runner: f.runner })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds[0].findings }))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_review', 'elaboration_review'])
  assert.deepEqual(result.rounds[0].crossFreezeAuthor, f.author.proof)
  assert.deepEqual(result.rounds[0].draft, f.author.draft)
  assert.equal(result.candidateDigest, stopped.candidateDigest)
  assert.deepEqual(f.requests[1].worktree, f.requests[0].worktree)
})

test('历史失败原件仅复制为非权威草稿材料，不在prompt重答JSON、不改旧证据', async t => {
  const f = await fixture(t), source = '{ ORIGINAL_LEGACY_RAW_AND_NOT_AUTHORITY'
  const material = { source, errors: [{ code: 'structured_output_format_invalid', message: '原请求schema格式失败' }] }, original = JSON.stringify(material)
  const result = await elaborate({ ...f.input, maxRepairs: 0 }, { draftMaterial: material, runner: f.run((request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), source); assert.ok(!request.prompt.includes(source)); assert.match(request.prompt, /structured_output_format_invalid/)
    return JSON.stringify(rows)
  }) })
  assert.equal(result.status, 'complete'); assert.equal(JSON.stringify(material), original); assert.equal(result.repairDiagnostics, undefined)
})

test('Native冷续仅有草稿材料时同名缺测试发现不标记待P2', async t => {
  const f = await fixture(t), testPath = 'tests/future-export.test.mjs'
  const material = { source: JSON.stringify(rows), errors: [{
    code: 'missing-test-file', message: `AC-EXPORT-03 测试文件不存在：${testPath}`, severity: 'error' as const,
    nodeId: 'export-contract', path, line: 131, itemId: 'AC-EXPORT-03', relatedIds: ['REQ-EXPORT-01'],
  }] }
  const original = JSON.stringify(material)
  const disposition = { draftRepairDisposition: true } as const
  const input: ElaborationInput = { ...f.input, ...disposition, generationGuidance: ELABORATION_GENERATION_GUIDANCE, implementationWritePaths: [testPath], maxRepairs: 0 }
  const result = await elaborate(input, { draftMaterial: material, runner: f.run((_request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), material.source)
    return material.source
  }) })
  assert.equal(result.status, 'complete', JSON.stringify(result.failure))
  assert.equal(result.repairDiagnostics, undefined)
  assert.equal(JSON.stringify(material), original)
  const request = f.requests[0], draft = result.rounds[0].draft!
  assert.equal(readStageDraft(f.commonDir, draft, draft), material.source)
  const { diagnostics } = elaborationMaterialContext(f.commonDir, request, { binding: draft, worktree: request.worktree!, inputDigest: result.inputDigest })!
  assert.equal(diagnostics.priorDraft, null)
  assert.equal(diagnostics.runtimeFindings, undefined)
  assert.deepEqual(diagnostics.materialErrors, material.errors)
})

test('新P1请求单次传送同一组完整草稿和运行发现，历史请求继续按原绑定重放', async t => {
  const f = await fixture(t), invalid = draftRows(f.input.targets[0].source!)
  invalid.changes[0].tables.REQ[0].goal = '擅自改变导出业务目标'
  invalid.changes[0].tables.RULE[0].constraint = '擅自改变提交权限'
  const originalDraft = JSON.stringify(invalid), input = { ...f.input, mode: 'preserve_business' as const, maxRepairs: 0 }
  const failed = await elaborate(input, { runner: f.run(() => originalDraft) })
  const round = failed.rounds[0], draft = round.draft!, resultRef = writeEvidence(f.commonDir, failed)
  const originalResult = readEvidence(f.commonDir, resultRef)
  assert.ok(round.findings.length >= 2)
  assert.deepEqual(draft.errors, round.findings)
  const repairDiagnostics = { requestKey: input.requestKey, inputDigest: failed.inputDigest, resultRef, failure: failed.failure!, round }
  const run = f.run((_request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), originalDraft)
    return JSON.stringify(rows)
  })
  const runRepair = (repairInput: ElaborationInput) => elaborate(repairInput, { draft, repairDiagnostics, runner: run })
  const historical = { ...input, requestKey: 'historical-repair' }
  const historicalResult = await runRepair(historical), historicalRequest = f.requests[1]
  const current: ElaborationInput = { ...historical, requestKey: 'new-repair', sharedDraftDiagnostics: true }
  const repaired = await runRepair(current), currentRequest = f.requests[3]
  const binding = { binding: draft, worktree: currentRequest.worktree!, inputDigest: repaired.inputDigest }
  assert.equal(repaired.status, 'complete')
  assert.equal(repaired.inputDigest, historicalResult.inputDigest)
  assert.notEqual(currentRequest.inputDigest, historicalRequest.inputDigest)
  const oldDiagnostics = elaborationMaterialContext(f.commonDir, historicalRequest, binding)!.diagnostics
  const { runtimeFindings, ...diagnostics } = oldDiagnostics
  assert.deepEqual(runtimeFindings, round.findings)
  assert.deepEqual(elaborationMaterialContext(f.commonDir, currentRequest, binding)!.diagnostics, {
    ...diagnostics, runtimeFindingsRef: 'priorDraft.errors',
  })
  assert.ok(Buffer.byteLength(currentRequest.prompt) < Buffer.byteLength(historicalRequest.prompt))
  await runRepair(historical)
  await runRepair(current)
  assert.deepEqual({ ...f.requests[5], signal: undefined }, { ...historicalRequest, signal: undefined })
  assert.deepEqual({ ...f.requests[7], signal: undefined }, { ...currentRequest, signal: undefined })
  assert.deepEqual(readEvidence(f.commonDir, resultRef), originalResult)
})

test('草稿续修保留同码同文的具体finding定位和严重级别，历史短错误不改写', async t => {
  const f = await fixture(t), invalid = draftRows(f.input.targets[0].source!)
  invalid.changes[0].tables.REQ[0].goal = '擅自改变导出业务目标'
  invalid.changes[0].tables.RULE[0].constraint = '擅自改变提交权限'
  const input = { ...f.input, mode: 'preserve_business' as const, maxRepairs: 0 }
  const failed = await elaborate(input, { runner: f.run(() => JSON.stringify(invalid)) })
  const checkpoint = JSON.parse(readEvidence(f.commonDir, writeEvidence(f.commonDir, failed.rounds[0])).toString()) as ElaborationResult['rounds'][number]
  const concrete = checkpoint.findings.filter(issue => issue.code === 'refactor_business_meaning_changed')
  assert.ok(concrete.length >= 2, JSON.stringify(checkpoint.findings))
  assert.equal(new Set(concrete.map(issue => issue.message)).size, 1)
  assert.ok(new Set(concrete.map(issue => issue.itemId)).size >= 2)
  assert.deepEqual(checkpoint.draft!.errors, checkpoint.findings, '保存原finding，不丢path/itemId/severity')
  const legacyDraft = { ...structuredClone(checkpoint.draft!), errors: checkpoint.findings.map(({ code, message }) => ({ code, message })) }
  const legacyBytes = JSON.stringify(legacyDraft), inputDigest = failed.inputDigest
  const restored = await elaborate({ ...input, requestKey: 'diagnostic-next-attempt', sharedDraftDiagnostics: true }, {
    draft: legacyDraft,
    repairDiagnostics: { requestKey: input.requestKey, inputDigest, resultRef: writeEvidence(f.commonDir, failed), failure: failed.failure!, round: checkpoint },
    runner: f.run((request, workspace, draftPath) => {
      assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), JSON.stringify(invalid))
      assert.ok(request.prompt.includes(`"runtimeFindings":${JSON.stringify(checkpoint.findings)}`), '实际prompt携原轮完整定位')
      assert.ok(request.prompt.includes(`"errors":${JSON.stringify(legacyDraft.errors)}`), '历史短错误仍原样缺席定位')
      return JSON.stringify(rows)
    }),
  })
  assert.equal(restored.status, 'complete', JSON.stringify(restored.failure))
  assert.equal(JSON.stringify(legacyDraft), legacyBytes)
  assert.deepEqual(f.requests.slice(1).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
})

test('草稿边界拒绝错owner/schema/path/ref/OID/seed以及Spec、源码、测试和其他owner修改', async t => {
  const f = await fixture(t), result = await elaborate(f.input, { runner: f.run(() => JSON.stringify(rows)) }), draft = result.rounds[0].draft!
  for (const patch of [{ ownerDigest: 'e'.repeat(64) }, { schemaDigest: 'e'.repeat(64) }, { path: '../escape.json' }, { resultCommit: 'e'.repeat(40) }, { oid: 'e'.repeat(40) }, { seed: { ...draft.seed, tree: draft.resultTree } }, { seed: { ...draft.seed, baseCommit: `refs/spex-sync/seeds/${draft.seed.baseCommit}` } }]) {
    assert.throws(() => readStageDraft(f.commonDir, { ...draft, ...patch }, draft))
  }
  for (const modified of [path, 'src/export.js', 'tests/export.test.mjs', draft.path.replace(/\.json$/, '.schema.json'), `.spex-sync-drafts/${'e'.repeat(64)}.json`, `.spex-sync-diagnostics/${'e'.repeat(64)}/${path}`]) {
    const seed = stageWorktree(f.commonDir, f.snapshot.headCommit, f.snapshot.immutableTree, 'edit')
    const tree = overlayStageTree(f.commonDir, seed.tree, [{ path: draft.path, source: '{}' }, { path: modified, source: 'unauthorized\n' }]), head = stageWorktree(f.commonDir, seed.baseCommit, tree).baseCommit
    assert.throws(() => captureStageDraft(f.commonDir, seed, { worktree: { baseCommit: seed.baseCommit, baseTree: seed.tree, headCommit: head, tree, worktreePath: 'closed-worktree' } }, draft), /仅允许正常提交/)
  }
  assert.throws(() => overlayStageTree(f.commonDir, f.snapshot.immutableTree, [{ path: draft.path, source: '../outside', mode: '120000' }]), /普通文件/)
  const symlinkBytes = Buffer.from('../outside'), symlinkTree = writeTree(f.commonDir, [...readTree(f.commonDir, f.snapshot.immutableTree), { path: '.spex-sync-drafts', mode: '120000', oid: writeObject(f.commonDir, symlinkBytes), digest: contentHash(symlinkBytes) }])
  assert.throws(() => overlayStageTree(f.commonDir, symlinkTree, [{ path: draft.path, source: '{}' }]), /symlink/)
})


test('草稿业务schema合法但独审repair时继续原文件，审查错误不成为新事实或旧accept', async t => {
  const f = await fixture(t), firstText = JSON.stringify(rows)
  let generations = 0, reviews = 0
  const runner = f.run((request, workspace, draftPath) => {
    if (++generations === 2) {
      assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), firstText)
      assert.match(request.prompt, /draft-review-repair/); assert.ok(!request.prompt.includes(firstText))
    }
    return generations === 1 ? firstText : JSON.stringify({ ...rows, applicability: rows.applicability.map(item => ({ ...item, basis: '依据当前raw和冻结代码重新核实' })) })
  })
  const result = await elaborate(f.input, { runner: async request => {
    const native = await runner(request)
    if (request.purpose === 'elaboration_review' && ++reviews === 1) {
      const output = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [{ code: 'draft-review-repair', kind: 'repair', message: '须重新核实当前边界依据', affectedIds: ['REQ-EXPORT-01'], evidence: '冻结代码和原意', decision: '核实并保留raw、原政策和只读范围' }] }
      return { ...native, output, resultDigest: contentHash(JSON.stringify(output)) }
    }
    return native
  } })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.map(round => round.findings) }))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review', 'elaboration_generate', 'elaboration_review'])
  assert.ok(result.rounds[0].draft!.errors.some(issue => issue.code === 'draft-review-repair'))
  assert.equal(result.rounds[0].review!.verdict, 'repair'); assert.equal(result.rounds[1].review!.verdict, 'accept')
  assert.notEqual(result.rounds[0].traces[0].sessionId, result.rounds[1].traces[1].sessionId)
})

test('操作员P1复审绑定原Git候选，普通业务拒绝只重派独审', async t => {
  const f = await fixture(t), input = { ...f.input, maxRepairs: 0 }
  const review = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [{
    code: 'ac-test-evidence', kind: 'repair', affectedIds: ['AC-EXPORT-01'], message: '现有验收引用需核对',
    evidence: `${path} 的 test 引用与冻结用例不匹配`, decision: '核对候选与原测试',
  }] }
  const base = f.run(() => JSON.stringify(rows))
  const rejected = await elaborate(input, { runner: async request => {
    const result = await base(request)
    return request.purpose === 'elaboration_review' ? { ...result, output: review, resultDigest: contentHash(JSON.stringify(review)) } : result
  } })
  assert.equal(rejected.structurePassed, true)
  assert.equal(rejected.reviewPassed, false)
  assert.deepEqual(rejected.rounds[0].findings.filter(item => item.severity === 'error').map(item => item.code), ['ac-test-evidence'])
  const originalBytes = JSON.stringify(rejected), originalRequest = f.requests[1]
  const operatorDiagnostic = { ref: writeEvidence(f.commonDir, '原测试引用已核对'), text: '核对同一行的实际测试和源码字段', evidencePaths: [path] }
  const repairDiagnostics: ElaborationRepairDiagnostics = {
    requestKey: input.requestKey, inputDigest: rejected.inputDigest, resultRef: writeEvidence(f.commonDir, rejected),
    failure: rejected.failure!, round: rejected.rounds[0],
    settledReview: { kind: 'operator-challenge', operatorDiagnostic, prompt: originalRequest.prompt, worktree: originalRequest.worktree, schema: originalRequest.schema },
  }
  const changed = { ...repairDiagnostics, round: { ...repairDiagnostics.round, candidateDigest: 'e'.repeat(64) } }
  await assert.rejects(elaborate({ ...input, requestKey: 'challenged-other-candidate' }, {
    repairDiagnostics: changed, runner: async () => assert.fail('其他候选不取得授权'),
  }), { code: 'review_retry_binding' })
  const restored = await elaborate({ ...input, requestKey: 'operator-challenge' }, {
    repairDiagnostics, loadDraftMaterial: () => assert.fail('候选不可被其他草稿覆盖'),
    runner: f.run(() => assert.fail('只重新派发独审')),
  })
  assert.equal(restored.status, 'complete', JSON.stringify(restored.failure))
  assert.equal(restored.candidateDigest, rejected.candidateDigest)
  assert.deepEqual(restored.rounds[0].traces[0], rejected.rounds[0].traces[0])
  assert.notEqual(restored.rounds[0].traces[1].sessionId, rejected.rounds[0].traces[1].sessionId)
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review', 'elaboration_review'])
  assert.deepEqual(f.requests[2].worktree, originalRequest.worktree)
  assert.deepEqual(f.requests[2].schema, originalRequest.schema)
  assert.ok(f.requests[2].prompt.includes(operatorDiagnostic.ref.sha256))
  assert.ok(f.requests[2].prompt.includes(operatorDiagnostic.text))
  assert.ok(f.requests[2].prompt.includes(JSON.stringify(review)))
  assert.equal(JSON.stringify(rejected), originalBytes)
  for (const invalid of ['independence', 'boundary'] as const) {
    const before = f.requests.length
    const refused = await elaborate({ ...input, maxRepairs: 2, requestKey: `operator-challenge-${invalid}` }, {
      repairDiagnostics, runner: async request => {
        assert.equal(request.purpose, 'elaboration_review', '无有效新独审时不派作者')
        const native = await f.run(() => assert.fail('无有效新独审时不写稿'))(request)
        const output = invalid === 'boundary' ? { ...review, checkedBoundaries: [review.checkedBoundaries[1], ...review.checkedBoundaries.slice(1)] } : review
        const previous = rejected.rounds[0].traces[1]
        return { ...native, ...(invalid === 'independence' ? { sessionId: previous.sessionId, threadId: previous.threadId, turnId: previous.turnId } : {}), output, resultDigest: contentHash(JSON.stringify(output)) }
      },
    })
    assert.equal(refused.failure?.code, 'p1_challenge_review_invalid')
    assert.equal(refused.structurePassed, true)
    assert.equal(refused.reviewPassed, false)
    assert.equal(refused.candidateDigest, rejected.candidateDigest)
    assert.equal(refused.rounds[0].draft?.oid, rejected.rounds[0].draft?.oid)
    assert.ok(refused.rounds[0].findings.some(item => item.code === (invalid === 'independence' ? 'review_not_independent' : 'review_boundary_missing')))
    assert.deepEqual(f.requests.slice(before).map(request => request.purpose), ['elaboration_review'])
  }
  const firstRetry = f.requests.length
  const interrupted = await elaborate({ ...input, requestKey: 'operator-challenge-prelaunch' }, {
    repairDiagnostics,
    runner: async request => {
      assert.equal(request.purpose, 'elaboration_review')
      await f.run(() => assert.fail('未启动独审不重派作者'))(request)
      throw Object.assign(new Error('review CLI did not start'), { code: 'failed' })
    },
  })
  assert.equal(interrupted.structurePassed, true)
  assert.equal(interrupted.reviewPassed, false)
  assert.equal(interrupted.rounds[0].reviewOutput, null)
  const unsuccessful = f.requests[firstRetry]
  assert.ok(unsuccessful.prompt.includes(JSON.stringify(review)))
  const resumed = await elaborate({ ...input, requestKey: 'operator-challenge-prelaunch-recover' }, {
    repairDiagnostics: {
      requestKey: 'operator-challenge-prelaunch', inputDigest: interrupted.inputDigest,
      resultRef: writeEvidence(f.commonDir, interrupted), failure: interrupted.failure!, round: interrupted.rounds[0],
      settledReview: {
        kind: 'unstarted', operatorDiagnostic, prompt: unsuccessful.prompt,
        worktree: unsuccessful.worktree, schema: unsuccessful.schema,
      },
    },
    runner: f.run(() => assert.fail('续审只派新的独立审查')),
  })
  assert.equal(resumed.reviewPassed, true, JSON.stringify(resumed.failure))
  assert.equal(resumed.candidateDigest, rejected.candidateDigest)
  assert.deepEqual(resumed.rounds[0].traces[0], rejected.rounds[0].traces[0])
  assert.deepEqual(f.requests.slice(firstRetry).map(request => request.purpose), ['elaboration_review', 'elaboration_review'])
  assert.deepEqual(f.requests[firstRetry + 1].worktree, unsuccessful.worktree)
  assert.equal(f.requests[firstRetry + 1].prompt, unsuccessful.prompt, '保留原独审发现、操作者诊断和冻结候选')
})

test('冻结owner的非法repair跨请求只续独审，原Git稿和候选不变，取消不派发', async t => {
  const f = await fixture(t), sha = contentHash('current unaffected analysis')
  const analysis: CodeBehaviorAnalysis = { version: 'code-behavior-v1', inputId: f.snapshot.id, baselinePairId: null, composedDigest: sha, readSetDigest: sha, policyDigest: sha, inputDigest: sha, changes: [], findings: [], facts: [], authorizedChanges: [], nodeChanges: [], newNodes: [], resolutions: [], traces: [], reviewPassed: true }
  const input = { ...f.input, maxRepairs: 0, analysis: { analysis, ref: { sha256: contentHash(JSON.stringify(analysis)) } } }
  const rawReview = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [{ code: 'arbitrary-history-prose', kind: 'repair', message: '旧轮实现待写和5/5进度文案不符合冻结实现7/7；业务行不必修改', affectedIds: ['RULE-EXPORT-01'], evidence: `${path}:3及:26旧desc/prose`, decision: '仅改未变owner的desc/prose和运行计数，业务行保留' }] }
  const base = f.run(() => JSON.stringify(rows))
  const failed = await elaborate(input, { runner: async request => {
    const result = await base(request)
    return request.purpose === 'elaboration_review' ? { ...result, output: rawReview, resultDigest: contentHash(JSON.stringify(rawReview)) } : result
  } })
  assert.equal(failed.status, 'exhausted'); assert.equal(failed.structurePassed, true); assert.equal(failed.reviewPassed, false)
  const original = JSON.stringify(failed), round = failed.rounds[0], draft = structuredClone(round.draft!), draftText = readStageDraft(f.commonDir, draft, draft)
  const repairDiagnostics = { requestKey: input.requestKey, inputDigest: failed.inputDigest, resultRef: writeEvidence(f.commonDir, failed), failure: failed.failure!, round }
  const cancelled = await elaborate({ ...input, requestKey: 'scope-review-cancelled', signal: AbortSignal.abort() }, { draft, repairDiagnostics, runner: async () => assert.fail('取消后不得派发') })
  assert.equal(cancelled.status, 'cancelled')
  for (const patch of [{ schemaDigest: 'e'.repeat(64) }, { oid: 'e'.repeat(40) }]) {
    await assert.rejects(elaborate({ ...input, requestKey: 'scope-review-corrupt' }, { draft: { ...draft, ...patch }, repairDiagnostics, runner: async () => assert.fail('损坏原稿不得派发') }))
  }
  await assert.rejects(elaborate({ ...input, requestKey: 'scope-review-corrupt-source' }, { draft, repairDiagnostics: { ...repairDiagnostics, round: { ...round, draft: { ...draft, sourceInputId: 'foreign-input' } } }, runner: async () => assert.fail('异source生成资格不得派发') }), /source input/)
  for (const corrupt of ['generation-trace', 'candidate-digest', 'review-output'] as const) {
    const bad = structuredClone(repairDiagnostics)
    if (corrupt === 'generation-trace') bad.round.traces[0].resultDigest = 'e'.repeat(64)
    else if (corrupt === 'candidate-digest') bad.round.candidateDigest = 'e'.repeat(64)
    else bad.round.reviewOutput = { ...rawReview, findings: [] }
    await assert.rejects(elaborate({ ...input, requestKey: `scope-review-${corrupt}` }, { draft, repairDiagnostics: bad, runner: async () => assert.fail('身份摘要损坏不得fallback生成') }), { code: 'review_retry_binding' })
  }
  await assert.rejects(elaborate({ ...input, requestKey: 'scope-review-new-analysis', analysis: { ...input.analysis, ref: { sha256: 'e'.repeat(64) } } }, { draft, repairDiagnostics, runner: async () => assert.fail('异分析不得派发') }), /同一业务输入/)
  const before = f.requests.length
  const restored = await elaborate({ ...input, requestKey: 'scope-review-fresh', generationGuidance: ELABORATION_GENERATION_GUIDANCE }, { draft, repairDiagnostics, loadDraftMaterial: () => assert.fail('合法候选只续独审，不读物理材料覆盖'), runner: f.run(() => assert.fail('同一合法Git稿不得重新生成')) })
  assert.equal(restored.status, 'complete', JSON.stringify(restored.failure))
  assert.deepEqual(f.requests.slice(before).map(request => request.purpose), ['elaboration_review'])
  assert.match(f.requests.at(-1)!.prompt, /review_scope/); assert.ok(f.requests.at(-1)!.prompt.includes(JSON.stringify(rawReview)))
  assert.match(f.requests.at(-1)!.prompt, /包装测试只有实际声明稳定ID、确实运行并覆盖本条断言才可引用/)
  assert.deepEqual(f.requests.at(-1)!.schema, f.requests[1].schema)
  assert.deepEqual(restored.rounds[0].traces[0], round.traces[0]); assert.deepEqual(restored.rounds[0].draft, { ...draft, errors: restored.rounds[0].findings })
  assert.equal(restored.candidateDigest, failed.candidateDigest); assert.deepEqual(restored.changes, failed.changes)
  assert.equal(readStageDraft(f.commonDir, draft, draft), draftText); assert.equal(JSON.stringify(failed), original)
  const reviewEntries = readTree(f.commonDir, f.requests.at(-1)!.worktree!.tree)
  assert.deepEqual(reviewEntries.filter(entry => !entry.path.startsWith('.spec/')), readTree(f.commonDir, f.snapshot.immutableTree).filter(entry => !entry.path.startsWith('.spec/')), '源码/tests全部path/mode/OID与absence保持')
})

for (const variant of ['scope-only', 'mixed'] as const) test(`Native纯父接口 scope-v2 续审保留原Git候选 variant=${variant}`, async t => {
  const f = await fixture(t), parentPath = '.spec/export/spec.md', parentId = 'REQ-PARENT-01'
  const raw = '重复导出请求必须保留首次结果，具体下载由子叶实现。'
  const parent = `---\ntitle: 上层接口\n---\n## raw source\n\n${raw}\n`
  writeFileSync(join(f.root, parentPath), parent)
  git(f.root, 'add', parentPath); git(f.root, 'commit', '-m', '冻结纯父接口原意')
  const snapshot = await captureInputSnapshot(f.root)
  const input: ElaborationInput = {
    ...f.input, requestKey: 'parent-interface-legacy-review', maxRepairs: 0, phase: 'interface_seed', parentInterfaceReview: true,
    historyInput: snapshot, worktree: stageWorktree(f.commonDir, snapshot.headCommit, snapshot.immutableTree),
    intent: { nodeId: 'export', rawSource: raw }, targets: [{ nodeId: 'export', path: parentPath, source: parent, sourceDigest: contentHash(parent) }], context: [],
  }
  const built = `${parent.replace('title: 上层接口', 'title: 上层接口\ncontract-schema: sync-v1')}\n## expanded spec\n\n### REQ\n\n| id | goal | source | constraints | success | depends-on |\n| --- | --- | --- | --- | --- | --- |\n| ${parentId} | 导出结果可用 | user:raw | 保留已有导出结果 | 可以查询原结果 | - |\n`
  const firstText = JSON.stringify(draftRows(built))
  const issue = { code: 'implementation-review', kind: 'repair', affectedIds: [parentId], message: '子叶的下载实现尚未提交', evidence: 'src/export.js#ExportService 尚未实施候选父层说明的下载效果', decision: '检查子叶的下载实现和 tests/export.test.mjs#AC-EXPORT-03' }
  const businessIssue = { code: 'parent-missing-repeat-constraint', kind: 'repair', affectedIds: [parentId], message: '父接口漏写重复请求不得覆盖首次结果', evidence: `${parentPath}#raw source 明确要求保留首次结果`, decision: '补全父接口对重复请求的共享约束，保持子叶职责' }
  const rawReview = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: variant === 'mixed' ? [issue, businessIssue] : [issue] }
  const run = f.run(() => firstText)
  const failed = await elaborate(input, { runner: async request => {
    const result = await run(request)
    return request.purpose === 'elaboration_review' ? { ...result, output: rawReview, resultDigest: contentHash(JSON.stringify(rawReview)) } : result
  } })
  assert.equal(failed.structurePassed, true, JSON.stringify(failed.rounds[0].findings))
  assert.equal(failed.status, 'exhausted'); assert.equal(failed.reviewPassed, false)
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  const originalReviewRequest = f.requests[1], round = failed.rounds[0], draft = round.draft!
  assert.match(originalReviewRequest.prompt, /完整子叶独审核实现和验收绑定/)
  assert.deepEqual(round.findings.filter(item => item.severity === 'error').map(item => item.code), variant === 'mixed' ? ['review_implementation_binding', businessIssue.code] : ['review_implementation_binding'])
  assert.deepEqual(round.reviewOutput, rawReview)
  assert.equal(round.review!.verdict, 'repair')
  assert.equal(round.candidateDigest, failed.candidateDigest)
  assert.equal(round.review!.candidateDigest, round.candidateDigest)
  assert.deepEqual(round.traces.map(trace => trace.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.equal(round.traces[1].resultDigest, contentHash(JSON.stringify(rawReview)))
  assert.equal(readStageDraft(f.commonDir, draft, draft), firstText)
  const originalResult = JSON.stringify(failed)
  const repairDiagnostics = { requestKey: input.requestKey, inputDigest: failed.inputDigest, resultRef: writeEvidence(f.commonDir, failed), failure: failed.failure!, round }
  if (variant === 'scope-only') {
    const legacy = await elaborate({ ...input, requestKey: 'parent-interface-legacy-retry' }, { draft, repairDiagnostics, runner: f.run(() => {
      throw Object.assign(new Error('已观测旧协议重新生成'), { code: 'fixture_stop' })
    }) })
    assert.equal(legacy.failure?.code, 'fixture_stop')
    assert.equal(legacy.reviewPassed, false)
    assert.deepEqual(f.requests.slice(2).map(request => request.purpose), ['elaboration_generate'])
  }
  const { prompt, schema, worktree } = originalReviewRequest
  const completedReviewDiagnostics = {
    ...repairDiagnostics, settledReview: { kind: 'implementation-binding' as const, prompt, schema, worktree },
  }
  const next = { ...input, requestKey: 'parent-interface-scope-v2', parentInterfaceReview: 'scope-v2' as const }
  const newText = JSON.stringify(draftRows(built.replace('保留已有导出结果', '重复请求时保留首次结果且不得覆盖')))
  const start = f.requests.length
  const restored = await elaborate(next, { draft, repairDiagnostics: variant === 'mixed' ? repairDiagnostics : completedReviewDiagnostics, runner: f.run((_request, workspace, draftPath) => {
    assert.equal(variant, 'mixed', '只有真实父层业务修复才可重派生成')
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), firstText)
    return newText
  }) })
  const requests = f.requests.slice(start)
  assert.deepEqual(requests.map(request => request.purpose), variant === 'mixed' ? ['elaboration_generate', 'elaboration_review'] : ['elaboration_review'])
  assert.equal(restored.status, 'interface_seed', JSON.stringify(restored.failure))
  assert.equal(restored.reviewPassed, true)
  const newRound = restored.rounds[0], newRequest = requests.at(-1)!
  assert.equal(newRound.review!.verdict, 'accept')
  for (const trace of round.traces) {
    assert.notEqual(newRound.traces[1].sessionId, trace.sessionId)
    assert.notEqual(newRound.traces[1].threadId, trace.threadId)
  }
  const readonlyEntries = (tree: string) => readTree(f.commonDir, tree).filter(entry => entry.path !== parentPath)
  assert.deepEqual(readonlyEntries(newRequest.worktree!.tree), readonlyEntries(snapshot.immutableTree), '子叶、源码和测试对象逐路径保持')
  assert.equal(readStageDraft(f.commonDir, draft, draft), firstText)
  assert.equal(readEvidence(f.commonDir, repairDiagnostics.resultRef).toString('utf8'), originalResult)
  assert.equal(JSON.stringify(failed), originalResult)
  if (variant === 'mixed') {
    assert.notEqual(restored.candidateDigest, failed.candidateDigest)
    assert.equal(readStageDraft(f.commonDir, newRound.draft!, newRound.draft!), newText)
    assert.match(restored.changes[0].source, /重复请求时保留首次结果且不得覆盖/)
    return
  }
  assert.deepEqual(newRequest.worktree, originalReviewRequest.worktree)
  assert.deepEqual(newRequest.schema, originalReviewRequest.schema)
  assert.ok(newRequest.prompt.includes(JSON.stringify(rawReview)), '新独审核保完整原拒绝JSON')
  assert.match(newRequest.prompt, /本轮禁止仅因候选中正确的业务义务.*implementation-review或判repair/)
  assert.doesNotMatch(newRequest.prompt, /必须保留要求并修实现/)
  assert.equal(restored.candidateDigest, failed.candidateDigest)
  assert.deepEqual(newRound.candidate, round.candidate)
  assert.deepEqual(restored.changes, failed.changes)
  assert.deepEqual(newRound.traces[0], round.traces[0])
  assert.deepEqual(newRound.draft, { ...draft, errors: newRound.findings })
  const before = f.requests.length
  for (const corrupt of ['source', 'draft', 'candidate', 'review-seed'] as const) {
    const bad = structuredClone(completedReviewDiagnostics)
    if (corrupt === 'source') bad.round.draft!.sourceInputId = 'foreign-source'
    else if (corrupt === 'draft') bad.round.draft!.oid = 'e'.repeat(40)
    else if (corrupt === 'candidate') bad.round.candidateDigest = 'e'.repeat(64)
    else bad.settledReview.worktree = input.worktree
    await assert.rejects(elaborate({ ...next, requestKey: `parent-interface-invalid-${corrupt}` }, { draft, repairDiagnostics: bad, runner: f.run(() => assert.fail('失配原件不得派发')) }), corrupt === 'source' ? /source input/ : corrupt === 'draft' ? /草稿Git对象身份/ : { code: 'review_retry_binding' })
    assert.equal(f.requests.length, before)
  }
  const oldReviewer = round.traces[1], review = f.run(() => assert.fail('独审身份复用不得触发生成'))
  const reused = await elaborate({ ...next, requestKey: 'parent-interface-reused-reviewer' }, { draft, repairDiagnostics: completedReviewDiagnostics, runner: async request => {
    const result = await review(request)
    return { ...result, sessionId: oldReviewer.sessionId, threadId: oldReviewer.threadId }
  } })
  assert.deepEqual(f.requests.slice(before).map(request => request.purpose), ['elaboration_review'])
  assert.equal(reused.reviewPassed, false)
  assert.ok(reused.rounds[0].findings.some(item => item.code === 'review_not_independent'))
})

test('分区checkpoint按owner承接草稿且跨父输入重派；当前局部accept缓存摘要失配仍拒绝', async t => {
  const { elaborateSyncPartitions } = await import('./partition-execution.js')
  const f = await fixture(t), paths = readTree(f.commonDir, f.snapshot.immutableTree).map(entry => entry.path)
  const plan: import('./partitioning.js').SyncPartitionPlan = { version: 'sync-partitions-v1', digest: 'draft-plan', expectedPaths: ['src/export.js'], dependencies: [], partitions: [{ id: 'draft-owner', intentNodeId: 'export-contract', targets: [{ nodeId: 'export-contract', path }], readPaths: paths, writePaths: [path], sourcePaths: ['src/export.js'], changedPaths: ['src/export.js'], contextNodeIds: ['ancestor'], contractIds: [], flowIds: [], readBytes: 100, readLimitBytes: 524288, oversizedReads: [] }] }
  let local: Omit<import('./elaboration-types.js').ElaborationResult, 'contracts' | 'graph' | 'coverage'> | undefined
  const save = (key: string, value: unknown) => { if (key === 'partition:draft-owner:elaboration') local = structuredClone(value) as NonNullable<typeof local>; return writeEvidence(f.commonDir, value) }
  const first = await elaborateSyncPartitions({ ...f.input, maxRepairs: 0 }, plan, 1, { load: () => null, save }, f.run(() => '{ invalid owner draft'))
  assert.equal(first.status, 'exhausted'); const draft = local!.rounds[0].draft!, priorDigest = local!.inputDigest
  let draftsLoaded = 0, acceptChecked = 0
  const secondInput = { ...f.input, requestKey: 'next-partition-attempt', context: [{ nodeId: 'ancestor', path: ancestorPath, source: ancestor('已审新祖先') }], maxRepairs: 0 }
  const second = await elaborateSyncPartitions(secondInput, plan, 1, { load: () => null, save,
    loadAcceptedElaboration: (_key, _binding, inputDigest) => { acceptChecked++; assert.notEqual(inputDigest, priorDigest); return null },
    loadElaborationDraft: (key, binding) => { draftsLoaded++; assert.equal(key, 'partition:draft-owner:elaboration'); assert.equal(binding.partitionId, 'draft-owner'); return draft },
  }, f.run((_request, workspace, draftPath) => { assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), '{ invalid owner draft'); assert.equal(readFileSync(join(workspace, ancestorPath), 'utf8'), ancestor('已审新祖先')); return JSON.stringify(rows) }))
  assert.equal(second.status, 'complete', JSON.stringify({ failure: second.failure, rounds: second.rounds.map(round => round.findings) })); assert.equal(draftsLoaded, 1); assert.equal(acceptChecked, 1)
  assert.equal(local!.rounds[0].draft!.ownerDigest, draft.ownerDigest)
  const calls = f.requests.length
  await assert.rejects(elaborateSyncPartitions({ ...secondInput, context: [{ nodeId: 'ancestor', path: ancestorPath, source: ancestor('再次变化') }] }, plan, 1, { load: <T>(key: string) => key === 'partition:draft-owner:elaboration' ? structuredClone(local) as T : null, save }, f.run(() => { throw new Error('不能派发') })), /当前完整局部输入/)
  assert.equal(f.requests.length, calls)
})

test('仅summary而无指定草稿的真实提交不能通过，也不伪造Native rejected final', async t => {
  const f = await fixture(t)
  const result = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: async request => {
    const workspace = join(f.root, 'uncommitted-summary')
    git(f.root, 'worktree', 'add', '--detach', workspace, request.worktree!.baseCommit)
    const output = { summary: '声称完成' }
    return { sessionId: 'summary-session', threadId: 'summary-thread', turnId: 'turn', output, resultDigest: contentHash(JSON.stringify(output)), worktree: nativeWorktreeResult(workspace, request.worktree!) }
  } })
  assert.equal(result.status, 'failed'); assert.match(result.failure!.message, /仅允许正常提交/)
  assert.equal(result.rounds[0].draft, undefined); assert.equal(result.rounds[0].rejectedOutput, undefined); assert.equal(result.rounds[0].candidate, null)
})


test('已有真实Git结果而小回执schema失败时保留非权威草稿，不伪造Native成功', async t => {
  const f = await fixture(t), text = JSON.stringify(rows), committed = f.run(() => text)
  const failed = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: async request => {
    const actual = await committed(request), output = { invalidReceipt: '小回执格式错误' }
    return { ...actual, output, resultDigest: contentHash(JSON.stringify(output)) }
  } })
  assert.equal(failed.status, 'failed'); assert.match(failed.failure!.message, /summary回执不符合schema/)
  assert.equal(failed.rounds[0].candidate, null); assert.equal(failed.rounds[0].rejectedOutput, undefined)
  const draft = failed.rounds[0].draft!
  assert.ok(draft, '已提交且具有精确失败Git见证的草稿不能丢失')
  assert.equal(readStageDraft(f.commonDir, draft, draft), text)
  const next = await elaborate({ ...f.input, requestKey: 'retry-invalid-receipt', maxRepairs: 0 }, { draft, runner: f.run((_request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), text)
    return JSON.stringify({ ...rows, applicability: rows.applicability.map(item => ({ ...item, basis: '保留原草稿并核实当前输入' })) })
  }) })
  assert.equal(next.status, 'complete'); assert.equal(failed.structurePassed, false); assert.equal(failed.reviewPassed, false)
})


test('已认证且停稳Native坏小回执附实际Git失败见证时，只保留草稿并在下一真实编辑续修', async t => {
  const f = await fixture(t), draftBytes = `{ actual business draft${'x'.repeat(38_000)}`, rejectedReceipt = 'BROKEN_SMALL_RECEIPT', committed = f.run(() => draftBytes)
  const failed = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: async request => {
    const actual = await committed(request)
    throw new StructuredSessionError('structured_output_format_invalid', '原Native小回执格式错误且已停稳', {
      sessionId: actual.sessionId, threadId: actual.threadId, turnId: actual.turnId, failedWorktree: actual.worktree,
      rejectedOutput: rejectedFinalOutput(rejectedReceipt, nativeWorktreePrompt(request.prompt, request.worktree!), request, actual),
    })
  } })
  assert.equal(failed.status, 'failed'); assert.equal(failed.failure!.code, 'structured_output_format_invalid')
  assert.equal(failed.rounds[0].output, null); assert.equal(failed.rounds[0].candidate, null); assert.equal(failed.rounds[0].traces.length, 0)
  assert.equal(failed.rounds[0].rejectedOutput!.text, rejectedReceipt)
  const draft = failed.rounds[0].draft!
  assert.ok(draft, '已提交且具有精确失败Git见证的草稿不能丢失')
  assert.equal(readStageDraft(f.commonDir, draft, draft), draftBytes)
  const original = JSON.stringify(failed)
  const next = await elaborate({ ...f.input, requestKey: 'retry-native-failed-receipt', maxRepairs: 0 }, { draft, runner: f.run((request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), draftBytes)
    assert.match(request.prompt, /structured_output_format_invalid/); assert.ok(!request.prompt.includes(draftBytes)); assert.ok(!request.prompt.includes(rejectedReceipt))
    return JSON.stringify(rows)
  }) })
  assert.equal(next.status, 'complete'); assert.equal(JSON.stringify(failed), original)
  assert.equal(next.rounds[0].draft!.path, draft.path)
})

test('validation-only续修明确允许正常empty commit，hooks实跑且不制造业务diff', async t => {
  const f = await fixture(t), text = JSON.stringify(rows), committed = f.run(() => text)
  const hookPath = join(f.commonDir, 'hooks/pre-commit'), hookLog = join(f.commonDir, 'draft-validation-hook.log')
  writeFileSync(hookPath, '#!/bin/sh\nprintf "ran\\n" >> "$(git rev-parse --git-common-dir)/draft-validation-hook.log"\n'); chmodSync(hookPath, 0o755)
  const failed = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: async request => {
    const actual = await committed(request), output = { invalidReceipt: '只需修正小回执，业务稿合法' }
    return { ...actual, output, resultDigest: contentHash(JSON.stringify(output)) }
  } })
  const next = await elaborate({ ...f.input, requestKey: 'validation-only', maxRepairs: 0 }, { draft: failed.rounds[0].draft!, runner: f.run((request, workspace, draftPath) => {
    assert.match(request.prompt, /git commit --allow-empty/); assert.match(request.prompt, /hooks/); assert.match(request.prompt, /不要造业务diff/)
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), text)
    return text
  }) })
  assert.equal(next.status, 'complete', JSON.stringify(next.failure))
  const draft = next.rounds[0].draft!
  assert.notEqual(draft.resultCommit, draft.seed.baseCommit); assert.equal(draft.resultTree, draft.seed.tree)
  assert.equal(readFileSync(hookLog, 'utf8'), 'ran\nran\n')
})

test('tagged draft saved/accepted冷缓存重核Git及body候选绑定，历史坏稿不误当成功schema', async t => {
  const { elaborateSyncPartitions } = await import('./partition-execution.js')
  const f = await fixture(t), paths = readTree(f.commonDir, f.snapshot.immutableTree).map(entry => entry.path)
  const plan: import('./partitioning.js').SyncPartitionPlan = { version: 'sync-partitions-v1', digest: 'cache-draft-plan', expectedPaths: ['src/export.js'], dependencies: [], partitions: [{ id: 'draft-owner', intentNodeId: 'export-contract', targets: [{ nodeId: 'export-contract', path }], readPaths: paths, writePaths: [path], sourcePaths: ['src/export.js'], changedPaths: ['src/export.js'], contextNodeIds: ['ancestor'], contractIds: [], flowIds: [], readBytes: 100, readLimitBytes: 524288, oversizedReads: [] }] }
  type Local = Omit<import('./elaboration-types.js').ElaborationResult, 'contracts' | 'graph' | 'coverage'>
  let local: Local | undefined, generation = 0
  const key = 'partition:draft-owner:elaboration', save = (name: string, value: unknown) => { if (name === key) local = structuredClone(value) as Local; return writeEvidence(f.commonDir, value) }
  const first = await elaborateSyncPartitions(f.input, plan, 1, { load: () => null, save }, f.run(() => ++generation === 1 ? '{ historical syntax failure' : JSON.stringify(rows)))
  assert.equal(first.status, 'complete'); assert.equal(local!.rounds.length, 2)
  const approved = structuredClone(local!), calls = f.requests.length
  for (const workspace of f.workspaces) git(f.root, 'worktree', 'remove', workspace)
  const replay = (cached: Local, kind: 'saved' | 'accepted') => elaborateSyncPartitions(f.input, plan, 1, {
    load: <T>(name: string) => kind === 'saved' && name === key ? structuredClone(cached) as T : null,
    elaborationDraftTagged: () => true, // 原source首次生成前冻结的协议stage；不是当前input补签
    loadAcceptedElaboration: () => kind === 'accepted' ? structuredClone(cached) : null, save: (_name, value) => writeEvidence(f.commonDir, value),
  }, async () => { throw new Error('缓存验证不得重开模型') })
  for (const kind of ['saved', 'accepted'] as const) {
    assert.equal((await replay(approved, kind)).status, 'complete')
    for (const patch of ['owner', 'schema', 'source', 'oid', 'missing-draft', 'candidate'] as const) {
      const bad = structuredClone(approved), round = bad.rounds.at(-1)!
      if (patch === 'owner') round.draft!.ownerDigest = 'e'.repeat(64)
      if (patch === 'schema') round.draft!.schemaDigest = 'e'.repeat(64)
      if (patch === 'source') round.draft!.sourceInputId = 'e'.repeat(64)
      if (patch === 'oid') round.draft!.oid = 'e'.repeat(40)
      if (patch === 'missing-draft') for (const item of bad.rounds) delete item.draft
      if (patch === 'candidate') round.candidate!.changes[0].source += '\n伪造与Git正文不同的候选\n'
      await assert.rejects(replay(bad, kind), `${kind}/${patch}不能作为已审缓存通过`)
    }
    const draft = approved.rounds.at(-1)!.draft!, ref = `refs/spex-sync/drafts/${draft.ownerDigest}/${draft.resultCommit}`
    git(f.root, 'update-ref', '-d', ref)
    await assert.rejects(replay(approved, kind), `${kind}/缺失Git保活ref必须拒绝`)
    git(f.root, 'update-ref', ref, draft.resultCommit)
  }
  assert.equal(f.requests.length, calls)
})


for (const kind of ['saved', 'accepted'] as const) test(`${kind}旧ready缓存按原local空analysis失效，兄弟全局REQ影响不扩权且真实Git原稿继续修`, async t => {
  const f = await fixture(t), source = f.input.targets[0].source!
  const analysis: CodeBehaviorAnalysis = { version: 'code-behavior-v1', inputId: f.snapshot.id, baselinePairId: null, composedDigest: 'a'.repeat(64), readSetDigest: 'a'.repeat(64), policyDigest: 'a'.repeat(64), inputDigest: 'a'.repeat(64), changes: [], findings: [], facts: [], authorizedChanges: [], nodeChanges: [], newNodes: [], resolutions: [], traces: [], reviewPassed: true }
  const localAnalysis: CodeBehaviorEvidence = { ref: writeEvidence(f.commonDir, analysis), analysis }, partitionId = 'scope-cache-owner', planDigest = contentHash('scope-cache-plan')
  const combined = { ...analysis, changes: [{ id: 'sibling-change', kind: 'allowed_change' as const, paths: ['src/sibling.js'], affectedIds: ['REQ-EXPORT-01'], ruleIds: ['REQ-EXPORT-01'], originalIntent: '兄弟承接祖先要求', previousBehavior: '旧兄弟行为', sourceBehavior: '当前兄弟行为', deliveryBehavior: '当前兄弟行为', evidence: '兄弟变化不授权此owner文案', counterexample: '本owner没有代码变化' }], partitionEvidence: [{ partitionId, changedPaths: [], analysisRef: localAnalysis.ref, analysis }] }
  f.input.analysis = { analysis: combined, ref: writeEvidence(f.commonDir, combined) }
  const plan: SyncPartitionPlan = { version: 'sync-partitions-v1', digest: planDigest, expectedPaths: [], dependencies: [], partitions: [{ id: partitionId, intentNodeId: 'export-contract', targets: [{ nodeId: 'export-contract', path }], readPaths: readTree(f.commonDir, f.snapshot.immutableTree).map(entry => entry.path), writePaths: [path], sourcePaths: ['src/export.js'], changedPaths: [], contextNodeIds: ['ancestor'], contractIds: [], flowIds: [], readBytes: 100, readLimitBytes: 524288, oversizedReads: [] }] }
  type Local = Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>
  const key = `partition:${partitionId}:elaboration`, output = draftRows(source)
  output.changes[0].title = '旧版本已接受但本区未受影响的标题'
  const bytes = JSON.stringify(output)
  let captured: Local | undefined
  await elaborateSyncPartitions(f.input, plan, 1, { load: () => null, save: (name, value) => { if (name === key) captured = structuredClone(value) as Local; return writeEvidence(f.commonDir, value) } }, f.run(() => bytes))
  assert.ok(captured); assert.equal(captured.reviewPassed, false)
  const localInput: ElaborationInput = { ...f.input, analysis: localAnalysis, partitionBinding: { planDigest, partitionId, analysisRef: f.input.analysis.ref }, validationScope: 'partition_local', authorizedChanges: [] }
  assert.equal(freezeElaborationInput(localInput).inputDigest, captured.inputDigest)
  const candidate = renderElaboration(localInput, bindElaborationTargets(localInput, output), captured.inputDigest), candidateDigest = contentHash(JSON.stringify(candidate))
  // 旧版本已审回执是显式测试夹具；真实Git稿、schema及渲染身份仍逐项绑定，生产不改历史原件。
  const old: Local = { ...captured, status: 'complete', structurePassed: true, reviewPassed: true, candidateDigest, changes: candidate.changes.map(change => ({ ...change, contentDigest: contentHash(change.source) })), rounds: [{ ...captured.rounds[0], findings: [], candidate, candidateDigest, draft: { ...captured.rounds[0].draft!, errors: [] }, reviewOutput: { verdict: 'accept', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [] }, review: { inputDigest: captured.inputDigest, candidateDigest, verdict: 'accept', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [] } }] }
  const original = JSON.stringify(old), draft = old.rounds[0].draft!
  assert.equal(readStageDraft(f.commonDir, draft, draft), bytes)
  assert.equal(sealPartitionedElaboration(f.input, old.changes, candidate.applicability).seal.passed, true, '全局兄弟影响不能代替本区缓存资格')
  let resumed = 0
  const result = await elaborateSyncPartitions(f.input, plan, 1, {
    load: <T>(name: string) => kind === 'saved' && name === key ? structuredClone(old) as T : null,
    loadAcceptedElaboration: () => kind === 'accepted' ? structuredClone(old) : null,
    loadElaborationDraft: kind === 'accepted' ? () => structuredClone(draft) : undefined,
    elaborationDraftTagged: () => true,
    save: (_name, value) => writeEvidence(f.commonDir, value),
  }, f.run((request, workspace, draftPath) => {
    resumed++
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), bytes, '不能丢弃已认证旧稿从零开始')
    assert.match(request.prompt, /rows_patch/)
    return JSON.stringify(rows)
  }))
  assert.equal(resumed, 1, '不合格旧ready必须重开生成及新独审')
  assert.equal(result.status, 'complete', JSON.stringify(result.failure))
  assert.equal(result.changes[0].source, source)
  assert.deepEqual(f.requests.slice(-2).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.equal(verifyElaborationDraftCache(localInput, old, true), false)
  assert.equal(JSON.stringify(old), original); assert.equal(readStageDraft(f.commonDir, draft, draft), bytes)
})

test('当前新input tag不能给原legacy无draft接受结果补协议', async t => {
  const f = await fixture(t)
  const legacy = await elaborate({ ...f.input, draftProtocol: undefined, maxRepairs: 0 }, { runner: async request => {
    const output = request.purpose === 'elaboration_generate' ? rows : { verdict: 'accept', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [] }
    return { sessionId: request.purpose, threadId: request.purpose, turnId: 'turn', output, resultDigest: contentHash(JSON.stringify(output)) }
  } })
  assert.equal(legacy.status, 'complete'); assert.equal(legacy.rounds[0].draft, undefined)
  assert.doesNotThrow(() => verifyElaborationDraftCache(f.input, legacy, false))
  assert.throws(() => verifyElaborationDraftCache(f.input, legacy, true), /当前完整局部输入/)
})


function draftRows(source: string): GeneratedTargetElaboration {
  const contract = parseContract({ nodeId: source.includes('REQ-PEER-01') ? 'peer-contract' : 'export-contract', path, source }).contract!, fm = parseFrontmatter(source).fm
  return { ...rows, version: 'elaboration-target-rows-v3', changes: [{ targetIndex: 0, title: String(fm.title), description: '', code: [...contract.code], related: [...contract.related], prose: null, removeIds: [],
    tables: Object.fromEntries(Object.entries(CONTRACT_COLUMNS).map(([kind, columns]) => [kind, contract.items.filter(item => item.kind === kind).map(item => Object.fromEntries(columns.map(column => {
      const key = column === 'depends-on' ? 'dependsOn' : column === 'timeout-ms' ? 'timeoutMs' : column === 'kind' ? 'gapKind' : column
      return [column, column === 'source' && item.kind !== 'VERIFY' ? `${item.source.kind}:${item.source.ref}` : (item as unknown as Record<string, ContractCell>)[key]]
    })))])) as GeneratedTargetElaboration['changes'][number]['tables'],
  }] }
}

test('普通原生叶由同一工作树分批写草稿，非法批次原字节保留后继续正式独审', async t => {
  const f = await fixture(t)
  const before = f.input.targets[0].source!
  const verification = parseContract({ nodeId: 'export-contract', path, source: before }).contract!.items.find(item => item.kind === 'VERIFY')!
  assert.equal(verification.kind, 'VERIFY')
  const { command, cwd, timeoutMs, id } = verification
  const added = { id: 'VERIFY-SHARED-NEW', command, cwd, timeoutMs }
  const tools = incrementalDraftCommand()
  const input = { ...f.input, incrementalDraft: tools, applicabilityGuidance: 'root-summary-v1' as const, verifications: [{ id, command, cwd, timeoutMs }, added], maxRepairs: 0 }
  const result = await elaborate(input, { runner: f.run((request, workspace, draftPath) => {
    const owner = draftPath.match(/([a-f0-9]{64})\.json$/)![1]
    assert.match(request.prompt, /草稿由程序写入/)
    assert.match(request.prompt, /根级 applicability 按本轮全部目标汇总/)
    const args = [tools.cli, 'internal', 'elaboration-draft', request.worktree!.baseCommit, owner]
    const call = (action: 'inspect' | 'apply' | 'check', payload?: unknown) => {
      const child = spawnSync(tools.node, [...args, action, ...(action === 'inspect' && payload !== undefined ? [JSON.stringify(payload)] : [])], { cwd: workspace, input: action === 'apply' && payload !== undefined ? JSON.stringify(payload) : '', encoding: 'utf8' })
      assert.ifError(child.error)
      assert.ok(child.stdout, child.stderr)
      const result = JSON.parse(child.stdout)
      assert.equal(child.status, result.ok ? 0 : 1, child.stdout)
      return result
    }
    const inspected = call('inspect', { ids: [{ targetIndex: 0, kind: 'REQ', key: 'NEW-CASE' }] })
    assert.equal(inspected.revision, null)
    assert.match(inspected.ids[0].id, /^REQ-NEW-CASE-[A-F0-9]{16}$/)
    assert.equal(inspected.ids[0].id, call('inspect', { ids: [{ targetIndex: 0, kind: 'REQ', key: 'NEW-CASE' }] }).ids[0].id)
    const first = call('apply', { revision: null, changes: [{ targetIndex: 0 }] })
    assert.equal(first.ok, true, JSON.stringify(first))
    const staged = readFileSync(join(workspace, draftPath), 'utf8')
    assert.deepEqual((JSON.parse(staged) as GeneratedTargetElaboration).changes[0].tables.VERIFY.map(row => row.id), [added.id])
    const bad = [
      { revision: null, changes: [{ targetIndex: 0, title: '迟到写入' }] },
      { revision: first.revision, changes: [{ targetIndex: 99, title: '其它owner' }] },
      JSON.parse(`{"revision":"${first.revision}","changes":[{"targetIndex":0,"__proto__":{"title":"不属于输入schema"}}]}`) as unknown,
      { revision: first.revision, changes: [{ targetIndex: 0, put: [{ kind: 'VERIFY', row: { id: added.id } }] }] },
      { revision: first.revision, changes: [{ targetIndex: 0, put: [{ kind: 'STEP', row: { ...draftRows(before).changes[0].tables.STEP[0], rules: ['REQ-EXPORT-01'] } }] }] },
    ]
    for (const batch of bad) {
      const rejected = call('apply', batch)
      assert.equal(rejected.ok, false, JSON.stringify(rejected))
      assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), staged)
    }
    const badRow = call('apply', { revision: first.revision, changes: [{ targetIndex: 0, put: [{ kind: 'REQ', row: { id: 'REQ-TEST-01' } }] }] })
    assert.match(badRow.errors.join('\n'), /\$\.changes\[0\]\.put\[0\]\.row\.goal/)
    assert.equal(call('check').ok, false)
    const outOfBounds = JSON.parse(staged) as GeneratedTargetElaboration
    outOfBounds.changes[0].targetIndex = 99
    const corrupt = JSON.stringify(outOfBounds)
    writeFileSync(join(workspace, draftPath), corrupt)
    assert.match(call('check').errors.join('\n'), /\$\.changes\[0\]\.targetIndex/)
    assert.equal(call('apply', { revision: call('inspect').revision, changes: [{ targetIndex: 0 }] }).ok, false)
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), corrupt)
    const imported = JSON.parse(staged) as GeneratedTargetElaboration
    imported.applicability = [...rows.applicability, rows.applicability[0]]
    const importedBytes = JSON.stringify(imported)
    writeFileSync(join(workspace, draftPath), importedBytes)
    const importedState = call('inspect')
    assert.ok(importedState.diagnostics.some((finding: ContractFinding) => finding.code === 'applicability_missing' && finding.message.includes('实际 2 条')))
    assert.equal(call('apply', { revision: importedState.revision, applicability: [rows.applicability[0], rows.applicability[0]] }).ok, false)
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), importedBytes)

    // The same program handles MCP writes and the ordinary author CLI.
    const messages = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'apply', arguments: { revision: importedState.revision, applicability: [rows.applicability[0]] } } },
    ]
    const mcp = spawnSync(tools.node, [...args, 'mcp'], { cwd: workspace, input: messages.map(message => JSON.stringify(message)).join('\n') + '\n', encoding: 'utf8' })
    assert.equal(mcp.status, 0, mcp.stderr)
    const [initialized, listed, applied] = mcp.stdout.trim().split('\n').map(line => JSON.parse(line))
    assert.equal(initialized.result.protocolVersion, '2025-06-18')
    assert.deepEqual(listed.result.tools.map((tool: { name: string }) => tool.name), ['inspect', 'apply', 'check'])
    assert.equal(applied.result.structuredContent.ok, true, mcp.stdout)
    const final = call('check')
    assert.equal(final.ok, true, JSON.stringify(final))
    assert.deepEqual((JSON.parse(readFileSync(join(workspace, draftPath), 'utf8')) as GeneratedTargetElaboration).applicability, rows.applicability)
    return readFileSync(join(workspace, draftPath), 'utf8')
  }) })
  assert.equal(result.status, 'complete', JSON.stringify(result.failure))
  assert.deepEqual(f.requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.notEqual(result.rounds[0].traces[0].sessionId, result.rounds[0].traces[1].sessionId)
  const accepted = parseContract(result.changes[0]).contract!
  assert.equal(accepted.items.filter(item => item.id === added.id).length, 1)
  assert.equal(readFileSync(join(f.root, path), 'utf8'), before)
  assert.ok(!readTree(f.commonDir, f.requests[1].worktree!.tree).some(entry => entry.path.endsWith('.editor.json')))
})

test('分批作者的多个目标引用同一冻结VERIFY只编译一个定义，正式入口拒绝额外声明', async t => {
  const f = await fixture(t)
  const before = f.input.targets[0].source!
  const shared = { id: 'VERIFY-PROJECT-01', command: ['node', '--test', 'tests/export.test.mjs'], cwd: '.', timeoutMs: 10000 }
  const input = { ...f.input, targets: [...f.input.targets, { nodeId: 'second', path: '.spec/second/spec.md', source: null, sourceDigest: null, rawSource: '第二个节点' }], verifications: [shared] }
  const original = draftRows(before)
  const first = structuredClone(original.changes[0]), second = { ...structuredClone(first), targetIndex: 1 }
  first.tables.AC[0].command = shared.id
  second.tables.AC[0].command = shared.id
  const output = withDraftVerificationRows(input, { ...original, changes: [second, first] })
  assert.deepEqual(output.changes.map(node => node.tables.VERIFY.map(row => row.id)), [[], [shared.id]])
  assert.equal(draftVerificationOwnershipMatches(input, output), true)
  output.changes[0].tables.VERIFY.push(output.changes[1].tables.VERIFY[0])
  assert.equal(draftVerificationOwnershipMatches(input, output), false)
})

async function reviewedDetailFixture(t: test.TestContext, scope: 'whole' | 'partition' = 'whole') {
  const f = await fixture(t)
  const before = f.input.targets[0].source!.replace('QUEUED或既有任务；错误退出', 'QUEUED且新任务attempt=0或既有任务；错误退出')
  const input: ElaborationInput = { ...f.input, targets: [{ ...f.input.targets[0], source: before, sourceDigest: contentHash(before) }], worktree: stageWorktree(f.commonDir, f.snapshot.headCommit, overlayStageTree(f.commonDir, f.snapshot.immutableTree, [{ path, source: before }])), maxRepairs: 0, authorizedChanges: [], ...(scope === 'partition' ? { partitionBinding: { planDigest: contentHash('controlled detail partition plan'), partitionId: 'detail-owner' }, validationScope: 'partition_local' } : {}) }
  const corrected = draftRows(before)
  corrected.changes[0].tables.STEP.find(row => row.id === 'STEP-EXPORT-01')!.output = 'QUEUED且新任务attempt=1或既有任务；错误退出'
  const drifted = structuredClone(corrected)
  for (const row of drifted.changes[0].tables.RULE.slice(0, 6)) row.constraint += '；无关历史漂移'
  drifted.changes[0].tables.REQ[0].goal += '；无关历史漂移'
  const rejected = await elaborate({ ...input, mode: 'preserve_business' }, { runner: f.run(() => JSON.stringify(drifted)) })
  assert.equal(rejected.status, 'exhausted')
  assert.equal(rejected.rounds[0].findings.filter(issue => issue.code === 'refactor_business_meaning_changed').length, 8)
  const sha = contentHash('controlled reviewed P0 detail')
  const analysis: CodeBehaviorEvidence['analysis'] = { version: 'code-behavior-v1', inputId: f.snapshot.id, baselinePairId: null, composedDigest: f.snapshot.id, readSetDigest: sha, policyDigest: sha, inputDigest: sha,
    changes: [{ id: 'current-reviewed-attempt-detail', kind: 'allowed_change', paths: ['src/export.js'], affectedIds: ['STEP-EXPORT-01'], ruleIds: ['RULE-EXPORT-02'], originalIntent: input.intent.rawSource, previousBehavior: '旧Spec记新任务attempt=0', sourceBehavior: 'src/export.js#ExportService.submit创建新任务attempt=1', deliveryBehavior: '同步该非冲突实现明细，其他权限、状态和验收保持', evidence: '冻结源码const job含attempt: 1；非用户政策变化，无AC或退役动作', counterexample: '复制旧诊断回滚为attempt=0将与当前源码不符' }],
    findings: [], facts: [{ source: 'code:src/export.js#ExportService', text: '新任务attempt=1' }], authorizedChanges: [], nodeChanges: [], newNodes: [], resolutions: [], authorChanges: [],
    traces: ['code_behavior_analyze', 'code_behavior_review'].map((purpose, index) => ({ purpose, sessionId: `controlled-analysis-${index}`, threadId: `controlled-analysis-thread-${index}`, turnId: 'turn', resultDigest: sha, inputDigest: sha })), reviewPassed: true }
  return { ...f, input: { ...input, mode: 'reelaborate' as const, facts: analysis.facts }, corrected, rejected, evidence: { ref: writeEvidence(f.commonDir, analysis), analysis } }
}

test('原生P1精简提示A/B保留完整局部分析、同稿续审及独立性', async t => {
  const f = await reviewedDetailFixture(t, 'partition')
  const analysis = { ...f.evidence.analysis, changes: f.evidence.analysis.changes.map(change => ({
    ...change, evidence: change.evidence + '上游事实原件只读核对。'.repeat(2400),
  })) }
  const evidence = { ref: writeEvidence(f.commonDir, analysis), analysis }
  const inputWithAnalysis = { ...f.input, analysis: evidence, facts: [...analysis.facts, ...analysis.facts] }
  const reviewOutput = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [{
    code: 'check-output', kind: 'repair', affectedIds: ['STEP-EXPORT-01'], message: '核对既有处理结果',
    evidence: path, decision: '对照冻结源码及测试',
  }] }
  const operatorDiagnostic = { ref: writeEvidence(f.commonDir, '这轮复核'), text: '从原Git候选检索 STEP-EXPORT-01', evidencePaths: [path] }
  const results: { inputDigest: string; candidateDigest: string | null; bytes: number[] }[] = []
  for (const nativeContext of [undefined, ELABORATION_COMPACT_CONTEXT] as const) {
    const start = f.requests.length
    const input = { ...inputWithAnalysis, requestKey: 'context-' + (nativeContext ?? 'original'), nativeContext }
    const run = f.run(() => JSON.stringify(f.corrected))
    const rejected = await elaborate(input, { runner: async request => {
      const result = await run(request)
      return request.purpose === 'elaboration_review' ? { ...result, output: reviewOutput, resultDigest: contentHash(JSON.stringify(reviewOutput)) } : result
    } })
    assert.equal(rejected.structurePassed, true)
    assert.equal(rejected.reviewPassed, false)
    const [author, originalReview] = f.requests.slice(start)
    const originalBytes = JSON.stringify(rejected)
    const accepted = await elaborate({ ...input, requestKey: input.requestKey + ':resume' }, {
      repairDiagnostics: {
        requestKey: input.requestKey, inputDigest: rejected.inputDigest, resultRef: writeEvidence(f.commonDir, rejected),
        failure: rejected.failure!, round: rejected.rounds[0],
        settledReview: { kind: 'operator-challenge', operatorDiagnostic, prompt: originalReview.prompt, worktree: originalReview.worktree, schema: originalReview.schema },
      },
      runner: f.run(() => assert.fail('复审只派新独审')),
    })
    const requests = f.requests.slice(start)
    assert.deepEqual(requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review', 'elaboration_review'])
    const resumed = requests[2]
    assert.equal(accepted.reviewPassed, true, JSON.stringify(accepted.failure))
    assert.equal(accepted.candidateDigest, rejected.candidateDigest)
    assert.equal(JSON.stringify(rejected), originalBytes)
    assert.deepEqual(accepted.rounds[0].traces[0], rejected.rounds[0].traces[0])
    assert.notEqual(accepted.rounds[0].traces[1].sessionId, rejected.rounds[0].traces[1].sessionId)
    assert.deepEqual(resumed.schema, originalReview.schema)
    assert.deepEqual(resumed.worktree, originalReview.worktree)
    assert.ok(resumed.prompt.includes(operatorDiagnostic.text))
    assert.ok(resumed.prompt.includes(JSON.stringify(reviewOutput)))

    if (nativeContext) {
      assert.doesNotMatch(resumed.prompt, /"parsedBusinessRows":/)
      assert.deepEqual(accepted.changes.map(change => change.path), [path])
      const authorTask = JSON.parse(author.prompt.split('\n任务:\n')[1].split('\n')[0])
      assert.deepEqual(authorTask.facts, analysis.facts)
      for (const request of requests) {
        const task = JSON.parse(request.prompt.split('\n任务:\n')[1].split('\n')[0])
        assert.deepEqual(task.analysis.ref, evidence.ref)
        assert.equal(task.analysis.analysis, undefined)
        const entry = readTree(f.commonDir, request.worktree!.tree).find(entry => entry.path === task.analysis.path)!
        assert.equal(entry.mode, '100644')
        const bytes = readObject(f.commonDir, entry.oid)
        assert.equal(contentHash(bytes), task.analysis.sha256)
        assert.deepEqual(JSON.parse(bytes.toString('utf8')), analysis)
        assert.ok(!request.prompt.includes(analysis.changes[0].evidence))
      }
      const taskAttachment = readTree(f.commonDir, author.worktree!.tree).find(entry => entry.path === authorTask.analysis.path)!
      const binding = rejected.rounds[0].draft!
      const baseline = { binding, worktree: author.worktree!, inputDigest: rejected.inputDigest, readonlyOverlay: [taskAttachment] }
      assert.ok(elaborationMaterialContext(f.commonDir, author, baseline))
      const invalidTree = overlayStageTree(f.commonDir, author.worktree!.tree, [{ path: taskAttachment.path, source: 'poison' }])
      const invalidSeed = stageWorktree(f.commonDir, f.snapshot.headCommit, invalidTree, 'edit')
      assert.throws(() => elaborationMaterialContext(f.commonDir, { ...author, worktree: invalidSeed }, baseline), /精确程序任务/)
    } else {
      assert.match(resumed.prompt, /"parsedBusinessRows":/)
    }
    results.push({ inputDigest: accepted.inputDigest, candidateDigest: accepted.candidateDigest, bytes: requests.map(request => Buffer.byteLength(request.prompt)) })
  }
  const [original, compact] = results
  assert.equal(compact.inputDigest, original.inputDigest)
  assert.equal(compact.candidateDigest, original.candidateDigest)
  compact.bytes.forEach((bytes, index) => assert.ok(bytes * 2 < original.bytes[index]))
  t.diagnostic(JSON.stringify({ promptBytes: { original: original.bytes, compact: compact.bytes } }))
})

for (const mode of ['whole', 'partition', 'compact-partition'] as const) test(`Native P1当前受审analysis完整同入${mode}生成与独审，空特殊授权不遮盖非冲突明细`, async t => {
  const scope = mode === 'whole' ? 'whole' : 'partition'
  const nativeContext: ElaborationInput['nativeContext'] = mode === 'compact-partition' ? ELABORATION_COMPACT_CONTEXT : undefined
  const f = await reviewedDetailFixture(t, scope), original = JSON.stringify(f.rejected), draft = f.rejected.rounds[0].draft!
  const local = f.evidence, planDigest = contentHash('controlled detail partition plan')
  const combined = { ...local.analysis, partitionCoverage: { planDigest, partitionIds: ['detail-owner'], changedPaths: ['src/export.js'] }, partitionEvidence: [{ partitionId: 'detail-owner', changedPaths: ['src/export.js'], analysisRef: local.ref, analysis: local.analysis }] }
  const analysis = scope === 'whole' ? local : { ref: writeEvidence(f.commonDir, combined), analysis: combined }
  const input = { ...f.input, requestKey: 'current-analysis-' + mode, analysis, nativeContext }
  const callStart = f.requests.length, runner = f.run((_request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), readStageDraft(f.commonDir, draft, draft))
    return JSON.stringify(f.corrected)
  })
  const plan: SyncPartitionPlan = { version: 'sync-partitions-v1', digest: planDigest, expectedPaths: ['src/export.js'], dependencies: [], partitions: [{ id: 'detail-owner', intentNodeId: 'export-contract', targets: [{ nodeId: 'export-contract', path }], readPaths: readTree(f.commonDir, f.snapshot.immutableTree).map(entry => entry.path), writePaths: [path], sourcePaths: ['src/export.js'], changedPaths: ['src/export.js'], contextNodeIds: ['ancestor'], contractIds: [], flowIds: [], readBytes: 100, readLimitBytes: 524288, oversizedReads: [] }] }
  const result = scope === 'whole'
    ? await elaborate(input, { draft, runner })
    : await elaborateSyncPartitions(input, plan, 1, { load: () => null, save: (_key, value) => writeEvidence(f.commonDir, value), loadElaborationDraft: () => draft }, runner)
  const requests = f.requests.slice(callStart)
  const evidenceDir = process.env.SPEX_NATIVE_ANALYSIS_BRIEF_EVIDENCE_DIR
  if (evidenceDir) writeFileSync(join(evidenceDir, mode + '.json'), JSON.stringify({ controlledNative: true, scope, analysis, local, oldResult: f.rejected, originalDraft: readStageDraft(f.commonDir, draft, draft), requests, result }, null, 2))
  assert.equal(result.status, 'complete', JSON.stringify(result.rounds.map(round => round.findings)))
  assert.deepEqual(requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  for (const request of requests) {
    const task = JSON.parse(request.prompt.split('\n任务:\n')[1].split('\n')[0])
    if (nativeContext) {
      assert.deepEqual(task.analysis.ref, local.ref)
      assert.equal(task.analysis.analysis, undefined)
      const entry = readTree(f.commonDir, request.worktree!.tree).find(entry => entry.path === task.analysis.path)!
      assert.deepEqual(JSON.parse(readObject(f.commonDir, entry.oid).toString('utf8')), local.analysis)
    } else {
      assert.deepEqual(task.analysis, local, '历史生成与独审继续沿原分区内联分析')
    }
    assert.equal(task.authorChanges, undefined, '原authorChanges仅在完整analysis内出现，不另造重复投影')
    assert.deepEqual(task.targets, [{ targetIndex: 0, nodeId: 'export-contract', path }])
    assert.equal(task.mode, 'reelaborate'); assert.deepEqual(task.authorizedChanges, [])
    assert.deepEqual(task.partitionBinding, scope === 'whole' ? undefined : { planDigest, partitionId: 'detail-owner', analysisRef: analysis.ref })
    assert.match(request.prompt, /authorizedChanges.*特殊动作/)
    assert.match(request.prompt, /历史.*诊断.*当前.*分类/)
  }
  assert.ok(requests[0].prompt.includes(`"errors":${JSON.stringify(draft.errors)}`), '原8处历史finding逐项保持')
  const before = parseContract({ nodeId: 'export-contract', path, source: f.input.targets[0].source! }).contract!
  const after = result.contracts.find(contract => contract.nodeId === 'export-contract')!
  assert.equal(after.items.find(item => item.id === 'STEP-EXPORT-01')!.kind, 'STEP')
  assert.equal((after.items.find(item => item.id === 'STEP-EXPORT-01') as { output: string }).output, 'QUEUED且新任务attempt=1或既有任务；错误退出')
  assert.deepEqual(after.items.filter(item => item.id !== 'STEP-EXPORT-01'), before.items.filter(item => item.id !== 'STEP-EXPORT-01'))
  assert.equal(JSON.stringify(f.rejected), original); assert.deepEqual(analysis.analysis.authorizedChanges, [])
})

test('Native当前analysis可见不授予纯refactor、AC、VERIFY或退役越权', async t => {
  const f = await reviewedDetailFixture(t)
  for (const change of ['refactor', 'acceptance', 'verification', 'retire'] as const) {
    const output = structuredClone(f.corrected)
    if (change === 'acceptance') output.changes[0].tables.AC[0].assertion += '；越权改变既有验收'
    if (change === 'verification') output.changes[0].tables.VERIFY[0].command = ['node', '--version']
    if (change === 'retire') { output.changes[0].tables.AC.shift(); output.changes[0].removeIds = ['AC-EXPORT-01'] }
    const calls = f.requests.length
    const result = await elaborate({ ...f.input, requestKey: `no-extra-authorization-${change}`, analysis: f.evidence, mode: change === 'refactor' ? 'preserve_business' : 'reelaborate' }, { runner: f.run(() => JSON.stringify(output)) })
    assert.equal(result.reviewPassed, false)
    assert.ok(result.rounds[0].findings.some(issue => issue.code === ({ refactor: 'refactor_business_meaning_changed', acceptance: 'acceptance_update_unauthorized', verification: 'verification_policy_changed', retire: 'protected_item_removed' })[change]), JSON.stringify(result.rounds[0].findings))
    assert.deepEqual(f.requests.slice(calls).map(request => request.purpose), ['elaboration_generate'])
  }
})

test('Native P1无analysis时不宣称已有受审分类', async t => {
  const f = await fixture(t)
  const result = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: f.run(() => JSON.stringify(rows)) })
  assert.equal(result.status, 'complete')
  for (const request of f.requests) {
    assert.equal(JSON.parse(request.prompt.split('\n任务:\n')[1].split('\n')[0]).analysis, undefined)
    assert.doesNotMatch(request.prompt, /任务analysis为本轮冻结受审P0分析/)
  }
})

async function sealFixture(t: test.TestContext, sharedVerification = false, generatedAcceptance?: 'redundant' | 'assertion' | 'reference-chain') {
  const f = await fixture(t), peerPath = '.spec/export/peer-contract/spec.md'
  const original = f.input.targets[0].source!, peer = original.replaceAll('export-job', 'peer-job').replaceAll('export-contract', 'peer-contract').replaceAll('EXPORT', 'PEER').replaceAll('tests/export.test.mjs', 'tests/peer.test.mjs')
  const sources = new Map([[path, original], [peerPath, sharedVerification ? peer.replaceAll('VERIFY-PEER-01', 'VERIFY-EXPORT-01').replace('["node","--test","tests/peer.test.mjs"]', '["node","--test","tests/export.test.mjs"]') : peer]])
  for (const [specPath, source] of sources) {
    mkdirSync(dirname(join(f.root, specPath)), { recursive: true })
    const base = source.replace(/^\| FLOW-[^\n]*-01 \|[^\n]*\n/m, '')
      .replace(generatedAcceptance === 'reference-chain' ? /^\| (?:(?:RULE|STEP)-[A-Z]+-02|AC-[A-Z]+-0[12]) \|[^\n]*\n/gm : /$^/, '')
    writeFileSync(join(f.root, specPath), base.replace(sharedVerification && specPath === peerPath ? /### VERIFY\n\n(?:[^\n]*\n){3}/ : /$^/, ''))
  }
  writeFileSync(join(f.root, 'tests/peer.test.mjs'), readFileSync(join(f.root, 'tests/export.test.mjs'), 'utf8').replaceAll('EXPORT', 'PEER'))
  git(f.root, 'add', '.'); git(f.root, 'commit', '-m', 'freeze author rows before new flows')
  const snapshot = await captureInputSnapshot(f.root), files = new Map(readTree(f.commonDir, snapshot.immutableTree).map(entry => [entry.path, readObject(f.commonDir, entry.oid).toString('utf8')]))
  const input: ElaborationInput = { ...f.input, requestKey: 'global-seal', historyInput: snapshot, worktree: stageWorktree(f.commonDir, snapshot.headCommit, snapshot.immutableTree), intent: { nodeId: 'ancestor', rawSource: '祖先原意' },
    ...(sharedVerification ? { facts: [{ source: 'decision:EXPORT-POLICY', text: original }, { source: 'decision:PEER-POLICY', text: peer }], verifications: [{ id: 'VERIFY-EXPORT-01', command: ['node', '--test', 'tests/export.test.mjs'], cwd: '.', timeoutMs: 10000 }] } : {}),
    targets: [...sources].map(([specPath]) => ({ nodeId: specPath === path ? 'export-contract' : 'peer-contract', path: specPath, source: files.get(specPath)!, sourceDigest: contentHash(files.get(specPath)!) })), files, maxRepairs: 0,
  }
  const plan: SyncPartitionPlan = { version: 'sync-partitions-v1', digest: 'two-owner-seal', expectedPaths: ['src/export.js'], dependencies: [], partitions: input.targets.map(target => ({ id: target.nodeId, intentNodeId: 'ancestor', targets: [{ nodeId: target.nodeId, path: target.path }], readPaths: [target.path, ancestorPath, 'src/export.js', `tests/${target.nodeId === 'export-contract' ? 'export' : 'peer'}.test.mjs`], writePaths: [target.path], sourcePaths: ['src/export.js'], changedPaths: ['src/export.js'], contextNodeIds: ['ancestor'], contractIds: [], flowIds: [], readBytes: 100, readLimitBytes: 524288, oversizedReads: [] })) }
  const saved = new Map<string, ElaborationResult>(), refs = new Map<string, ReturnType<typeof writeEvidence>>()
  const save: PartitionCheckpoints['save'] = (key, value) => { const ref = writeEvidence(f.commonDir, value); saved.set(key, structuredClone(value) as ElaborationResult); refs.set(key, ref); return ref }
  const candidateSource = (specPath: string) => {
    const owner = specPath === path ? 'EXPORT' : 'PEER', test = owner.toLowerCase()
    const source = sources.get(specPath)!.replaceAll(`FLOW-${owner}-01`, 'FLOW-SHARED-01')
    if (generatedAcceptance === 'reference-chain') {
      const acceptanceRows = [
        `| AC-SHARED-NEW-01 | REQ-${owner}-01,FLOW-SHARED-01 | After AC-SHARED-NEW-02, use the original export request described in tests/frozen.test.mjs#AC-SHARED-NEW-02 | 完成原流程 | 保持原结果 | tests/${test}.test.mjs#AC-${owner}-01 | VERIFY-${owner}-01 | derived:REQ-${owner}-01 | REQ-${owner}-01,FLOW-SHARED-01 |`,
        `| AC-SHARED-NEW-02 | REQ-${owner}-01,FLOW-SHARED-01 | 原合法请求 | 配置原输入 | 返回首次结果 | tests/${test}.test.mjs#AC-${owner}-01 | VERIFY-${owner}-01 | derived:REQ-${owner}-01 | REQ-${owner}-01,FLOW-SHARED-01 |`,
      ]
      return source.replaceAll(`RULE-${owner}-02`, 'RULE-SHARED-02').replaceAll(`STEP-${owner}-02`, 'STEP-SHARED-02')
        .replace('| STEP-SHARED-02 | FLOW-SHARED-01 | 开始当前attempt |', '| STEP-SHARED-02 | FLOW-SHARED-01 | 开始当前attempt并遵循 RULE-SHARED-02 |')
        .replace('| RUNNING或旧回调原任务 | RULE-' + owner + '-03,RULE-' + owner + '-04 |', '| RUNNING或旧回调原任务 | RULE-SHARED-02,RULE-' + owner + '-03,RULE-' + owner + '-04 |')
        .replace('\n\n### VERIFY', `\n${acceptanceRows.join('\n')}\n\n### VERIFY`)
    }
    if (generatedAcceptance === 'assertion') {
      return source.replace('\n\n### VERIFY', `\n| AC-SHARED-NEW-01 | REQ-${owner}-01,FLOW-SHARED-01 | 当前合法请求 | 完成原流程 | 必须符合「FLOW-SHARED-01」，保留外部键 key_FLOW-SHARED-01_suffix | tests/${test}.test.mjs#AC-${owner}-01 | VERIFY-${owner}-01 | derived:REQ-${owner}-01 | REQ-${owner}-01,FLOW-SHARED-01 |\n\n### VERIFY`)
    }
    return generatedAcceptance === 'redundant' && specPath === peerPath ? source.replace('\n\n### VERIFY', `\n${[1, 2].map(index => `| AC-PEER-NEW-0${index} | REQ-PEER-01,FLOW-SHARED-01 | 当前合法请求 | 完成原流程 | 原义务全部完成 | tests/peer.test.mjs#AC-PEER-01 | VERIFY-PEER-01 | derived:REQ-PEER-01 | REQ-PEER-01,FLOW-SHARED-01 |`).join('\n')}\n\n### VERIFY`) : source
  }
  const initial = await elaborateSyncPartitions(input, plan, 1, { load: () => null, save }, f.run(request => JSON.stringify(draftRows(candidateSource(request.prompt.includes('"nodeId":"peer-contract"') ? peerPath : path)))))
  assert.equal(initial.failure?.code, 'partition_final_seal_failed', JSON.stringify({ failure: initial.failure, locals: [...saved].map(([key, value]) => ({ key, failure: value.failure, findings: value.rounds?.flatMap(round => round.findings) })) }))
  assert.ok([...saved.values()].filter(local => local.partitionBinding).every(local => local.structurePassed && local.reviewPassed))
  assert.ok(initial.partitionSeal!.findings.some(issue => issue.code === 'duplicate-id' && issue.path === peerPath && issue.itemId === 'FLOW-SHARED-01'))
  const key = 'partition:peer-contract:elaboration', prior = saved.get(key)!, generationRef = writeEvidence(f.commonDir, initial)
  const repair: ReadonlySpecRepair = { kind: 'partition_seal', baseInputDigest: prior.inputDigest, candidateDigest: initial.candidateDigest!, generationRef, acceptedRef: refs.get(key)!, changes: prior.changes, output: prior.rounds.at(-1)!.output, review: prior.rounds.at(-1)!.review, findings: initial.partitionSeal!.findings.filter(issue => issue.severity === 'error' && issue.path === peerPath) }
  const checkpoints: PartitionCheckpoints = { load: <T>(name: string) => saved.has(name) ? structuredClone(saved.get(name)) as T : null, save,
    loadPartitionSealRepair: async name => name === key ? { prior, repair } : null,
  }
  const repaired = candidateSource(peerPath).replaceAll('FLOW-SHARED-01', 'FLOW-PEER-REPAIRED-01')
    .replace('key_FLOW-PEER-REPAIRED-01_suffix', 'key_FLOW-SHARED-01_suffix').replace('AC-SHARED-NEW-01', 'AC-PEER-REPAIRED-01')
  const final = generatedAcceptance === 'reference-chain' ? repaired.replaceAll('RULE-SHARED-02', 'RULE-PEER-REPAIRED-02')
    .replaceAll('STEP-SHARED-02', 'STEP-PEER-REPAIRED-02').replaceAll('AC-SHARED-NEW-02', 'AC-PEER-REPAIRED-02')
    .replace('#AC-PEER-REPAIRED-02', '#AC-SHARED-NEW-02') : repaired
  return { ...f, input, plan, initial, prior, repair, checkpoints, saved, peerPath, sources, repaired: final, key }
}

test('全局seal返修的生成与独审均读取同一跨owner原件、完整定位和只读诊断seed', async t => {
  const f = await sealFixture(t), callsBefore = f.requests.length
  const hook = join(f.root, '.git/hooks/pre-commit')
  writeFileSync(hook, '#!/bin/sh\nif git grep -q FLOW-SHARED-01 HEAD -- .spec; then exit 41; fi\n'); chmodSync(hook, 0o755)
  const result = await elaborateSyncPartitions({ ...f.input, requestKey: 'repair-visible' }, f.plan, 1, f.checkpoints, async request => {
    assert.match(request.prompt, /跨owner全局封口/)
    assert.ok(request.prompt.includes('"kind":"partition_seal"'))
    assert.ok(request.prompt.includes(f.repair.generationRef.sha256)); assert.ok(request.prompt.includes(f.repair.acceptedRef.sha256))
    for (const issue of f.repair.findings) for (const field of ['code', 'nodeId', 'path', 'itemId'] as const) assert.ok(request.prompt.includes(String(issue[field])))
    const seed = new Map(readTree(f.commonDir, request.worktree!.tree).map(entry => [entry.path, readObject(f.commonDir, entry.oid).toString('utf8')]))
    const diagnostics = [...seed].filter(([name]) => name.startsWith('.spex-sync-diagnostics/'))
    assert.equal(diagnostics.length, 2)
    assert.ok(diagnostics.some(([name, body]) => name.endsWith(path) && body.includes('FLOW-SHARED-01')))
    assert.ok(diagnostics.some(([name, body]) => name.endsWith(f.peerPath) && body.includes(request.purpose === 'elaboration_review' ? 'FLOW-PEER-REPAIRED-01' : 'FLOW-SHARED-01')))
    assert.equal(seed.get(path), f.input.targets[0].source, '失败peer/owner候选不能升格为作者基线')
    if (request.purpose === 'elaboration_generate') assert.equal(seed.get(f.peerPath), f.input.targets[1].source, '正常commit hooks继续面对原Spec，失败并集只在只读诊断目录')
    assert.deepEqual(readTree(f.commonDir, request.worktree!.tree).filter(entry => entry.path.startsWith('src/') || entry.path.startsWith('tests/')), readTree(f.commonDir, f.input.historyInput!.immutableTree).filter(entry => entry.path.startsWith('src/') || entry.path.startsWith('tests/')))
    assert.ok(!request.prompt.includes('30项状态和拒绝均符合契约')); assert.ok(request.prompt.length < 16000)
    return f.run(() => JSON.stringify(draftRows(f.repaired)))(request)
  })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.flatMap(round => round.findings) }))
  assert.deepEqual(f.requests.slice(callsBefore).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
})

test('仅本owner本轮新提议duplicate ID一致改名通过，原错误重放不能局部accept', async t => {
  const f = await sealFixture(t)
  const result = await elaborateSyncPartitions({ ...f.input, requestKey: 'repair-rename' }, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(draftRows(f.repaired))))
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.flatMap(round => round.findings) }))
  const seal = sealPartitionedElaboration(f.input, result.changes, result.partitionSeal!.applicability)
  assert.equal(seal.seal.passed, true, JSON.stringify(seal.seal.findings))
  assert.equal(result.changes.find(change => change.path === path)!.source, f.initial.changes.find(change => change.path === path)!.source)
})


test('全局返修负向：不更名、删义务、旧作者身份、错引用与peer占名均不得进入新独审', async t => {
  const f = await sealFixture(t), initialSaved = structuredClone([...f.saved])
  const priorSource = f.prior.changes[0].source
  const cases: [string, string, string[]][] = [
    ['原稿重放', priorSource, []],
    ['直接删除冲突行并借peer同ID承接', priorSource.replace(/^\| FLOW-SHARED-01 \|[^\n]*\n/m, ''), []],
    ['删本轮无关义务', f.repaired, ['REQ-PEER-01']],
    ['作者已采纳FLOW更名', f.repaired.replaceAll('FLOW-PEER-02', 'FLOW-PEER-AUTHOR-RENAMED'), ['FLOW-PEER-02']],
    ['作者AC弱化', f.repaired.replace('全部拒绝，原结果可由所有者下载', '部分拒绝即可'), []],
    ['作者VERIFY弱化', f.repaired.replace('10000 |', '1000 |'), []],
    ['新增不存在的源码治理', f.repaired.replaceAll('src/export.js', 'src/missing-export.js'), []],
    ['仅FLOW改名未更新STEP', f.repaired.replaceAll('| FLOW-PEER-REPAIRED-01 | 校验', '| FLOW-SHARED-01 | 校验'), []],
    ['抢兄弟稳定ID', f.repaired.replaceAll('FLOW-PEER-REPAIRED-01', 'FLOW-EXPORT-02'), []],
    ['同kind更名却删除流程义务', f.repaired.replace('提交请求', '跳过提交'), []],
  ]
  for (const [name, source, removeIds] of cases) await t.test(name, async () => {
    f.saved.clear(); for (const [key, value] of initialSaved) f.saved.set(key, structuredClone(value))
    const callsBefore = f.requests.length, output = draftRows(source); output.changes[0].removeIds = removeIds
    for (const kind of Object.keys(CONTRACT_COLUMNS) as (keyof typeof CONTRACT_COLUMNS)[]) output.changes[0].tables[kind] = output.changes[0].tables[kind].filter(row => !removeIds.includes(String(row.id)))
    const result = await elaborateSyncPartitions({ ...f.input, requestKey: name }, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(output)))
    assert.equal(result.reviewPassed, false, name)
    assert.ok(result.rounds.some(round => round.findings.some(issue => issue.severity === 'error')), name)
    if (name === '新增不存在的源码治理') assert.ok(result.rounds.some(round => round.findings.some(issue => issue.code === 'missing-governed-file' && issue.path === f.peerPath)))
    assert.deepEqual(f.requests.slice(callsBefore).map(request => request.purpose), ['elaboration_generate'], name)
  })
  await t.test('非duplicate或非本owner真实finding不给临时ID改名资格', async () => {
    f.saved.clear(); for (const [key, value] of initialSaved) f.saved.set(key, structuredClone(value))
    const repair = { ...f.repair, findings: f.repair.findings.filter(issue => issue.code !== 'duplicate-id') }
    assert.ok(repair.findings.length)
    const result = await elaborateSyncPartitions(f.input, f.plan, 1, { ...f.checkpoints, loadPartitionSealRepair: key => key === f.key ? { prior: f.prior, repair } : null }, f.run(() => JSON.stringify(draftRows(f.repaired))))
    assert.equal(result.reviewPassed, false)
    assert.ok(result.rounds.some(round => round.findings.some(issue => issue.code === 'readonly_repair_id_removed')))
  })
  await t.test('未绑定ref、篡改error定位或跨上下文旧accept均零派发拒绝', async () => {
    const calls = f.requests.length
    for (const repair of [{ ...f.repair, candidateDigest: 'e'.repeat(64) }, { ...f.repair, acceptedRef: f.repair.generationRef }, { ...f.repair, findings: f.repair.findings.map(issue => ({ ...issue, nodeId: 'export-contract', path })) }]) {
      f.saved.clear(); for (const [key, value] of initialSaved) f.saved.set(key, structuredClone(value))
      await assert.rejects(elaborateSyncPartitions(f.input, f.plan, 1, { ...f.checkpoints, loadPartitionSealRepair: key => key === f.key ? { prior: f.prior, repair } : null }, f.run(() => { throw new Error('不可派发') })), /全局seal诊断/)
    }
    f.saved.clear(); for (const [key, value] of initialSaved) f.saved.set(key, structuredClone(value))
    await assert.rejects(elaborateSyncPartitions({ ...f.input, context: [{ nodeId: 'ancestor', path: ancestorPath, source: ancestor('上下文已变化') }] }, f.plan, 1, f.checkpoints, f.run(() => { throw new Error('不可派发') })), /当前完整局部输入|完整局部输入\/source/)
    assert.equal(f.requests.length, calls)
  })
})


test('全局返修保留已证明的共享VERIFY归属投影，正常新FLOW更名不被技术重复重阻', async t => {
  const f = await sealFixture(t, true), originalSaved = structuredClone([...f.saved])
  assert.ok(!parseContract(f.initial.partitionSeal!.changes.find(change => change.path === f.peerPath)!).contract!.items.some(item => item.kind === 'VERIFY'))
  assert.ok(parseContract(f.prior.changes[0]).contract!.items.some(item => item.kind === 'VERIFY'))
  const native = f.run(() => JSON.stringify(draftRows(f.repaired)))
  const result = await elaborateSyncPartitions({ ...f.input, requestKey: 'repair-shared-verify' }, f.plan, 1, f.checkpoints, async request => {
    if (request.purpose === 'elaboration_review') {
      const specs = readTree(f.commonDir, request.worktree!.tree).filter(entry => entry.path.startsWith('.spex-sync-diagnostics/')).map(entry => ({ nodeId: entry.path.endsWith(f.peerPath) ? 'peer-contract' : 'export-contract', path: entry.path.endsWith(f.peerPath) ? f.peerPath : path, source: readObject(f.commonDir, entry.oid).toString('utf8') }))
      const contracts = specs.flatMap(spec => parseContract(spec).contract ?? [])
      assert.equal(contracts.flatMap(contract => contract.items.filter(item => item.kind === 'VERIFY')).length, 1, '独审看到的并集必须与程序检查的VERIFY技术投影相同')
      const graph = buildContractGraph(contracts)
      assert.ok(!graph.findings.some(issue => issue.code === 'duplicate-id'))
      assert.equal(graph.owners.get('VERIFY-EXPORT-01')!.path, path, '不重选VERIFY原owner')
    }
    return native(request)
  })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.flatMap(round => round.findings) }))
  assert.equal(result.partitionSeal!.passed, true)
  assert.ok(!parseContract(result.changes.find(change => change.path === f.peerPath)!).contract!.items.some(item => item.kind === 'VERIFY'))
  assert.ok(parseContract(f.saved.get(f.key)!.changes[0]).contract!.items.some(item => item.kind === 'VERIFY'), '原新独审本区原件继续保留，只有全局技术投影改变physical owner')
  for (const change of ['漂移定义', '删除义务', '新增未登记'] as const) await t.test(`投影不能掩盖${change}`, async () => {
    f.saved.clear(); for (const [key, value] of originalSaved) f.saved.set(key, structuredClone(value))
    const output = draftRows(f.repaired)
    if (change === '漂移定义') output.changes[0].tables.VERIFY[0].command = ['node', '--version']
    else if (change === '删除义务') output.changes[0].tables.VERIFY = []
    else output.changes[0].tables.VERIFY.push({ id: 'VERIFY-UNREGISTERED-01', command: ['node', '--version'], cwd: '.', 'timeout-ms': 10000 })
    const calls = f.requests.length
    const rejected = await elaborateSyncPartitions({ ...f.input, requestKey: change }, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(output)))
    assert.equal(rejected.reviewPassed, false)
    assert.ok(rejected.rounds.some(round => round.findings.some(issue => ['verification_registration_mismatch', 'readonly_repair_id_removed'].includes(issue.code))))
    assert.deepEqual(f.requests.slice(calls).map(request => request.purpose), ['elaboration_generate'])
  })
})


test('临时ID更名须保留每一本区typed引用，不能借新生成冗余AC覆盖删除其中引用', async t => {
  const f = await sealFixture(t, false, 'redundant'), output = draftRows(f.repaired), originalSaved = structuredClone([...f.saved])
  const accepted = await elaborateSyncPartitions({ ...f.input, requestKey: 'preserve-generated-acceptance-reference' }, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(output)))
  assert.equal(accepted.status, 'complete')
  f.saved.clear(); for (const [key, value] of originalSaved) f.saved.set(key, structuredClone(value))
  const acceptance = output.changes[0].tables.AC.find(row => row.id === 'AC-PEER-NEW-01')!
  acceptance.covers = ['REQ-PEER-01']; acceptance['depends-on'] = ['REQ-PEER-01']
  const calls = f.requests.length
  const rejected = await elaborateSyncPartitions({ ...f.input, requestKey: 'drop-generated-acceptance-reference' }, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(output)))
  assert.equal(rejected.reviewPassed, false, '另一AC仍覆盖FLOW不能替代原本区引用边的保留')
  assert.ok(rejected.rounds.some(round => round.findings.some(issue => issue.code === 'readonly_repair_id_removed' && issue.itemId === 'AC-PEER-NEW-01')))
  assert.deepEqual(f.requests.slice(calls).map(request => request.purpose), ['elaboration_generate'])
})

test('新提议重复AC更名时，断言可同步替换同owner已更名的完整covers ID', async t => {
  const f = await sealFixture(t, false, 'assertion'), originalSaved = structuredClone([...f.saved])
  const calls = f.requests.length
  const output = draftRows(f.repaired)
  const native = f.run(() => JSON.stringify(output))
  const result = await elaborateSyncPartitions(f.input, f.plan, 1, f.checkpoints, async request => {
    if (request.purpose === 'elaboration_review') {
      const projected = readTree(f.commonDir, request.worktree!.tree).find(entry => entry.path.startsWith('.spex-sync-diagnostics/') && entry.path.endsWith(f.peerPath))!
      const source = readObject(f.commonDir, projected.oid).toString('utf8')
      assert.match(source, /必须符合「FLOW-PEER-REPAIRED-01」，保留外部键 key_FLOW-SHARED-01_suffix/)
    }
    return native(request)
  })
  assert.equal(result.status, 'complete', JSON.stringify(result.rounds.flatMap(round => round.findings)))
  assert.deepEqual(f.requests.slice(calls).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.equal(result.partitionSeal?.passed, true)
  for (const mutation of ['更改文字', '更改嵌入的ID', '保留过时引用', '更改测试绑定']) await t.test(mutation, async () => {
    f.saved.clear(); for (const [key, value] of originalSaved) f.saved.set(key, structuredClone(value))
    const candidate = structuredClone(output), row = candidate.changes[0].tables.AC.find(row => row.id === 'AC-PEER-REPAIRED-01')!
    if (mutation === '更改文字') row.assertion = String(row.assertion).replace('必须符合', '可以不符合')
    if (mutation === '更改嵌入的ID') row.assertion = String(row.assertion).replace('key_FLOW-SHARED-01_suffix', 'key_FLOW-PEER-REPAIRED-01_suffix')
    if (mutation === '保留过时引用') row.assertion = String(row.assertion).replace('「FLOW-PEER-REPAIRED-01」', '「FLOW-SHARED-01」')
    if (mutation === '更改测试绑定') row.test = 'tests/peer.test.mjs#AC-PEER-02'
    const callsBefore = f.requests.length
    const rejected = await elaborateSyncPartitions({ ...f.input, requestKey: mutation }, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(candidate)))
    assert.equal(rejected.reviewPassed, false)
    assert.ok(rejected.rounds.some(round => round.findings.some(issue => issue.code === 'readonly_repair_id_removed' && issue.itemId === 'AC-SHARED-NEW-01')))
    assert.deepEqual(f.requests.slice(callsBefore).map(request => request.purpose), ['elaboration_generate'])
  })
})


test('临时更名链保留STEP.action规则与AC.preconditions验收引用，再独审与封口', async t => {
  const f = await sealFixture(t, false, 'reference-chain'), originalSaved = structuredClone([...f.saved])
  const calls = f.requests.length
  const output = draftRows(f.repaired)
  const result = await elaborateSyncPartitions(f.input, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(output)))
  assert.equal(result.status, 'complete', JSON.stringify(result.rounds.flatMap(round => round.findings).filter(issue => issue.severity === 'error')))
  assert.deepEqual(f.requests.slice(calls).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.equal(result.partitionSeal?.passed, true)
  for (const mutation of ['选择未授权ID', '改动测试锚点']) await t.test(mutation, async () => {
    f.saved.clear(); for (const [key, value] of originalSaved) f.saved.set(key, structuredClone(value))
    const changed = structuredClone(output)
    const row = changed.changes[0].tables.AC.find(row => row.id === 'AC-PEER-REPAIRED-01')!
    row.preconditions = mutation === '选择未授权ID' ? String(row.preconditions).replace('AC-PEER-REPAIRED-02', 'AC-PEER-03')
      : String(row.preconditions).replace('#AC-SHARED-NEW-02', '#AC-PEER-REPAIRED-02')
    const callsBefore = f.requests.length
    const rejected = await elaborateSyncPartitions(f.input, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(changed)))
    assert.equal(rejected.reviewPassed, false)
    assert.ok(rejected.rounds.some(round => round.findings.some(issue => issue.code === 'readonly_repair_id_removed' && issue.itemId === 'AC-SHARED-NEW-01')))
    assert.deepEqual(f.requests.slice(callsBefore).map(request => request.purpose), ['elaboration_generate'])
  })
  await t.test('被引用的临时验收有两个同义候选时不得猜映射', async () => {
    f.saved.clear(); for (const [key, value] of originalSaved) f.saved.set(key, structuredClone(value))
    const changed = structuredClone(output)
    const rows = changed.changes[0].tables.AC
    rows.push({ ...rows.find(row => row.id === 'AC-PEER-REPAIRED-02')!, id: 'AC-PEER-ALTERNATIVE-02' })
    const callsBefore = f.requests.length
    const rejected = await elaborateSyncPartitions(f.input, f.plan, 1, f.checkpoints, f.run(() => JSON.stringify(changed)))
    assert.equal(rejected.reviewPassed, false)
    const rejectedIds = rejected.rounds.flatMap(round => round.findings.filter(issue => issue.code === 'readonly_repair_id_removed').map(issue => issue.itemId))
    assert.ok(rejectedIds.includes('AC-SHARED-NEW-01') && rejectedIds.includes('AC-SHARED-NEW-02'))
    assert.deepEqual(f.requests.slice(callsBefore).map(request => request.purpose), ['elaboration_generate'])
  })
  await t.test('新增锚点和稳定ID拒绝报告真实目标路径', async () => {
    const first = draftRows(f.sources.get(path)!), second = structuredClone(output.changes[0])
    first.changes[0].code = ['src/missing-export.js#MissingExport']
    second.code = ['src/missing-peer.js#MissingPeer']
    const step = second.tables.STEP.find(row => row.id === 'STEP-PEER-REPAIRED-02')!
    step.action = String(step.action).replace('遵循', '忽略')
    const combined = { ...first, changes: [first.changes[0], { ...second, targetIndex: 1 }] }
    const callsBefore = f.requests.length
    const rejected = await elaborate({ ...f.input, partitionBinding: f.prior.partitionBinding, readonlySpecRepair: f.repair, validationScope: 'partition_local' },
      { runner: f.run(() => JSON.stringify(combined)) })
    assert.equal(rejected.reviewPassed, false)
    const errors = rejected.rounds.flatMap(round => round.findings).filter(issue => issue.severity === 'error')
    assert.deepEqual(errors.filter(issue => issue.code === 'unverified_new_code_anchor').map(({ nodeId, path }) => [nodeId, path]).sort(),
      [['export-contract', path], ['peer-contract', f.peerPath]])
    assert.deepEqual(errors.filter(issue => issue.code === 'missing-governed-file').map(issue => issue.path).sort(), [path, f.peerPath])
    assert.ok(errors.some(issue => issue.code === 'readonly_repair_id_removed' && issue.itemId === 'STEP-SHARED-02' && issue.nodeId === 'peer-contract' && issue.path === f.peerPath))
    assert.deepEqual(f.requests.slice(callsBefore).map(request => request.purpose), ['elaboration_generate'])
  })
})

test('无draftProtocol的旧全局返修保持read/fullrows提示，不补sidecar或新brief', async t => {
  const f = await sealFixture(t), target = f.input.targets[1], requests: ElaborationSessionRequest[] = []
  const input: ElaborationInput = { ...f.input, requestKey: 'legacy-global-repair', targets: [target], partitionBinding: f.prior.partitionBinding, validationScope: 'partition_local', readonlySpecRepair: f.repair, draftProtocol: undefined }
  const result = await elaborate(input, { runner: async request => {
    requests.push(request)
    assert.equal(request.worktree!.mode, 'read')
    assert.ok(!request.prompt.includes('"diagnosticPath"')); assert.ok(!request.prompt.includes('renameableIds'))
    assert.ok(!readTree(f.commonDir, request.worktree!.tree).some(entry => entry.path.startsWith('.spex-sync-diagnostics/')))
    if (request.purpose === 'elaboration_generate') assert.match(request.prompt, /真实全局封口error与已审局部原件/)
    const output = request.purpose === 'elaboration_generate' ? draftRows(f.repaired) : { verdict: 'accept', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [] }
    return { sessionId: `legacy-${requests.length}`, threadId: `legacy-thread-${requests.length}`, turnId: 'turn', output, resultDigest: contentHash(JSON.stringify(output)) }
  } })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.flatMap(round => round.findings) }))
  assert.deepEqual(requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
})

async function anchorRepairFixture(t: test.TestContext) {
  const f = await fixture(t), ids = ['STEP-EXPORT-01', 'STEP-EXPORT-02', 'STEP-EXPORT-03']
  const original = f.input.targets[0].source!
  const source = original.split('\n').map(line => ids.some(id => line.startsWith(`| ${id} |`)) ? line.replace('derived:FLOW-EXPORT-01', 'code:src/export.js#permitted') : line).join('\n')
  const accepted = await elaborate({ ...f.input, maxRepairs: 0 }, { runner: f.run(() => JSON.stringify(draftRows(source))) })
  assert.equal(accepted.status, 'complete')
  const baseline = accepted.changes[0].source, parsed = parseContract(accepted.changes[0]).contract!
  const findings = ids.map(id => ({ code: 'anchor-dead', severity: 'error' as const, nodeId: 'export-contract', path, line: parsed.items.find(item => item.id === id)!.line, itemId: id, relatedIds: ['FLOW-EXPORT-01'], message: 'src/export.js#permitted 不存在于冻结候选' }))
  const repair: ReadonlySpecRepair = { baseInputDigest: accepted.inputDigest, candidateDigest: accepted.candidateDigest!, generationRef: writeEvidence(f.commonDir, { fixture: 'readonly V1 anchor failure', findings }), acceptedRef: writeEvidence(f.commonDir, accepted), changes: accepted.changes, output: accepted.rounds[0].output, review: accepted.rounds[0].review, findings }
  const input: ElaborationInput = { ...f.input, requestKey: 'readonly-anchor-repair', targets: [{ nodeId: 'export-contract', path, source: baseline, sourceDigest: contentHash(baseline) }], worktree: stageWorktree(f.commonDir, f.snapshot.headCommit, overlayStageTree(f.commonDir, f.snapshot.immutableTree, [{ path, source: baseline }])), readonlySpecRepair: repair, mode: 'reelaborate', maxRepairs: 0, authorizedChanges: [] }
  const corrected = draftRows(baseline.replaceAll('src/export.js#permitted', 'src/export.js#ExportService'))
  const bad = structuredClone(corrected); bad.changes[0].prose = '重新概括全部业务说明，省略原来详细依据。'; bad.changes[0].tables.RULE[0].basis = '顺带改写已接受的规则依据'
  const badText = JSON.stringify(bad), failed = await elaborate(input, { runner: f.run(() => badText) })
  assert.equal(failed.status, 'exhausted')
  for (const code of ['refinement_accepted_prose_changed', 'refinement_accepted_meaning_changed']) assert.ok(failed.rounds[0].findings.some(issue => issue.code === code))
  const draft = failed.rounds[0].draft!
  assert.equal(readStageDraft(f.commonDir, draft, draft), badText)
  return { ...f, input, repair, baseline, corrected, badText, draft, failed }
}

test('P1物理材料跨新父与新旧诊断精确overlay，原seed仍完整冷验且source/tests不豁免', async t => {
  const f = await anchorRepairFixture(t), source = '{ ORIGINAL_UNCOMMITTED_EPIPE\n', before = f.requests.length
  const richError = { code: 'program-diagnostic', message: '字符串中含\n任务:\n[]、\n草稿业务schema只读文件=、\\与"引号"', severity: 'error' as const, nodeId: 'export-contract', path, line: 17, itemId: 'STEP-EXPORT-01' }
  const failed = await elaborate({ ...f.input, requestKey: 'physical-old-parent' }, { draft: { ...f.draft, errors: [...f.draft.errors, richError] }, runner: f.run((_request, workspace, draftPath) => {
    mkdirSync(dirname(join(workspace, draftPath)), { recursive: true }); writeFileSync(join(workspace, draftPath), source)
    throw new StructuredSessionError('failed', 'controlled EPIPE')
  }) })
  assert.equal(failed.status, 'failed'); assert.equal(failed.failure?.code, 'failed'); assert.equal(failed.rounds[0].draft, undefined)
  const oldRequest = f.requests[before], oldWorkspace = f.workspaces[before], originalRequest = JSON.stringify(oldRequest)
  const indexPath = git(oldWorkspace, 'rev-parse', '--git-path', 'index'), index = readFileSync(indexPath)
  const context = [{ nodeId: 'ancestor', path: ancestorPath, source: ancestor('已审新父接口') }]
  const accepted = await elaborate({ ...f.input, readonlySpecRepair: undefined, context, requestKey: 'new-parent-accepted' }, { runner: f.run(() => JSON.stringify(draftRows(f.baseline))) })
  assert.equal(accepted.status, 'complete')
  const repair = { ...f.repair, baseInputDigest: accepted.inputDigest, candidateDigest: accepted.candidateDigest!, acceptedRef: writeEvidence(f.commonDir, accepted), changes: accepted.changes, output: accepted.rounds[0].output, review: accepted.rounds[0].review }
  let originalDiagnostics: Record<string, unknown> | undefined, projections: { previous: string[]; current: string[] } | undefined
  const result = await elaborate({ ...f.input, context, readonlySpecRepair: repair, requestKey: 'new-parent-physical' }, {
    loadDraftMaterial: (_schema, current) => {
      assert(current)
      const binding = elaborationMaterialContext(f.commonDir, oldRequest, current)
      assert(binding, '新父/精确诊断overlay变化不应清空合法旧物理材料')
      originalDiagnostics = binding.diagnostics
      assert((binding.diagnostics.priorDraft as { errors: unknown[] }).errors.some(error => JSON.stringify(error) === JSON.stringify(richError)))
      projections = { previous: binding.previousReadonlyOverlay.map(entry => entry.path), current: binding.currentReadonlyOverlay.map(entry => entry.path) }
      for (const prompt of [oldRequest.prompt + '\nambiguous suffix', oldRequest.prompt.replace('\n失败诊断（不是新授权）:', '\nwrong marker'), oldRequest.prompt.replace('\n草稿业务schema只读文件=', '\nwrong schema marker=')]) assert.throws(() => elaborationMaterialContext(f.commonDir, { ...oldRequest, prompt }, current), /精确程序任务/)
      for (const path of ['src/export.js', 'tests/export.test.mjs', '.spec/unauthorized/spec.md']) {
        const tree = overlayStageTree(f.commonDir, current.worktree.tree, [{ path, source: 'unauthorized' }]), worktree = stageWorktree(f.commonDir, f.snapshot.headCommit, tree, 'edit')
        assert.equal(elaborationMaterialContext(f.commonDir, oldRequest, { ...current, worktree }), null, '只排精确可信overlay，其他Spec/source/tests仍拒绝')
      }
      const physical = readStoppedPhysicalDraft(f.commonDir, oldWorkspace, oldRequest.worktree!, current.binding)!
      assert.equal(physical.source, source)
      return { source: physical.source, errors: f.draft.errors, diagnostics: binding.diagnostics, sourceKind: 'physical_draft' }
    }, runner: f.run((request, workspace, draftPath) => {
      assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), source)
      assert.equal(readFileSync(join(workspace, ancestorPath), 'utf8'), context[0].source)
      assert.equal(readFileSync(join(workspace, `.spex-sync-diagnostics/${repair.acceptedRef.sha256}/${path}`), 'utf8'), f.baseline)
      const diagnostic = JSON.parse(request.prompt.split('\n失败诊断（不是新授权）:\n')[1].split('\n草稿业务schema只读文件=')[0])
      assert.deepEqual(diagnostic.materialDiagnostics, originalDiagnostics, 'B原冻结诊断完整进入新请求，不仅保EPIPE')
      assert.deepEqual(readTree(f.commonDir, request.worktree!.tree).filter(entry => !entry.path.startsWith('.spec/') && !entry.path.startsWith('.spex-sync-')), readTree(f.commonDir, f.input.worktree!.tree).filter(entry => !entry.path.startsWith('.spec/')))
      return JSON.stringify(f.corrected)
    }),
  })
  assert.equal(result.status, 'complete', JSON.stringify(result.failure)); assert.equal(result.reviewPassed, true)
  assert(projections!.previous.includes(`.spex-sync-diagnostics/${f.repair.acceptedRef.sha256}/${path}`)); assert(projections!.current.includes(`.spex-sync-diagnostics/${repair.acceptedRef.sha256}/${path}`))
  assert.notEqual(f.repair.acceptedRef.sha256, repair.acceptedRef.sha256)
  assert.equal(JSON.stringify(oldRequest), originalRequest); assert.deepEqual(readFileSync(indexPath), index)
  assert.equal(readFileSync(join(oldWorkspace, /草稿文件=([^\s]+)/.exec(oldRequest.prompt)![1]), 'utf8'), source)
})

for (const purpose of ['elaboration_generate', 'elaboration_review']) test(`V1锚点返修${purpose}保留完整任务与真实baseline，坏草稿自行恢复而不改旧证据`, async t => {
  const f = await anchorRepairFixture(t), prior = JSON.stringify(f.draft), requestsBefore = f.requests.length
  const native = f.run((_request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), f.badText)
    return JSON.stringify(f.corrected)
  })
  const result = await elaborate({ ...f.input, requestKey: `continue-${purpose}` }, { draft: f.draft, runner: async request => {
    if (request.purpose === purpose) {
      const task = JSON.parse(request.prompt.split('任务:\n')[1].split(request.purpose === 'elaboration_generate' ? '\n失败诊断' : '\n候选范围')[0]) as { repair?: { kind: string; acceptedRef: { sha256: string }; generationRef: { sha256: string }; findings: typeof f.repair.findings; baselines: { nodeId: string; path: string; baselineSpecPath: string }[] } }
      assert.equal(task.repair?.kind, 'readonly_v1_anchor', '必须明确是V1定位返修，不能只交相同code/message或reelaborate模式')
      assert.deepEqual(task.repair.findings, f.repair.findings)
      assert.deepEqual(task.repair.acceptedRef, f.repair.acceptedRef); assert.deepEqual(task.repair.generationRef, f.repair.generationRef)
      assert.match(request.prompt, /仅修.*code.*选择器/); assert.match(request.prompt, /prose/); assert.match(request.prompt, /RULE/); assert.match(request.prompt, /basis/)
      const baseline = task.repair.baselines.find(spec => spec.nodeId === 'export-contract' && spec.path === path)!
      assert.equal(baseline.baselineSpecPath, `.spex-sync-diagnostics/${f.repair.acceptedRef.sha256}/${path}`)
      const entries = readTree(f.commonDir, request.worktree!.tree), entry = entries.find(entry => entry.path === baseline.baselineSpecPath)!
      assert.equal(readObject(f.commonDir, entry.oid).toString('utf8'), f.baseline, '独审候选overlay不能替掉已接受正文副本')
      const actual = entries.find(entry => entry.path === path)!
      assert.equal(readObject(f.commonDir, actual.oid).toString('utf8').includes('src/export.js#permitted'), purpose === 'elaboration_generate')
      assert.deepEqual(entries.filter(entry => entry.path.startsWith('src/') || entry.path.startsWith('tests/')), readTree(f.commonDir, f.snapshot.immutableTree).filter(entry => entry.path.startsWith('src/') || entry.path.startsWith('tests/')))
      assert.ok(!request.prompt.includes(f.baseline)); assert.ok(!request.prompt.includes(f.badText)); assert.ok(request.prompt.length < 14000)
    }
    return native(request)
  } })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.flatMap(round => round.findings) }))
  assert.deepEqual(f.requests.slice(requestsBefore).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  assert.equal(JSON.stringify(f.draft), prior); assert.equal(readStageDraft(f.commonDir, f.draft, f.draft), f.badText)
  assert.equal(result.changes[0].source, f.baseline.replaceAll('src/export.js#permitted', 'src/export.js#ExportService'))
})


test('V1 baseline只绑定原acceptedRef及本owner正文，legacy不补新brief或副本', async t => {
  const f = await anchorRepairFixture(t), calls = f.requests.length
  const mismatched = { ...f.repair, changes: f.repair.changes.map(change => ({ ...change, source: change.source + '\n伪造baseline\n' })) }
  await assert.rejects(elaborate({ ...f.input, readonlySpecRepair: mismatched }, { runner: f.run(() => { throw new Error('不可派发') }) }), /baseline必须匹配原已接受owner正文/)
  const foreign = f.repair.changes.map(change => ({ ...change, nodeId: 'foreign-owner', path: '.spec/foreign-owner/spec.md' }))
  await assert.rejects(elaborate({ ...f.input, readonlySpecRepair: { ...f.repair, changes: foreign, acceptedRef: writeEvidence(f.commonDir, { changes: foreign }) } }, { runner: f.run(() => { throw new Error('不可派发') }) }), /baseline必须匹配原已接受owner正文/)
  assert.equal(f.requests.length, calls)
  const requests: ElaborationSessionRequest[] = []
  const legacy = await elaborate({ ...f.input, requestKey: 'legacy-v1-anchor', draftProtocol: undefined }, { runner: async request => {
    requests.push(request)
    assert.equal(request.worktree!.mode, 'read'); assert.ok(!request.prompt.includes('baselineSpecPath'))
    assert.ok(!readTree(f.commonDir, request.worktree!.tree).some(entry => entry.path.startsWith('.spex-sync-diagnostics/')))
    if (request.purpose === 'elaboration_generate') assert.match(request.prompt, /真实只读全候选V1诊断/)
    const output = request.purpose === 'elaboration_generate' ? f.corrected : { verdict: 'accept', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [] }
    return { sessionId: `legacy-v1-${requests.length}`, threadId: `legacy-v1-thread-${requests.length}`, turnId: 'turn', output, resultDigest: contentHash(JSON.stringify(output)) }
  } })
  assert.equal(legacy.status, 'complete'); assert.deepEqual(requests.map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
})

test('新只读V1请求只省略历史提示性警告并逐字沿用草稿', async t => {
  const f = await anchorRepairFixture(t)
  const { candidate } = (JSON.parse(readEvidence(f.commonDir, f.repair.acceptedRef).toString()) as ElaborationResult).rounds.at(-1)!
  const repair: ReadonlySpecRepair = { ...f.repair, applicability: candidate!.applicability, findings: f.repair.findings.map(finding => ({ ...finding, citation: { origin: 'source', ref: 'src/export.js#permitted' } })) }
  const input = { ...f.input, readonlySpecRepair: repair }
  const corrected = { ...f.corrected, applicability: repair.applicability! }
  const retained = [
    repair.findings[0],
    { code: 'acceptance-not-executed', severity: 'error', message: '同名真错误' },
    { code: 'semantic-review-required', message: '未标明严重程度' },
    { code: 'another-warning', severity: 'warning', message: '其它警告保留' },
  ] satisfies typeof f.draft.errors
  const errors = [...retained, ...Array.from({ length: 30 }, (_, index) => ({
    code: index % 2 ? 'acceptance-not-executed' : 'semantic-review-required',
    severity: 'warning' as const, message: `历史警告 ${index} ${'提示'.repeat(100)}`,
  }))]
  const history = { priorDraft: { sourceInputId: f.snapshot.id, errors }, materialErrors: errors, runtimeFindings: errors, seedFindings: errors, readonlyFindings: repair.findings, materialDiagnostics: { materialErrors: errors, otherEvidence: errors } }
  const original = JSON.stringify(history)
  const run = f.run((_request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), f.badText)
    return JSON.stringify(corrected)
  })
  const draftMaterial = { source: f.badText, errors, diagnostics: history }
  const before = f.requests.length
  const old = await elaborate(input, { draftMaterial, runner: run })
  const current = await elaborate({ ...input, requestKey: 'citation-diagnostics-v1', citationRepairDiagnostics: 'actionable-v1' }, { draftMaterial, runner: run })
  const withDefault = await elaborate({ ...input, requestKey: 'citation-default-export', citationRepairDiagnostics: 'actionable-v1', defaultExportCitation: true }, { draftMaterial, runner: run })
  assert.equal(old.status, 'complete', JSON.stringify(old.failure))
  assert.equal(current.status, 'complete', JSON.stringify(current.failure))
  assert.equal(withDefault.status, 'complete', JSON.stringify(withDefault.failure))
  const [oldGeneration, oldReview, newGeneration, newReview, defaultGeneration, defaultReview] = f.requests.slice(before)
  const diagnosis = (request: ElaborationSessionRequest) => JSON.parse(request.prompt.split('\n失败诊断（不是新授权）:\n')[1].split('\n草稿业务schema只读文件=')[0])
  const previous = diagnosis(oldGeneration)
  const currentDiagnostics = diagnosis(newGeneration)
  assert.deepEqual(previous.materialErrors, errors)
  assert.deepEqual(previous.materialDiagnostics, history)
  assert.deepEqual(currentDiagnostics.materialErrors, retained)
  assert.deepEqual(currentDiagnostics.materialDiagnostics, { ...history,
    priorDraft: { ...history.priorDraft, errors: retained }, materialErrors: retained, runtimeFindings: retained, seedFindings: retained,
    materialDiagnostics: { materialErrors: retained, otherEvidence: errors },
  })
  assert.equal(JSON.stringify(history), original)
  assert.notEqual(newGeneration.inputDigest, oldGeneration.inputDigest)
  assert.deepEqual(newGeneration.worktree, oldGeneration.worktree)
  assert.equal(newReview.prompt, oldReview.prompt)
  assert.deepEqual(newReview.worktree, oldReview.worktree)
  const defaultGuidance = 'JS/TS本地export default的精确Unit.name为default，只有实际导出语句支持该断言才引用同文件#default。核实导出正文，不能用无关声明或只转发的外部别名代替。'
  assert.equal(defaultGeneration.prompt.replace(defaultGuidance, ''), newGeneration.prompt)
  assert.equal(defaultReview.prompt.replace(defaultGuidance, ''), newReview.prompt)
  assert.notEqual(defaultGeneration.inputDigest, newGeneration.inputDigest)
  assert.notEqual(defaultReview.inputDigest, newReview.inputDigest)
  assert.deepEqual(defaultGeneration.worktree, newGeneration.worktree)
  assert.deepEqual(defaultReview.worktree, newReview.worktree)
  assert.equal(withDefault.inputDigest, old.inputDigest)
  assert.equal(withDefault.candidateDigest, old.candidateDigest)
  assert.equal(current.inputDigest, old.inputDigest)
  assert.equal(current.candidateDigest, old.candidateDigest)
  assert.equal(current.reviewPassed, true)
})


test('V1真实caller区分投影seed与完整accepted target，VERIFY剔表不误拒baseline guard', async t => {
  const f = await anchorRepairFixture(t), originalEntry = readTree(f.commonDir, f.snapshot.immutableTree).find(entry => entry.path === path)!, original = readObject(f.commonDir, originalEntry.oid).toString('utf8')
  const input: ElaborationInput = { ...f.input, requestKey: 'v1-caller-original', readonlySpecRepair: undefined, targets: [{ nodeId: 'export-contract', path, source: original, sourceDigest: originalEntry.digest }], worktree: stageWorktree(f.commonDir, f.snapshot.headCommit, f.snapshot.immutableTree) }
  const paths = readTree(f.commonDir, f.snapshot.immutableTree).map(entry => entry.path)
  const plan: SyncPartitionPlan = { version: 'sync-partitions-v1', digest: 'v1-caller-plan', expectedPaths: ['src/export.js'], dependencies: [], partitions: [{ id: 'owner', intentNodeId: 'export-contract', targets: [{ nodeId: 'export-contract', path }], readPaths: paths, writePaths: [path], sourcePaths: ['src/export.js'], changedPaths: ['src/export.js'], contextNodeIds: ['ancestor'], contractIds: [], flowIds: [], readBytes: 100, readLimitBytes: 524288, oversizedReads: [] }] }
  let local: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'> | undefined
  const save: PartitionCheckpoints['save'] = (key, value) => { if (key === 'partition:owner:elaboration') local = structuredClone(value) as NonNullable<typeof local>; return writeEvidence(f.commonDir, value) }
  const first = await elaborateSyncPartitions(input, plan, 1, { load: () => null, save }, f.run(() => JSON.stringify(draftRows(f.baseline))))
  assert.equal(first.status, 'complete')
  const prior = local!, baseline = prior.changes[0].source, projected = projectVerificationTable(baseline, [])
  assert.notEqual(projected, baseline)
  const candidate = freezeCandidate(f.snapshot, { version: 'sync-files-v1', changes: [{ path, beforeDigest: originalEntry.digest, beforeMode: originalEntry.mode, content: projected }] }, { paths: [path], contractIds: [], flowIds: [] })
  const acceptedRef = writeEvidence(f.commonDir, prior), generationRef = writeEvidence(f.commonDir, { candidate })
  const repair: ReadonlySpecRepair = { ...f.repair, candidateDigest: candidate.digest, acceptedRef, generationRef, changes: prior.changes, output: prior.rounds.at(-1)!.output, review: prior.rounds.at(-1)!.review }
  const native = f.run(() => JSON.stringify(f.corrected)), calls = f.requests.length
  let repairInputDigest: string | undefined
  const result = await elaborateSyncPartitions({ ...input, requestKey: 'v1-caller-repair' }, plan, 1, { load: () => null, save,
    loadReadonlySpecRepair: (_key, _binding, inputDigest) => ({ prior, repair: { ...repair, baseInputDigest: inputDigest } }),
    loadAcceptedElaboration: (_key, _binding, inputDigest) => { repairInputDigest = inputDigest; return null },
    loadElaborationDraft: (_key, _binding, _schemaDigest, expectedInputDigest) => {
      assert.ok(repairInputDigest && repairInputDigest !== prior.inputDigest)
      assert.equal(expectedInputDigest, repairInputDigest, '已审建规格草稿不能被当作当前只读返修的续稿')
      return null
    },
  }, async request => {
    const task = JSON.parse(request.prompt.split('任务:\n')[1].split(request.purpose === 'elaboration_generate' ? '\n失败诊断' : '\n候选范围')[0]) as { repair: { baselines: { baselineSpecPath: string }[] } }
    const entries = readTree(f.commonDir, request.worktree!.tree), baselineEntry = entries.find(entry => entry.path === task.repair.baselines[0].baselineSpecPath)!
    assert.equal(readObject(f.commonDir, baselineEntry.oid).toString('utf8'), baseline)
    if (request.purpose === 'elaboration_generate') {
      const physical = readObject(f.commonDir, entries.find(entry => entry.path === path)!.oid).toString('utf8')
      assert.equal(physical, projected); assert.ok(!parseContract({ nodeId: 'export-contract', path, source: physical }).contract!.items.some(item => item.kind === 'VERIFY'))
    }
    return native(request)
  })
  assert.equal(result.status, 'complete', JSON.stringify({ failure: result.failure, findings: result.rounds.flatMap(round => round.findings) }))
  assert.deepEqual(f.requests.slice(calls).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
  const approvedRepair = local!, priorCalls = f.requests.length
  const cached = await elaborateSyncPartitions({ ...input, requestKey: 'v1-caller-frozen-approval' }, plan, 1, { load: () => null, save,
    loadReadonlySpecRepair: (_key, _binding, inputDigest) => ({ prior, repair: { ...repair, baseInputDigest: inputDigest }, wholeFileSourcePaths: ['src/marker.py'] }),
    loadAcceptedElaboration: (_key, _binding, inputDigest) => inputDigest === approvedRepair.inputDigest ? approvedRepair : null,
  }, async () => { throw new Error('原批准应沿精确旧输入复验') })
  assert.equal(cached.status, 'complete')
  assert.equal(f.requests.length, priorCalls)

  const oldDraft = approvedRepair.rounds.at(-1)!.draft!
  const originalDraftSource = readStageDraft(f.commonDir, oldDraft, oldDraft)
  const migrated = await elaborateSyncPartitions({ ...input, requestKey: 'v1-caller-file-source-draft' }, plan, 1, { load: () => null, save,
    loadReadonlySpecRepair: (_key, _binding, inputDigest) => ({ prior, repair: { ...repair, baseInputDigest: inputDigest }, wholeFileSourcePaths: ['src/marker.py'] }),
    loadElaborationDraft: (_key, _binding, schemaDigest, inputDigest) =>
      schemaDigest === oldDraft.schemaDigest && inputDigest === approvedRepair.inputDigest ? oldDraft : null,
    loadElaborationDraftMaterial: (_key, _binding, _schemaDigest, request) => {
      assert.ok(request)
      assert.notEqual(request.binding.schemaDigest, oldDraft.schemaDigest)
      assert.equal(elaborationMaterialContext(f.commonDir, f.requests[calls], request), null)
      return null
    },
  }, f.run((_request, workspace, draftPath) => {
    assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), originalDraftSource)
    assert.match(readFileSync(join(workspace, draftPath.replace(/\.json$/, '.schema.json')), 'utf8'), /code:src\/marker\.py/)
    return JSON.stringify(f.corrected)
  }))
  assert.equal(migrated.status, 'complete')
  assert.deepEqual(f.requests.slice(priorCalls).map(request => request.purpose), ['elaboration_generate', 'elaboration_review'])
})
