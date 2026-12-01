import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { test } from 'node:test'
import { openProtocol } from '@spexcode/session-protocol'
import { sessionRecordPath } from '@spexcode/spec-core'
import { CONTRACT_COLUMNS, parseContract, parseFrontmatter } from '@spexcode/spec-core/contracts'
import { nativeWorktreePrompt, nativeWorktreeResult } from '../native-worktree-runtime.js'
import { configuredSessionApplication } from '../session-application.js'
import { readRecord, writeRecord } from '../session-record.js'
import { StructuredSessionError, structuredExecutionPolicy } from '../session-structured-policy.js'
import { sessionIdForCreateKey } from '../sessions.js'
import { syncCheckpointArtifacts } from './checkpoint-evidence.js'
import { readCodeBehaviorContext } from './code-behavior.js'
import { prepareP1ReviewChallenge, prepareSyncAdmission, runSyncOperation } from './coordinator.js'
import type { SyncCoordinatorOptions, SyncCoordinatorPlan } from './coordinator-types.js'
import { CROSS_FREEZE_IMPACT_PURPOSE, type CrossFreezeImpactEvidence, type CrossFreezeImpactOutput } from './cross-freeze-impact-review.js'
import { p1ReviewDiagnosticEvidence, p1ReviewDiagnosticMarker } from './elaboration-review-challenge.js'
import { ELABORATION_BOUNDARIES, type ElaborationResult } from './elaboration-types.js'
import type { GeneratedTargetElaboration } from './elaboration-markdown.js'
import { outputErrors } from './elaboration-schema.js'
import type { GenerationResult } from './generation-types.js'
import type { NativeRunCheckpoint } from './native-run.js'
import { migrateSyncStore } from './migrations.js'
import type { BlobRef, P1ReviewChallenge, SyncAttempt } from './operation-types.js'
import { captureInputSnapshot, contentHash, readEvidence, writeEvidence } from './snapshot.js'
import { readStageDraft } from './stage-worktree.js'
import { SyncStore, SyncStoreError } from './store.js'

const fixture = new URL('../../test/fixtures/spec-sync/export-repo/', import.meta.url)
const targetPath = '.spec/export/export-contract/spec.md'
const sourcePath = 'src/export.js'
const testPath = 'tests/export.test.mjs'
const stopBeforeGeneration = 'fixture reached P1 whole before generation'
const stopAfterCandidateReview = 'fixture reached P2 whole after independent review'
const oldReviewFailure = 'fixture old read-only reviewer stopped without a verdict'
const digest = (value: unknown): string => contentHash(JSON.stringify(value))

const modes = ['identical-visible-tree', 'identical-visible-tree-review-rules', 'identical-visible-tree-three-freezes',
  'identical-visible-tree-three-freezes-after-review-rules', 'identical-visible-tree-parent', 'identical-visible-tree-missing-old-reviewer',
  'identical-visible-tree-new-policy-same-head', 'identical-visible-tree-spec-to-code', 'identical-visible-tree-p2', 'identical-visible-tree-p2-omitted-edge',
  'identical-visible-tree-p2-unrelated-test', 'identical-visible-tree-p2-builder-planning-unrelated-test', 'identical-visible-tree-p2-sibling-test',
  'identical-visible-tree-p2-builder-mixed', 'identical-visible-tree-p2-builder-planning-mixed', 'residual-p1-mixed',
  'identical-visible-tree-p2-builder-spec', 'identical-visible-tree-p2-builder-combined', 'identical-visible-tree-p2-builder-review-only',
  'identical-visible-tree-p2-builder-three-freezes', 'identical-visible-tree-p2-builder-planning', 'identical-visible-tree-p2-builder-planning-three-freezes',
  'identical-visible-tree-p2-builder-planning-formal-retry', 'identical-visible-tree-p2-builder-planning-formal-retry-generation-budget',
  'identical-visible-tree-p2-builder-planning-formal-retry-wrong-role',
  'identical-visible-tree-p2-builder-planning-formal-retry-precise',
  'retained-author-after-equivalence', 'retained-author-after-impact', 'retained-author-after-affected', 'retained-author-after-impact-copy',
  'retained-author-after-formal-retry-copy', 'native-parent-after-formal-retry-copy',
  'cross-freeze-draft-repair', 'cross-freeze-draft-repair-legacy',
  'old-approved', 'old-unapproved', 'current-reviewer-absent', 'prior-attempt-reviewer-present', 'prior-attempt-reviewer-absent', 'operator-challenge',
  'formal-retry-before-p1', 'impact-format-retry', 'impact-format-formal-retry', 'impact-format-formal-retry-missing-native',
  'impact-format-formal-retry-missing-sibling-reviewer'] as const
for (const mode of modes) test('跨冻结正式 P1/P2 复用与冷验 ' + mode, async t => {
  const identical = mode.startsWith('identical-visible-tree')
  const siblingTestChange = mode.endsWith('sibling-test')
  const mixedDelta = mode.endsWith('-mixed')
  const residualMixed = mode === 'residual-p1-mixed'
  const scopedTestChange = mode.endsWith('unrelated-test') || siblingTestChange || mixedDelta
  const unrelatedTest = 'tests/another-module.test.mjs'
  const unrelatedSource = 'src/another-module.js'
  const reuseBuilder = mode.startsWith('identical-visible-tree-p2-builder')
  const builderReviewOnly = mode === 'identical-visible-tree-p2-builder-review-only'
  const builderThreeFreezes = reuseBuilder && mode.endsWith('three-freezes')
  const plannedBuilder = mode.startsWith('identical-visible-tree-p2-builder-planning')
  const formalP2Retry = mode.startsWith('identical-visible-tree-p2-builder-planning-formal-retry')
  const wrongExpansionRole = mode === 'identical-visible-tree-p2-builder-planning-formal-retry-wrong-role'
  const preciseP2Retry = mode === 'identical-visible-tree-p2-builder-planning-formal-retry-precise'
  const formalP2RetryCalls = mode.endsWith('generation-budget') ? 2 : 1
  const candidateReview = mode.startsWith('identical-visible-tree-p2')
  const omitV2Edge = mode === 'identical-visible-tree-p2-omitted-edge'
  const changedParallel = mode === 'identical-visible-tree-new-policy-same-head'
  const retainedAuthor = mode.startsWith('retained-author-')
  const retainedMiddleAffected = mode === 'retained-author-after-affected'
  const retainedMiddleCopy = mode === 'retained-author-after-impact-copy'
  const retainedFormalCopy = mode === 'retained-author-after-formal-retry-copy'
  const nativeParentFormalCopy = mode === 'native-parent-after-formal-retry-copy'
  const retainedMiddleImpact = mode === 'retained-author-after-impact' || retainedMiddleAffected || retainedMiddleCopy
  const draftRepair = mode.startsWith('cross-freeze-draft-repair')
  const legacyDraftRepair = mode === 'cross-freeze-draft-repair-legacy'
  const specToCode = mode === 'identical-visible-tree-spec-to-code' || retainedAuthor || draftRepair || residualMixed
  const parentInterface = mode === 'identical-visible-tree-parent' || candidateReview && !plannedBuilder || draftRepair || nativeParentFormalCopy
  const threeFreezes = mode.startsWith('identical-visible-tree-three-freezes')
  const reviewRules = mode === 'identical-visible-tree-review-rules' || mode === 'identical-visible-tree-three-freezes-after-review-rules'
  const missingOldReviewer = mode === 'identical-visible-tree-missing-old-reviewer'
  const oldApproved = mode !== 'old-unapproved', operatorChallenge = mode === 'operator-challenge'
  const formalImpactRetry = mode.startsWith('impact-format-formal-retry')
  const retryImpactFormat = mode === 'impact-format-retry' || formalImpactRetry
  const acrossAttempt = mode.startsWith('prior-attempt-') || operatorChallenge || mode === 'impact-format-retry' || retainedMiddleCopy
  const testHome = process.env.SPEXCODE_TEST_HOME
  assert.ok(testHome, '正式会话夹具必须通过 test-home 隔离')
  assert.equal(process.env.SPEX_SESSION_DATABASE_PATH, join(testHome, 'sessions.sqlite'))
  const parent = realpathSync(mkdtempSync(join(tmpdir(), 'sync-cross-freeze-p1-coordinator-')))
  const root = join(parent, 'source'), managedRoot = join(parent, 'managed'), artifactRoot = join(parent, 'artifacts')
  cpSync(fixture, root, { recursive: true })
  mkdirSync(managedRoot, { mode: 0o700 })
  mkdirSync(artifactRoot, { mode: 0o700 })
  const previousCwd = process.cwd(), dbPath = join(parent, 'sync.sqlite')
  let protocol = openProtocol(dbPath)
  t.after(() => {
    process.chdir(previousCwd)
    protocol.close()
    rmSync(parent, { recursive: true, force: true })
  })
  await migrateSyncStore(protocol, { backupPath: join(parent, 'sync.backup') })
  const git = (cwd: string, ...args: string[]) => execFileSync('git', [
    '-c', 'core.hooksPath=/dev/null', '-c', 'user.name=Native Fixture', '-c', 'user.email=fixture@example.invalid',
    '-C', cwd, ...args,
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
  const commit = (message: string) => {
    git(root, 'add', '-A')
    git(root, 'commit', '-qm', message)
    assert.equal(git(root, 'status', '--porcelain'), '')
  }
  const siblingTarget = '.spec/export/import-contract/spec.md', siblingSource = 'src/import.js'
  const hasSibling = retryImpactFormat || siblingTestChange
  const siblingTest = 'tests/import.test.mjs', changedTest = siblingTestChange ? siblingTest : unrelatedTest
  if (hasSibling) {
    for (const [from, to] of [[targetPath, siblingTarget], [sourcePath, siblingSource], ['tests/export.test.mjs', 'tests/import.test.mjs']]) {
      const source = readFileSync(join(root, from), 'utf8').replaceAll('export-job', 'import-job').replaceAll('EXPORT', 'IMPORT')
        .replaceAll('export-contract', 'import-contract').replaceAll('ExportService', 'ImportService')
        .replaceAll(sourcePath, siblingSource).replaceAll('tests/export.test.mjs', 'tests/import.test.mjs')
      mkdirSync(dirname(join(root, to)), { recursive: true })
      writeFileSync(join(root, to), source, 'utf8')
    }
  }
  const parentPath = '.spec/export/spec.md', parentId = 'REQ-PARENT-EXPORT', currentParentId = 'REQ-PARENT-EXPORT-V2'
  if (parentInterface) {
    writeFileSync(join(root, parentPath), `---
title: 导出接口
contract-schema: sync-v1
---

## raw source

任务完成后允许所有者下载首次发布的导出结果。

## expanded spec

### REQ

| id | goal | source | constraints | success | depends-on |
| --- | --- | --- | --- | --- | --- |
| ${parentId} | 下载首次导出结果 | user:raw | 仅所有者可下载 | 返回首次发布结果 | - |
`, 'utf8')
    const leaf = readFileSync(join(root, targetPath), 'utf8')
      .replace('| FLOW-EXPORT-01 | REQ-EXPORT-01 |', `| FLOW-EXPORT-01 | REQ-EXPORT-01,${parentId} |`)
      .replace('| AC-EXPORT-03 | RULE-EXPORT-01 |', `| AC-EXPORT-03 | ${parentId},RULE-EXPORT-01 |`)
    writeFileSync(join(root, targetPath), draftRepair
      ? leaf.replace('成功任务可由所有者下载首次发布结果 | - |', `成功任务可由所有者下载首次发布结果 | ${parentId} |`)
      : leaf, 'utf8')
  }
  if (plannedBuilder) {
    const leaf = readFileSync(join(root, targetPath), 'utf8').replace(/^code:\n  - src\/export\.js#ExportService\n/m, '')
    writeFileSync(join(root, targetPath), leaf, 'utf8')
  }
  const environment = { version: 'trusted-test-v1', image: 'node@sha256:' + 'a'.repeat(64), platform: 'linux/arm64',
    memoryBytes: 10_000_000, cpus: 1, pidsLimit: 64, scratchBytes: 1_000_000, logBytes: 100_000 } as const
  if (scopedTestChange && !siblingTestChange) writeFileSync(join(root, unrelatedTest), 'export {}\n', 'utf8')
  if (mixedDelta) writeFileSync(join(root, unrelatedSource), 'export const other = 1\n', 'utf8')
  writeFileSync(join(root, '.spec/spexcode.json'), JSON.stringify({ mainBranch: 'main', harnesses: [], ...(scopedTestChange ? { sync: {
    version: 'sync-settings-v1', sourcePaths: ['src'], testPaths: ['tests'], readPaths: [], facts: [], mandatoryTests: [],
    budget: { mode: 'unlimited' }, verifications: [{ definition: { id: 'VERIFY-EXPORT-01', command: ['node', '--test', testPath], cwd: '.', timeoutMs: 10_000 }, environment }],
  } } : {}) }), 'utf8')
  git(root, 'init', '-q', '-b', 'main')
  commit('old clean committed initial')
  process.chdir(root)
  const oldInput = await captureInputSnapshot(root, { committed: true }), commonDir = oldInput.source.commonDir
  const read = <T>(ref: BlobRef): T => JSON.parse(readEvidence(commonDir, ref).toString('utf8'))
  let store = new SyncStore(protocol, { readBlob: ref => readEvidence(commonDir, ref) })
  const reopen = () => {
    protocol.close()
    protocol = openProtocol(dbPath)
    store = new SyncStore(protocol, { readBlob: ref => readEvidence(commonDir, ref) })
  }
  const targets = [{ nodeId: 'export-contract', path: targetPath, decision: 'EXPORT-POLICY' },
    ...(hasSibling ? [{ nodeId: 'import-contract', path: siblingTarget, decision: 'IMPORT-POLICY' }] : []),
    ...(parentInterface ? [{ nodeId: 'export', path: parentPath, decision: 'EXPORT-INTERFACE' }] : [])]
  const targetSources = new Map(targets.map(({ path }) => [path, readFileSync(join(root, path), 'utf8')]))
  const verifications = targets.flatMap(({ nodeId, path }) => parseContract({ nodeId, path, source: targetSources.get(path)! }).contract!.items
    .filter(item => item.kind === 'VERIFY').map(({ id, command, cwd, timeoutMs }) => ({ definition: { id, command, cwd, timeoutMs }, environment })))
  const sourcePaths = hasSibling ? [sourcePath, siblingSource] : [sourcePath]
  let plan: Extract<SyncCoordinatorPlan, { version: 'sync-coordinator-v2' }> = {
    version: 'sync-coordinator-v2', direction: mode === 'identical-visible-tree-p2-builder-combined' ? 'combined' : specToCode || reuseBuilder ? 'spec_to_code' : 'code_to_spec', agentWorkflow: 'native-worktree-v1',
    intentNodeId: 'export-contract', sourcePaths, readPaths: ['.spec', 'src', 'tests'], writePaths: reuseBuilder || draftRepair ? ['.spec', 'src', 'tests'] : ['.spec'],
    targets: targets.map(({ nodeId, path }) => ({ nodeId, path })),
    facts: targets.map(({ path, decision }) => ({ source: 'decision:' + decision, text: targetSources.get(path)! })), verifications, mandatoryTests: [],
    partitionPolicy: { version: 'sync-partition-policy-v1', maxReadBytes: 32768, maxParallel: 1 },
  }
  const admit = async (input: typeof oldInput, name: string) => {
    const executionScope = { paths: [...targets.map(target => target.path), ...sourcePaths, ...(preciseP2Retry ? ['tests/export.test.mjs'] : [])], contractIds: [], flowIds: [] }
    const resources = executionScope.paths.map(path => ({ kind: 'path' as const, path }))
    const ids = preciseP2Retry ? parseContract({ nodeId: 'export-contract', path: targetPath, source: targetSources.get(targetPath)! }).contract!.items
      .filter(item => item.kind !== 'VERIFY').map(item => ({ kind: item.kind === 'FLOW' ? 'flow' as const : 'contract' as const, id: item.id })) : []
    const selected = operatorChallenge || retryImpactFormat || preciseP2Retry ? store.readBaselineSelection(input.source, [...resources, ...ids]) : undefined
    if (selected && !('selection' in selected)) assert.fail(selected.failure.message)
    const next = store.admitAndEnqueue(await prepareSyncAdmission(input, plan, {
      ingressKey: name, rootCauseId: name, origin: 'initial', budget: { maxAttempts: acrossAttempt ? 2 : 1, maxCalls: candidateReview && !reuseBuilder && !siblingTestChange && name === 'p1-current-initial' ? 1 : 24, maxRepairs: retryImpactFormat ? 1 : 0, timeoutMs: 120_000 },
      managedRoot, model: 'claude:default', ...(selected ? { baselineSelection: selected.selection, executionScope } : {}),
    }))
    assert.equal(next.retryOf, undefined)
    return store.ackDispatch(input.source.repositoryId, next.dispatchMessageId)
  }
  const stages = (attempt: SyncAttempt) => new Map(attempt.checkpointRefs.flatMap(ref => {
    const wrapper = read<{ stage?: string; resultRef: BlobRef }>(ref)
    return wrapper.stage ? [[wrapper.stage, wrapper.resultRef] as const] : []
  }))
  const calls: { operationId: string; purpose: string; sessionId: string; owner?: string; impact?: 'p0' | 'p1' }[] = []
  let siblingPartition: string | undefined
  const impactDrafts = new Map<string, Buffer[]>()
  let firstImpactOwner: string | undefined, failedImpactOwner: string | undefined
  const old = await admit(oldInput, 'p1-old-initial')
  let active = old
  let impactPrevious = oldInput
  let originalDraftSource: string | undefined
  let stopBeforeP2 = false
  let challenge: P1ReviewChallenge | undefined
  let rejectedReviewSeed: { baseCommit: string; tree: string; mode: 'read' } | undefined
  const options: SyncCoordinatorOptions = {
    plan, readCurrentPlan: () => plan, managedRoot, artifactRoot,
    tools: { trustedRuntimeRoot: parent, toolEntry: join(parent, 'unused'), canonicalHooksDir: join(parent, 'unused-hooks') },
    nativeExecution: { pollMs: 2, runtime: {
      readRecord, cancel: async () => assert.fail('夹具禁止真实会话控制'),
      run: async request => {
        const seed = request.worktree!, createKey = request.sessionCreateKey!, sessionId = sessionIdForCreateKey(createKey)
        const threadId = 'thread-' + sessionId, turnId = 'turn-' + sessionId, branch = 'codex/cross-freeze-p1-fixture-' + sessionId
        const workspace = join(parent, sessionId)
        git(root, 'worktree', 'add', '-q', '-b', branch, workspace, seed.baseCommit)
        let output: unknown, draft: unknown, owner: string | undefined, impact: 'p0' | 'p1' | undefined
        const impactFiles = request.purpose === CROSS_FREEZE_IMPACT_PURPOSE ? git(workspace, 'ls-files', '.spex-sync-drafts').split('\n') : []
        const scopePath = impactFiles.find(path => path.endsWith('/scope.json'))
        if (scopePath) {
          assert.equal(seed.mode, 'read')
          assert.ok(mixedDelta)
          const material = JSON.parse(readFileSync(join(workspace, scopePath), 'utf8')) as { changes: { path: string }[] }
          assert.deepEqual(material.changes.map(change => change.path), [unrelatedSource])
          owner = 'source-scope'
          output = { inputDigest: request.inputDigest, paths: [{ path: unrelatedSource, affectedOwners: [],
            evidence: 'The separate module has no caller in any workflow or contract in the stage.' }] }
        } else if (request.purpose === CROSS_FREEZE_IMPACT_PURPOSE) {
          assert.equal(seed.mode, 'read')
          const materialPath = impactFiles.find(path => path.endsWith('/review.json'))!
          const material = JSON.parse(readFileSync(join(workspace, materialPath), 'utf8')) as CrossFreezeImpactEvidence['binding']
            & { previous: { commit: string }; current: { commit: string }; changes: { path: string }[]; approvalFile: string | null }
          impact = material.stage; owner = material.owner
          const testOnlyFreeze = retainedAuthor || nativeParentFormalCopy
          const changedPaths = residualMixed ? [testPath] : siblingTestChange ? [siblingTest] : draftRepair ? [targetPath, parentPath] : testOnlyFreeze ? [testPath] : identical ? [] : sourcePaths
          assert.deepEqual(material.changes.map(change => change.path), changedPaths)
          if (residualMixed) {
            assert.deepEqual(material.omittedSourcePaths, [unrelatedSource])
            assert.deepEqual(material.omittedTestPaths, [unrelatedTest])
            assert.ok(material.sourceScopeRef)
          }
          if (changedPaths.length) {
            const patch = readFileSync(join(workspace, dirname(materialPath), 'changes.diff'), 'utf8')
            if (retainedAuthor && impactPrevious !== oldInput) {
              assert.match(patch, /^\+\/\/ test-only freeze change C$/m)
              assert.doesNotMatch(patch, /^\+\/\/ test-only freeze change B$/m)
            } else if (residualMixed) assert.match(patch, /^\+\/\/ local test change$/m)
            else if (draftRepair) assert.match(patch, new RegExp(currentParentId))
            else if (siblingTestChange) assert.match(patch, /^\+\/\/ isolated test change$/m)
            else assert.match(patch, testOnlyFreeze ? /^\+\/\/ test-only freeze change B$/m : /H2 comment only/)
          }
          assert.equal(material.previous.commit, impactPrevious.headCommit)
          assert.equal(material.current.commit, active.input.headCommit)
          if (impact === 'p1') {
            const originalRows = JSON.parse(readFileSync(join(workspace, dirname(materialPath), 'candidate.json'), 'utf8')) as { version: string }
            assert.equal(originalRows.version, 'elaboration-target-rows-v3')
            assert.equal(material.approvalFile !== null, oldApproved)
            if (material.approvalFile) {
              const originalApproval = JSON.parse(readFileSync(join(workspace, dirname(materialPath), material.approvalFile), 'utf8')) as ElaborationResult
              assert.equal(originalApproval.structurePassed, true)
              assert.equal(originalApproval.reviewPassed, true)
            }
          }
          const applicability = retainedMiddleAffected && impactPrevious === oldInput ? 'affected' : 'reuse'
          const reason = applicability === 'affected' ? 'Require a new author after the test change.' : 'The observed change preserves the partition obligations.'
          const verdict = { inputDigest: request.inputDigest, verdict: applicability,
            history: { previousCommit: material.previous.commit, currentCommit: material.current.commit,
              evidence: testOnlyFreeze ? testPath : sourcePath, reason: testOnlyFreeze ? reason : 'Business behavior is unchanged.' },
            paths: material.changes.map(({ path }) => ({ path, verdict: applicability, evidence: path, reason: testOnlyFreeze ? reason : 'Only a source comment changed.' })),
          } satisfies CrossFreezeImpactOutput
          if (retryImpactFormat && impact === 'p1') {
            const bytes = readFileSync(join(workspace, dirname(materialPath), 'candidate.json'))
            const drafts = impactDrafts.get(owner) ?? []
            drafts.push(bytes)
            impactDrafts.set(owner, drafts)
            firstImpactOwner ??= owner
            if (!failedImpactOwner && firstImpactOwner !== owner) {
              failedImpactOwner = owner
              verdict.paths[1] = { ...verdict.paths[0] }
              assert.deepEqual(outputErrors(verdict, request.schema), [], '业务路径重复但 JSON 结构仍满足正式 Native schema')
            }
          }
          output = verdict
        } else if (request.purpose.startsWith('code_behavior_')) {
          const { task, pendingAnalysis } = readCodeBehaviorContext(request, commonDir)
          const paths = task.requiredChangedPaths as string[]
          owner = (task.partition as { id: string }).id
          if (paths.includes(siblingSource)) siblingPartition = owner
          const rule = paths.includes(parentPath) ? parentId : paths.includes(siblingSource) ? 'RULE-IMPORT-05' : 'RULE-EXPORT-05'
          draft = pendingAnalysis ? {
            inputDigest: request.inputDigest, analysisDigest: pendingAnalysis.analysisDigest, verdict: 'accept',
            checkedPaths: paths, checkedChangeIds: pendingAnalysis.analysis.changes.map(change => change.id), findings: [],
          } : { changes: paths.map(path => ({ kind: 'refactor', paths: [path], affectedIds: [rule], ruleIds: [rule],
            originalIntent: '保留原业务', previousBehavior: '保留权限、异步状态和交付行为', sourceBehavior: '现有重构不变更原业务语义',
            deliveryBehavior: '保留原交付行为', evidence: path, counterexample: '保留原任务权限和既有状态事件' })),
          facts: [], acceptanceChanges: [], newNodes: [], resolutions: [] }
        } else if (request.purpose === 'elaboration_generate') {
          const rows: GeneratedTargetElaboration = { version: 'elaboration-target-rows-v3', changes: [],
            applicability: ELABORATION_BOUNDARIES.map(boundary => ({ boundary, applies: false, basis: '现有冻结契约逐值保留', affectedIds: [] })) }
          if (draftRepair || nativeParentFormalCopy) {
            const task = JSON.parse(request.prompt.split('\n任务:\n')[1].split('\n')[0]) as { targets: { path: string }[]; partitionBinding: { partitionId: string } }
            owner = task.partitionBinding.partitionId
            const target = task.targets[0].path
            if (draftRepair && target === targetPath || nativeParentFormalCopy && target === parentPath) {
              const source = readFileSync(join(workspace, target), 'utf8')
              const contract = parseContract({ nodeId: target === parentPath ? 'export' : 'export-contract', path: target, source }).contract!
              const req = contract.items.find(item => item.kind === 'REQ')!
              const tables = Object.fromEntries(Object.keys(CONTRACT_COLUMNS).map(kind => [kind, []])) as unknown as GeneratedTargetElaboration['changes'][number]['tables']
              tables.REQ = [{ id: req.id, goal: req.goal, source: `${req.source.kind}:${req.source.ref}`, constraints: req.constraints, success: req.success, 'depends-on': req.dependsOn }]
              rows.changes.push({ targetIndex: 0, title: String(parseFrontmatter(source).fm.title), description: '', code: contract.code, related: contract.related, prose: null, tables, removeIds: [] })
              if (draftRepair && active.id !== old.id) {
                assert.ok(calls.some(call => call.operationId === active.id && call.impact === 'p1' && call.owner === owner), '已通过实际 P1 影响复核')
                const path = /草稿文件=([^\s；]+)/.exec(request.prompt)![1]
                assert.match(readFileSync(join(workspace, parentPath), 'utf8'), new RegExp(currentParentId))
                if (legacyDraftRepair) {
                  assert.equal(existsSync(join(workspace, path)), false)
                  assert.match(request.prompt, /首次实际创建/)
                } else {
                  assert.equal(existsSync(join(workspace, path)), true, '新作者应从当前可写 seed 的原稿字节续稿')
                  assert.equal(readFileSync(join(workspace, path), 'utf8'), originalDraftSource)
                  assert.match(request.prompt, /非权威历史稿/)
                  const diagnostic = JSON.parse(request.prompt.split('\n失败诊断（不是新授权）:\n')[1].split('\n')[0])
                  assert.deepEqual(diagnostic.map(({ code, itemId }: { code: string; itemId: string }) => ({ code, itemId })),
                    [{ code: 'dangling-reference', itemId: 'REQ-EXPORT-01' }])
                  assert.equal(diagnostic[0].path, targetPath)
                  assert.deepEqual(diagnostic[0].relatedIds, [parentId])
                  assert.match(diagnostic[0].message, new RegExp(`depends-on.*${parentId}`))
                }
              }
            }
          }
          draft = rows
        } else if (plannedBuilder && request.purpose === 'implementation_plan') {
          assert.equal(seed.mode, 'read')
          output = { version: 'sync-implementation-plan-v1', paths: [sourcePath] }
        } else if (reuseBuilder && request.purpose === 'code_generate') {
          assert.equal(seed.mode, 'edit')
          owner = request.requestKey.split(':generation:partition:')[1].slice(0, -':code_generate'.length)
          const source = join(workspace, sourcePath)
          writeFileSync(source, readFileSync(source, 'utf8') + '\n// Real implementation builder commit\n', 'utf8')
          if (plannedBuilder) {
            const spec = join(workspace, targetPath)
            writeFileSync(spec, readFileSync(spec, 'utf8').replace('contract-schema: sync-v1\n', 'contract-schema: sync-v1\ncode:\n  - src/export.js#ExportService\n'), 'utf8')
          }
          git(workspace, 'add', sourcePath, ...(plannedBuilder ? [targetPath] : []))
          git(workspace, 'commit', '-qm', 'Native fixture implements the authorized source')
          output = { summary: 'Native fixture changed the source in Git' }
        } else if (candidateReview && request.purpose === 'code_review') {
          assert.equal(seed.mode, 'read')
          const binding = JSON.parse(request.prompt.split('\n候选绑定:\n')[1]) as { inputId: string; candidateDigest: string; requiredIds: string[]; candidateTree: string }
          assert.equal(binding.candidateTree, seed.tree)
          const reviewOnly = request.requestKey.split(':generation:final:')[1]
          owner = reviewOnly.slice(0, -':code_review'.length)
          output = { inputId: binding.inputId, candidateDigest: binding.candidateDigest, verdict: 'accept', checkedIds: binding.requiredIds, findings: [] }
        } else {
          assert.equal(request.purpose, 'elaboration_review')
          assert.equal(seed.mode, 'read')
          const task = JSON.parse(request.prompt.split('\n任务:\n')[1].split('\n')[0]) as { targets: { path: string }[]; partitionBinding: { partitionId: string } }
          owner = task.partitionBinding.partitionId
          const reviewedPath = task.targets[0].path
          assert.equal(readFileSync(join(workspace, reviewedPath), 'utf8'), targetSources.get(reviewedPath))
          if (active.id !== old.id && residualMixed) assert.match(readFileSync(join(workspace, testPath), 'utf8'), /local test change/)
          else if (active.id !== old.id && !identical && !retainedAuthor && !draftRepair && !nativeParentFormalCopy) assert.match(readFileSync(join(workspace, sourcePath), 'utf8'), /H2 comment only/)
          if (operatorChallenge && active.id !== old.id && !challenge) {
            rejectedReviewSeed = { ...seed, mode: 'read' }
            output = { verdict: 'repair', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [{
              code: 'verify-test-reference', kind: 'repair', affectedIds: ['REQ-EXPORT-01'], message: '复查验收的测试引用',
              evidence: 'tests/export.test.mjs 与候选契约', decision: '核对原绑定',
            }] }
          } else {
            if (challenge) {
              assert.match(request.prompt, new RegExp(p1ReviewDiagnosticMarker(challenge.diagnosticRef)))
              assert.deepEqual(seed, rejectedReviewSeed, '正式复审必须读取原候选的同一 Git 树')
            }
            output = { verdict: 'accept', checkedBoundaries: [...ELABORATION_BOUNDARIES], findings: [] }
          }
        }
        if (draft) {
          assert.equal(seed.mode, 'edit')
          const draftPath = /草稿文件=([^\s；]+)/.exec(request.prompt)?.[1]
          assert.ok(draftPath)
          mkdirSync(dirname(join(workspace, draftPath)), { recursive: true })
          writeFileSync(join(workspace, draftPath), JSON.stringify(draft, null, 2) + '\n', 'utf8')
          git(workspace, 'add', draftPath)
          git(workspace, 'commit', '-qm', 'Native P1 fixture draft')
          output = { summary: 'Native fixture committed its Git draft' }
        }
        calls.push({ operationId: active.id, purpose: request.purpose, sessionId, ...(impact ? { impact } : {}), ...(owner ? { owner } : {}) })
        const worktree = nativeWorktreeResult(workspace, seed), resultDigest = digest(output)
        const execution = structuredExecutionPolicy(request)
        const fails = active.id === old.id && !oldApproved && request.purpose === 'elaboration_review'
        configuredSessionApplication().createSession({ sessionId, status: 'awaiting' })
        writeRecord({ session: sessionId, governed: true, worktreePath: workspace, base: seed.baseCommit, forkCommit: seed.baseCommit, branch,
          title: null, name: null, parent: null, issues: [], issue: null, proposal: null, merges: 0, note: null, sortKey: null,
          createdAt: Date.now(), harness: 'claude', harnessSessionId: threadId, runtimeStartToken: null, status: 'awaiting',
          stopped: false, archived: false, closedAt: null, launcher: null, launchCmd: null, launchOwner: null,
          createRequestId: contentHash(createKey), createPayloadHash: digest({ prompt: nativeWorktreePrompt(request.prompt, seed), parent: null, launcher: null, base: seed.baseCommit, structuredExecution: execution }),
          structuredExecution: fails ? { ...execution, state: 'failed', threadId, turnId,
            errorCode: 'native_rpc_timeout', error: oldReviewFailure,
            cancellation: { reason: 'cancelled', requestedAt: Date.now(), nativeStopped: true, acknowledged: false, nativeStatus: 'stopped' },
          } : { ...execution, state: 'completed', threadId, turnId, output, resultDigest, resultWorktree: worktree },
        })
        if (fails) throw new StructuredSessionError('native_rpc_timeout', oldReviewFailure, { sessionId, threadId, turnId })
        return { sessionId, threadId, turnId, output, resultDigest, worktree }
      },
    } },
  }
  let interruptAfter: string | undefined
  let failAfterP0 = false
  let omittedBudgetHint: { minimumCalls: number; remainingCalls: number } | undefined
  const runUntilP1 = async () => {
    const checkpoint = store.checkpoint.bind(store)
    store.checkpoint = (fence, ref) => {
      const wrapper = read<{ stage?: string; resultRef: BlobRef }>(ref)
      const { stage, resultRef } = wrapper
      if (reviewRules && active.id !== old.id && stage === 'elaboration-draft-protocol') {
        const { reviewItemIdGuidance, ...changed } = read<Record<string, unknown>>(resultRef)
        assert.equal(reviewItemIdGuidance, 'contract-item-ids-v1')
        const replacement = writeEvidence(commonDir, changed)
        checkpoint(fence, { ...writeEvidence(commonDir, { ...wrapper, resultRef: replacement }), artifacts: syncCheckpointArtifacts(changed, replacement) })
        throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture restarts with frozen review guidance')
      }
      if (legacyDraftRepair && active.id !== old.id && stage === 'elaboration-draft-protocol') {
        const { crossFreezeDraftRepair: _mode, ...original } = read<Record<string, unknown>>(resultRef)
        const replacement = writeEvidence(commonDir, original)
        checkpoint(fence, { ...writeEvidence(commonDir, { ...wrapper, resultRef: replacement }), artifacts: syncCheckpointArtifacts(original, replacement) })
        throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture restarts with original draft protocol')
      }
      if (retryImpactFormat && active.id !== old.id && stage === 'partition-budget' && store.readAttempt(fence.attemptId).number === 2) {
        store.assertWriteFence(fence)
        omittedBudgetHint = read(resultRef)
        return store.readAttempt(fence.attemptId)
      }
      if (omitV2Edge && active.id !== old.id && stage === 'generation' && interruptAfter === stage) {
        const original = read<GenerationResult>(resultRef), edge = original.partitionEvidence?.find(item => item.partitionId.startsWith('edge:'))
        assert.ok(edge?.inheritedReview)
        const filtered = { ...original, partitionEvidence: original.partitionEvidence!.filter(item => item !== edge), traces: original.traces.filter(trace => trace.sessionId !== edge.traces[0].sessionId) }
        const replacement = writeEvidence(commonDir, filtered)
        checkpoint(fence, { ...writeEvidence(commonDir, { ...wrapper, resultRef: replacement }), artifacts: syncCheckpointArtifacts(filtered, replacement) })
        throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture resumes with a missing independently required edge')
      }
      const saved = checkpoint(fence, ref)
      if (failAfterP0 && stage === 'analysis') throw new StructuredSessionError('unsupported', 'fixture stopped after P0 and before P1 dispatch')
      if (stage && stage === interruptAfter) throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture exits after saving ' + stage)
      if (candidateReview && stage === 'generation' && (active.id === old.id || builderThreeFreezes)) throw new StructuredSessionError('unsupported', stopAfterCandidateReview)
      if ((!candidateReview || stopBeforeP2) && stage === 'elaboration') throw new StructuredSessionError('unsupported', stopBeforeGeneration)
      return saved
    }
    try { return await runSyncOperation(store, active.id, options) }
    finally { store.checkpoint = checkpoint }
  }
  const first = await runUntilP1()
  assert.equal(first.failure?.message, candidateReview ? stopAfterCandidateReview : stopBeforeGeneration, JSON.stringify({ failure: first.failure, calls, stages: [...stages(store.listAttempts(old.id)[0]).keys()] }))
  assert.equal(first.operation.phase, 'failed')
  assert.deepEqual(calls.map(call => call.purpose), [
    ...((!specToCode && !reuseBuilder) || preciseP2Retry ? targets.flatMap(() => ['code_behavior_analyze', 'code_behavior_review']) : []),
    ...targets.flatMap(() => ['elaboration_generate', 'elaboration_review']),
    ...plannedBuilder ? ['implementation_plan'] : [],
    ...reuseBuilder ? ['code_generate'] : [],
    ...candidateReview ? Array.from({ length: plannedBuilder ? 1 : siblingTestChange ? 3 : 2 }, () => 'code_review') : [],
  ])
  const [oldAttempt] = store.listAttempts(old.id), oldStages = stages(oldAttempt)
  const oldStage = [...oldStages].find(([key, ref]) => /^partition:[^:]+:elaboration$/.test(key)
    && (nativeParentFormalCopy ? read<ElaborationResult>(ref).phase === 'interface_seed' : !draftRepair || read<ElaborationResult>(ref).phase === undefined))
  assert.ok(oldStage)
  const [localKey, oldRef] = oldStage, original = read<ElaborationResult>(oldRef), oldRound = original.rounds.at(-1)!
  assert.equal(original.structurePassed, true)
  assert.equal(original.reviewPassed, oldApproved)
  assert.ok(oldRound.draft)
  assert.ok(oldApproved ? oldRound.review?.verdict === 'accept' : oldRound.review === null && oldRound.reviewOutput === null)
  assert.ok(store.listResources(oldAttempt.id).every(resource => resource.phase === 'removed'))
  assert.equal(store.readRetryEligibility(old.id).eligible, true)
  const oldDraft = readStageDraft(commonDir, oldRound.draft, oldRound.draft)
  if (draftRepair) originalDraftSource = oldDraft

  const formalElaborationRetry = async (input: typeof oldInput) => {
    const parent = active
    const retry = store.admitAndEnqueue(await prepareSyncAdmission(input, plan, {
      ingressKey: 'p1-middle-formal-retry', rootCauseId: 'p1-middle-formal-retry', retryOf: parent.id,
      origin: parent.origin, budget: parent.budget, managedRoot, model: 'claude:default',
      baselineSelection: store.readBusinessBaselineSelection(parent.id), executionScope: parent.scope, impactDigest: parent.impactDigest,
    }))
    active = store.ackDispatch(input.source.repositoryId, retry.dispatchMessageId)
    assert.equal(active.retryOf, parent.id)
    assert.equal(active.input.id, parent.input.id)
    const carried = await runUntilP1()
    assert.equal(carried.failure?.message, stopBeforeGeneration, JSON.stringify(carried.failure))
    const [attempt] = store.listAttempts(active.id)
    assert.deepEqual(attempt.dispatchPlans, [])
    return attempt
  }
  let nativeParentCopy: SyncAttempt | undefined
  if (nativeParentFormalCopy) {
    assert.equal(oldRound.crossFreezeAuthor, undefined)
    assert.equal(oldRound.inheritedReview, undefined)
    assert.deepEqual(oldRound.traces.map(trace => trace.purpose), ['elaboration_generate', 'elaboration_review'])
    nativeParentCopy = await formalElaborationRetry(oldInput)
    const copied = stages(nativeParentCopy)
    assert.deepEqual(copied.get(localKey), oldRef)
    assert.deepEqual(read(copied.get(localKey + ':provenance')!), {
      fromOperationId: old.id, fromAttemptId: oldAttempt.id, resultRef: oldRef,
    })
  }

  if (draftRepair) {
    for (const path of [targetPath, parentPath]) {
      const next = targetSources.get(path)!.replaceAll(parentId, currentParentId)
      writeFileSync(join(root, path), next, 'utf8')
      targetSources.set(path, next)
    }
    commit('new committed parent interface uses a different requirement identity')
  } else if (changedParallel) {
    plan = { ...plan, partitionPolicy: { ...plan.partitionPolicy, maxParallel: 2 } }
    options.plan = plan
  } else if (scopedTestChange) {
    writeFileSync(join(root, changedTest), readFileSync(join(root, changedTest), 'utf8') + '\n// isolated test change\n', 'utf8')
    if (mixedDelta) writeFileSync(join(root, unrelatedSource), 'export const other = 2\n', 'utf8')
    if (residualMixed) writeFileSync(join(root, testPath), readFileSync(join(root, testPath), 'utf8') + '\n// local test change\n', 'utf8')
    commit(mixedDelta ? 'new initial changes isolated source and tests' : 'new initial changes only the unrelated test')
  } else if (identical || retainedAuthor && !retainedMiddleImpact) git(root, 'commit', '--allow-empty', '-qm', 'new committed initial with identical Git tree')
  else if (retainedMiddleImpact || nativeParentFormalCopy) {
    writeFileSync(join(root, testPath), readFileSync(join(root, testPath), 'utf8') + '\n// test-only freeze change B\n', 'utf8')
    commit('second frozen Git tree changes only the test')
  } else {
    for (const path of sourcePaths) writeFileSync(join(root, path), readFileSync(join(root, path), 'utf8') + '\n// H2 comment only\n', 'utf8')
    commit('new clean committed initial')
  }
  const currentInput = await captureInputSnapshot(root, { committed: true })
  reopen()
  active = await admit(currentInput, 'p1-current-initial')
  const oldBefore = { operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }
  assert.equal(oldBefore.operation.phase, 'superseded')
  if (residualMixed) {
    interruptAfter = 'elaboration'
    const reviewed = await runUntilP1()
    assert.equal(reviewed.status, 'recovery_required', JSON.stringify(reviewed.failure))
    const proof = read<ElaborationResult>(stages(store.listAttempts(active.id)[0]).get(localKey)!).rounds.at(-1)!
    assert.equal(proof.crossFreezeAuthor?.version, 'elaboration-cross-freeze-author-v1')
    assert.deepEqual(proof.traces[0], oldRound.traces[0])
    assert.equal(proof.inheritedReview, undefined)
    const dispatched = () => calls.filter(call => call.operationId === active.id)
      .map(call => call.impact ?? (call.owner === 'source-scope' ? 'source-scope' : call.purpose))
    assert.deepEqual(dispatched(), ['source-scope', 'p1', 'elaboration_review'])
    interruptAfter = 'export-intent'
    reopen()
    const replay = await runUntilP1()
    assert.equal(replay.failure?.message, stopBeforeGeneration, JSON.stringify(replay.failure))
    assert.deepEqual(dispatched(), ['source-scope', 'p1', 'elaboration_review'])
    return
  }
  if (nativeParentCopy) {
    assert.notEqual(currentInput.immutableTree, oldInput.immutableTree)
    assert.equal(git(root, 'show', `${currentInput.headCommit}:${parentPath}`), git(root, 'show', `${oldInput.headCommit}:${parentPath}`))
    const parentCalls = () => calls.filter(call => call.operationId === active.id && call.owner === original.partitionBinding!.partitionId
      && (call.impact === 'p1' || call.purpose.startsWith('elaboration_')))
    const impactKey = localKey + ':cross-freeze-impact'
    interruptAfter = 'elaboration'
    const result = await runUntilP1()
    const [attempt] = store.listAttempts(active.id), saved = stages(attempt)
    assert.equal(result.status, 'recovery_required', JSON.stringify({ failure: result.failure ?? attempt.failure,
      calls: calls.filter(call => call.operationId === active.id), stages: [...saved.keys()] }))
    const binding = read<{ oldOperationId: string; attemptIds: string[] }>(store.readOperation(active.id).crossFreezeBinding!.ref)
    assert.equal(binding.oldOperationId, nativeParentCopy.operationId)
    assert.deepEqual(binding.attemptIds, [nativeParentCopy.id])
    assert.deepEqual(parentCalls().map(call => call.purpose), [CROSS_FREEZE_IMPACT_PURPOSE, 'elaboration_review'])
    const resultRef = saved.get(localKey)!
    const { evidence } = read<{ evidence: CrossFreezeImpactEvidence }>(saved.get(impactKey)!)
    assert.equal(evidence.verdict, 'reuse')
    assert.equal(evidence.binding.stage, 'p1')
    assert.equal(evidence.binding.prior.operationId, nativeParentCopy.operationId)
    assert.equal(evidence.binding.prior.attemptId, nativeParentCopy.id)
    assert.deepEqual(evidence.binding.prior.approvalRef, oldRef)
    assert.deepEqual(evidence.binding.prior.author, oldRound.traces[0])
    assert.deepEqual(evidence.binding.prior.reviewer, oldRound.traces[1])
    const local = read<ElaborationResult>(resultRef), round = local.rounds.at(-1)!
    assert.notEqual(local.inputDigest, original.inputDigest)
    assert.equal(local.phase, 'interface_seed')
    assert.equal(local.structurePassed, true)
    assert.equal(local.reviewPassed, true)
    assert.equal(round.crossFreezeAuthor?.oldOperationId, nativeParentCopy.operationId)
    assert.equal(round.crossFreezeAuthor?.oldAttemptId, oldAttempt.id)
    assert.deepEqual(round.draft, oldRound.draft)
    assert.deepEqual(round.traces[0], oldRound.traces[0])
    assert.equal(round.inheritedReview, undefined)
    assert.equal(round.review?.inputDigest, local.inputDigest)
    assert.equal(round.traces[1].sessionId, parentCalls()[1].sessionId)
    assert.ok([oldRound.traces[0], oldRound.traces[1], evidence.trace].every(trace => trace.sessionId !== round.traces[1].sessionId))
    const parent = parseContract(local.changes.find(change => change.path === parentPath)!).contract!
    assert.ok(parent.items.some(item => item.id === parentId && item.kind === 'REQ'))

    const priorCalls = calls.slice()
    interruptAfter = undefined
    reopen()
    const replay = await runUntilP1()
    assert.equal(replay.failure?.message, stopBeforeGeneration, JSON.stringify(replay.failure))
    assert.deepEqual(calls, priorCalls)
    assert.deepEqual(stages(store.readAttempt(attempt.id)).get(localKey), resultRef)
    assert.deepEqual(read<ElaborationResult>(oldRef), original)
    return
  }
  if (draftRepair) {
    if (legacyDraftRepair) {
      assert.equal((await runUntilP1()).status, 'recovery_required')
      reopen()
    }
    const localCalls = () => calls.filter(call => call.operationId === active.id && call.owner === original.partitionBinding!.partitionId)
    const impactKey = localKey + ':cross-freeze-impact'
    interruptAfter = impactKey
    assert.equal((await runUntilP1()).status, 'recovery_required')
    assert.deepEqual(localCalls().map(call => call.purpose), [CROSS_FREEZE_IMPACT_PURPOSE])
    const [beforeAuthor] = store.listAttempts(active.id), beforeStages = stages(beforeAuthor)
    const impactRef = beforeStages.get(impactKey)!
    assert.equal(read<{ evidence: CrossFreezeImpactEvidence }>(impactRef).evidence.verdict, 'reuse')
    const protocol = read<{ crossFreezeDraftRepair?: string }>(beforeStages.get('elaboration-draft-protocol')!)
    assert.equal(protocol.crossFreezeDraftRepair, legacyDraftRepair ? undefined : 'dangling-reference-v1')
    reopen()

    interruptAfter = localKey
    const interrupted = await runUntilP1()
    assert.equal(interrupted.status, 'recovery_required', JSON.stringify({ failure: interrupted.failure, calls }))
    const [attempt] = store.listAttempts(active.id), currentStages = stages(attempt)
    assert.deepEqual(currentStages.get(impactKey), impactRef)
    const ref = currentStages.get(localKey)!
    const current = read<ElaborationResult>(ref), round = current.rounds.at(-1)!
    assert.deepEqual(localCalls().map(call => call.purpose), [CROSS_FREEZE_IMPACT_PURPOSE, 'elaboration_generate', 'elaboration_review'], JSON.stringify(current.failure))
    assert.equal(current.reviewPassed, true)
    assert.equal(round.crossFreezeAuthor, undefined)
    assert.equal(round.inheritedReview, undefined)
    assert.equal(round.draft?.sourceInputId, currentInput.id)
    assert.deepEqual(round.traces.map(trace => trace.sessionId), localCalls().slice(1).map(call => call.sessionId))
    assert.deepEqual(round.candidate?.changes.map(change => ({ path: change.path, source: change.source })),
      [{ path: targetPath, source: targetSources.get(targetPath) }])
    assert.equal(readStageDraft(commonDir, oldRound.draft, oldRound.draft), oldDraft)
    const callsBeforeReopen = calls.slice()
    interruptAfter = undefined
    reopen()
    const replay = await runUntilP1()
    assert.equal(replay.failure?.message, stopBeforeGeneration, JSON.stringify(replay.failure))
    assert.deepEqual(calls, callsBeforeReopen)
    assert.deepEqual(stages(store.readAttempt(attempt.id)).get(localKey), ref)
    return
  }
  if (retainedAuthor) {
    const impactKey = localKey + ':cross-freeze-impact'
    const currentCalls = () => calls.filter(call => call.operationId === active.id).map(call => call.purpose)
    if (retainedMiddleCopy) interruptAfter = localKey
    const middle = await runUntilP1()
    if (retainedMiddleCopy) assert.equal(middle.status, 'recovery_required', JSON.stringify(middle.failure))
    else assert.equal(middle.failure?.message, stopBeforeGeneration, JSON.stringify(middle.failure))
    assert.deepEqual(currentCalls(), retainedMiddleImpact ? [CROSS_FREEZE_IMPACT_PURPOSE, ...(retainedMiddleAffected ? ['elaboration_generate'] : []), 'elaboration_review'] : [])
    const [middleAttempt] = store.listAttempts(active.id), middleStages = stages(middleAttempt), middleRef = middleStages.get(localKey)!
    const middleResult = read<ElaborationResult>(middleRef), middleRound = middleResult.rounds.at(-1)!
    assert.equal(middleResult.reviewPassed, true)
    if (retainedMiddleAffected) {
      assert.equal(middleRound.crossFreezeAuthor, undefined)
      assert.notEqual(middleRound.traces[0].sessionId, oldRound.traces[0].sessionId)
    } else {
      assert.deepEqual(middleRound.draft, oldRound.draft)
      assert.deepEqual(middleRound.traces[0], oldRound.traces[0])
      assert.equal(middleRound.crossFreezeAuthor?.version, retainedMiddleImpact ? 'elaboration-cross-freeze-author-v1' : 'elaboration-identical-author-v1')
    }
    const author = retainedMiddleAffected ? { input: currentInput, attempt: middleAttempt, result: middleResult, round: middleRound } :
      { input: oldInput, attempt: oldAttempt, result: original, round: oldRound }
    let middleCopy: SyncAttempt | undefined
    if (retainedMiddleCopy) {
      const middleCalls = currentCalls()
      assert.equal(store.requestControl(active.id, 'pause').phase, 'paused')
      assert.equal(store.requestControl(active.id, 'run').phase, 'queued')
      interruptAfter = undefined
      reopen()
      const resumed = await runUntilP1()
      assert.equal(resumed.failure?.message, stopBeforeGeneration, JSON.stringify(resumed.failure))
      middleCopy = store.listAttempts(active.id)[1]
      assert.ok(middleCopy)
      assert.deepEqual(middleCopy.dispatchPlans, [])
      assert.deepEqual(currentCalls(), middleCalls)
      const copiedStages = stages(middleCopy)
      assert.deepEqual(copiedStages.get(localKey), middleRef)
      assert.deepEqual(read(copiedStages.get(localKey + ':provenance')!), {
        fromOperationId: middle.operation.id, fromAttemptId: middleAttempt.id, resultRef: middleRef,
      })
    }
    if (retainedFormalCopy) {
      const parent = active
      const attempt = await formalElaborationRetry(currentInput), copied = stages(attempt)
      middleCopy = attempt
      assert.deepEqual(copied.get(localKey), middleRef)
      assert.deepEqual(read(copied.get(localKey + ':provenance')!), {
        fromOperationId: parent.id, fromAttemptId: middleAttempt.id, resultRef: middleRef,
      })
      assert.deepEqual(currentCalls(), [])
    }

    impactPrevious = currentInput
    writeFileSync(join(root, testPath), readFileSync(join(root, testPath), 'utf8') + '\n// test-only freeze change C\n', 'utf8')
    commit('third frozen Git tree changes only the test')
    const thirdInput = await captureInputSnapshot(root, { committed: true })
    assert.notEqual(thirdInput.immutableTree, currentInput.immutableTree)
    reopen()
    active = await admit(thirdInput, 'p1-third-initial')
    interruptAfter = localKey
    const third = await runUntilP1()
    assert.equal(third.status, 'recovery_required', JSON.stringify(third.failure))
    if (retainedFormalCopy) {
      const binding = read<{ oldOperationId: string; attemptIds: string[] }>(store.readOperation(active.id).crossFreezeBinding!.ref)
      assert.ok(middleCopy)
      assert.equal(binding.oldOperationId, middleCopy.operationId)
      assert.deepEqual(binding.attemptIds, [middleCopy.id])
      assert.deepEqual(currentCalls(), ['elaboration_generate', 'elaboration_review'])
      const [attempt] = store.listAttempts(active.id), saved = stages(attempt)
      const local = read<ElaborationResult>(saved.get(localKey)!), round = local.rounds.at(-1)!
      assert.equal(saved.has(impactKey), false)
      assert.equal(local.reviewPassed, true)
      assert.equal(round.crossFreezeAuthor, undefined)
      assert.notEqual(round.traces[0].sessionId, oldRound.traces[0].sessionId)
      interruptAfter = undefined
      reopen()
      const replay = await runUntilP1()
      assert.equal(replay.failure?.message, stopBeforeGeneration, JSON.stringify(replay.failure))
      assert.deepEqual(currentCalls(), ['elaboration_generate', 'elaboration_review'])
      return
    }
    assert.deepEqual(currentCalls(), [CROSS_FREEZE_IMPACT_PURPOSE, 'elaboration_review'])
    assert.equal(store.readBudgetUsage(active.id).callsUsed, 2)
    const [thirdAttempt] = store.listAttempts(active.id), thirdStages = stages(thirdAttempt), thirdRef = thirdStages.get(localKey)!
    const impactRef = thirdStages.get(impactKey)!
    const { evidence } = read<{ evidence: CrossFreezeImpactEvidence }>(impactRef)
    assert.equal(evidence.binding.prior.operationId, middle.operation.id)
    assert.equal(evidence.binding.prior.inputId, currentInput.id)
    assert.equal(evidence.binding.prior.attemptId, middleAttempt.id)
    assert.deepEqual(evidence.binding.prior.approvalRef, middleRef)
    assert.deepEqual(evidence.binding.prior.reviewer, middleRound.traces[1])
    assert.deepEqual(evidence.binding.prior.author, author.round.traces[0])
    assert.equal(readEvidence(commonDir, evidence.binding.prior.resultRef).toString('utf8'),
      readStageDraft(commonDir, author.round.draft!, author.round.draft!))
    const thirdResult = read<ElaborationResult>(thirdRef), thirdRound = thirdResult.rounds.at(-1)!
    assert.equal(thirdResult.reviewPassed, true)
    assert.equal(thirdRound.inheritedReview, undefined)
    assert.equal(thirdRound.review?.inputDigest, thirdResult.inputDigest)
    assert.deepEqual(thirdRound.crossFreezeAuthor, {
      version: 'elaboration-cross-freeze-author-v1', oldOperationId: middle.operation.id, oldAttemptId: author.attempt.id,
      oldPartitionId: thirdResult.partitionBinding!.partitionId, oldResultRef: middleRef,
      oldInputId: author.input.id, oldInputDigest: author.result.inputDigest, oldAuthorRequestDigest: author.round.traces[0].inputDigest,
      bindingRef: store.readOperation(active.id).crossFreezeBinding?.ref, impactReviewRef: impactRef,
    })
    assert.deepEqual(thirdRound.draft, author.round.draft)
    assert.deepEqual(thirdRound.traces[0], author.round.traces[0])
    assert.ok([author.round.traces[0], middleRound.traces[1], evidence.trace].every(trace => trace.sessionId !== thirdRound.traces[1].sessionId))

    interruptAfter = 'elaboration'
    reopen()
    const replay = await runUntilP1()
    assert.equal(replay.status, 'recovery_required', JSON.stringify(replay.failure))
    const coldStages = stages(store.listAttempts(active.id)[0])
    assert.ok(coldStages.has(interruptAfter))
    assert.deepEqual(coldStages.get(localKey), thirdRef)
    assert.deepEqual(currentCalls(), [CROSS_FREEZE_IMPACT_PURPOSE, 'elaboration_review'])

    const id = retainedMiddleImpact ? middleRound.traces[1].sessionId : oldRound.traces[0].sessionId
    const path = realpathSync(sessionRecordPath(id)), backup = join(parent, 'historical-p1.runtime.json')
    assert.ok(path.startsWith(realpathSync(testHome) + sep))
    const record = readRecord(id), native = record?.structuredExecution
    assert.ok(record && native?.state === 'completed' && native.resultWorktree)
    if (middleCopy) {
      const key = localKey + ':provenance'
      const refs = middleCopy.checkpointRefs.filter(ref => read<{ stage?: string }>(ref).stage !== key)
      assert.equal(refs.length, middleCopy.checkpointRefs.length - 1)
      protocol.withTransaction(tx => tx.exec("UPDATE sync_attempts SET record_json=json_set(record_json,'$.checkpointRefs',json(?)) WHERE id=?", JSON.stringify(refs), middleCopy!.id))
    } else if (retainedMiddleImpact) {
      writeRecord({ ...record, structuredExecution: { ...native, resultWorktree: { ...native.resultWorktree, tree: oldRound.draft.resultTree } } })
    } else renameSync(path, backup)
    try {
      interruptAfter = undefined
      reopen()
      const rejected = await runUntilP1()
      assert.equal(rejected.failure?.code, 'cross_freeze_p1_approval_binding', JSON.stringify(rejected.failure))
      assert.deepEqual(currentCalls(), [CROSS_FREEZE_IMPACT_PURPOSE, 'elaboration_review'])
      assert.deepEqual(stages(store.listAttempts(active.id)[0]).get(localKey), thirdRef)
    } finally {
      if (middleCopy) {
        protocol.withTransaction(tx => tx.exec("UPDATE sync_attempts SET record_json=json_set(record_json,'$.checkpointRefs',json(?)) WHERE id=?", JSON.stringify(middleCopy!.checkpointRefs), middleCopy!.id))
      } else if (retainedMiddleImpact) writeRecord(record)
      else renameSync(backup, path)
    }
    assert.deepEqual(read<ElaborationResult>(oldRef), original)
    assert.deepEqual(read<ElaborationResult>(middleRef), middleResult)
    assert.equal(git(root, 'status', '--porcelain'), '')
    return
  }
  if (candidateReview) {
    const previous = read<GenerationResult>(oldStages.get('generation')!), oldEvidence = previous.partitionEvidence!
    assert.ok(previous.reviewPassed && previous.candidateValidated)
    assert.equal(oldEvidence.filter(member => member.partitionId.startsWith('edge:')).length, plannedBuilder ? 0 : 1)
    const originalCurrent = active
    if (formalP2Retry) {
      stopBeforeP2 = true
      const stopped = await runUntilP1()
      assert.equal(stopped.failure?.message, stopBeforeGeneration, JSON.stringify(stopped.failure))
      assert.equal(stopped.operation.phase, 'failed')
      assert.ok(stopped.operation.crossFreezeBinding)
      assert.equal(store.readRetryEligibility(active.id).eligible, true)
      assert.ok(stages(store.listAttempts(active.id)[0]).has('elaboration'))
      assert.equal(stages(store.listAttempts(active.id)[0]).has('partition-generation-budget'), false)
      assert.equal(store.readBudgetUsage(active.id).callsUsed, 0)
      stopBeforeP2 = false
      reopen()
      const retry = store.admitAndEnqueue(await prepareSyncAdmission(currentInput, plan, {
        ingressKey: 'p2-formal-retry-before-generation', rootCauseId: 'p2-formal-retry-before-generation', retryOf: originalCurrent.id,
        origin: originalCurrent.origin, budget: { maxAttempts: 1, maxCalls: formalP2RetryCalls, maxRepairs: 0, timeoutMs: 120_000 },
        managedRoot, model: 'claude:default', baselineSelection: store.readBusinessBaselineSelection(originalCurrent.id),
        executionScope: originalCurrent.scope, impactDigest: originalCurrent.impactDigest,
      }))
      active = store.ackDispatch(currentInput.source.repositoryId, retry.dispatchMessageId)
      assert.equal(active.input.id, originalCurrent.input.id)
      assert.equal(active.crossFreezeBinding, undefined)
    }
    if (!builderThreeFreezes) interruptAfter = 'generation'
    const oldEdge = oldEvidence.find(member => member.partitionId.startsWith('edge:'))!
    const edgeRecord = builderReviewOnly ? realpathSync(sessionRecordPath(oldEdge.traces[0].sessionId)) : undefined
    const hiddenEdge = join(parent, 'previous-edge-reviewer.runtime.json')
    if (edgeRecord) {
      assert.ok(edgeRecord.startsWith(realpathSync(testHome) + sep))
      renameSync(edgeRecord, hiddenEdge)
    }
    let result: Awaited<ReturnType<typeof runUntilP1>>
    try { result = await runUntilP1() }
    finally { if (edgeRecord) renameSync(hiddenEdge, edgeRecord) }
    const currentCalls = () => calls.filter(call => call.operationId === active.id).map(call => call.purpose)
    const current = store.listAttempts(active.id)[0], currentStages = stages(current)
    if (builderThreeFreezes) assert.equal(result.failure?.message, stopAfterCandidateReview, JSON.stringify(result.failure))
    else assert.equal(result.status, 'recovery_required', JSON.stringify({ failure: result.failure, currentCalls: currentCalls(), stages: [...currentStages.keys()] }))
    const expectedCalls = mixedDelta ? [CROSS_FREEZE_IMPACT_PURPOSE]
      : siblingTestChange ? [CROSS_FREEZE_IMPACT_PURPOSE, 'code_behavior_review', CROSS_FREEZE_IMPACT_PURPOSE, 'elaboration_review', 'code_review']
      : builderReviewOnly ? ['code_review'] : []
    assert.deepEqual(currentCalls(), expectedCalls, '保留等价实际构建，独审只派缺失分区')
    if (formalP2Retry) {
      const partitionBudget = read<{ minimumCalls: number }>(currentStages.get('partition-budget')!)
      const generationBudget = read<{ minimumCalls: number }>(currentStages.get('partition-generation-budget')!)
      assert.equal(partitionBudget.minimumCalls > formalP2RetryCalls, formalP2RetryCalls === 1)
      assert.ok(generationBudget.minimumCalls > formalP2RetryCalls)
      assert.equal(store.readBudgetUsage(active.id).callsUsed, 0)
      const expanded = store.readOperation(active.id)
      assert.equal(expanded.crossFreezeBinding, undefined)
      assert.ok(expanded.contractScopeExpansions?.length)
      assert.notDeepEqual(expanded.scope.contractIds, originalCurrent.scope.contractIds)
      if (preciseP2Retry) {
        assert.ok(originalCurrent.baselineSelection)
        assert.equal(expanded.baselineSelection?.digest, originalCurrent.baselineSelection.digest)
        assert.equal(expanded.readSetDigest, originalCurrent.readSetDigest)
      }
    }
    if (!reuseBuilder && !siblingTestChange) {
      assert.equal(store.readBudgetUsage(active.id).callsUsed, 0)
      const budget = active.budget
      assert.ok('maxCalls' in budget)
      assert.ok(read<{ minimumCalls: number }>(currentStages.get('partition-generation-budget')!).minimumCalls > budget.maxCalls)
    }
    const carried = read<GenerationResult>(currentStages.get('generation')!)
    assert.ok(carried.reviewPassed && carried.candidateValidated)
    assert.notEqual(carried.candidate?.digest, previous.candidate?.digest)
    if (scopedTestChange) {
      assert.notEqual(carried.candidate?.tree, previous.candidate?.tree)
      assert.equal(git(root, 'diff', '--name-only', previous.candidate!.tree, carried.candidate!.tree), mixedDelta ? `${unrelatedSource}\n${changedTest}` : changedTest)
    } else assert.equal(carried.candidate?.tree, previous.candidate?.tree)
    if (omitV2Edge) {
      assert.deepEqual(carried.partitionEvidence!.map(member => member.partitionId), oldEvidence.filter(member => !member.partitionId.startsWith('edge:')).map(member => member.partitionId))
      interruptAfter = undefined
      reopen()
      const rejected = await runUntilP1()
      assert.equal(rejected.failure?.code, 'accepted_review_binding')
      assert.match(rejected.failure?.message ?? '', /完整分区及依赖边/)
      assert.deepEqual(currentCalls(), [])
      assert.equal(stages(store.listAttempts(active.id)[0]).has('export'), false)
      return
    }
    if (reuseBuilder) {
      const builder = previous.traces.find(trace => trace.purpose === 'code_generate')
      assert.ok(builder)
      assert.deepEqual(carried.traces.filter(trace => trace.purpose === 'code_generate'), [builder])
      assert.match(git(root, 'show', `${carried.candidate!.tree}:${sourcePath}`), /Real implementation builder commit/)
    }
    assert.deepEqual(carried.partitionEvidence!.map(member => member.partitionId), oldEvidence.map(member => member.partitionId))
    for (const member of carried.partitionEvidence!) {
      const original = oldEvidence.find(item => item.partitionId === member.partitionId)!
      if (builderReviewOnly && member.partitionId === oldEdge.partitionId || siblingTestChange && member.partitionId === siblingPartition) {
        assert.equal(member.inheritedReview, undefined)
        assert.notEqual(member.traces[0].sessionId, original.traces[0].sessionId)
        assert.equal(member.review.candidateDigest, carried.candidate?.digest)
        continue
      }
      const originalReview = oldStages.get(`partition:${member.partitionId}:candidate-review`)
      assert.deepEqual(member.inheritedReview?.resultRef, originalReview)
      assert.equal(member.inheritedReview?.fromOperationId, old.id)
      assert.equal(member.inheritedReview?.fromAttemptId, oldAttempt.id)
      assert.deepEqual(member.traces, original.traces)
      assert.deepEqual(member.review, original.review)
      if (mixedDelta) {
        assert.deepEqual(member.inheritedReview?.omittedSourcePaths, [unrelatedSource])
        assert.deepEqual(member.inheritedReview?.sourceScopeRef, currentStages.get('cross-freeze-source-scope'))
      }
    }
    if (builderThreeFreezes) {
      const middle = active
      git(root, 'commit', '--allow-empty', '-qm', 'third committed initial with identical Git tree')
      reopen()
      active = await admit(await captureInputSnapshot(root, { committed: true }), 'p2-third-initial')
      const third = await runUntilP1()
      assert.equal(third.failure?.message, stopAfterCandidateReview, JSON.stringify(third.failure))
      assert.deepEqual(currentCalls(), [])
      assert.equal(store.readBudgetUsage(active.id).callsUsed, 0)
      const lastStages = stages(store.listAttempts(active.id)[0]), last = read<GenerationResult>(lastStages.get('generation')!)
      assert.equal(last.candidate?.tree, previous.candidate?.tree)
      assert.deepEqual(last.traces, previous.traces)
      assert.equal(last.inheritedBuilders?.length, 1)
      const builder = read<GenerationResult>(last.inheritedBuilders![0].resultRef)
      assert.equal(builder.inheritedBuilder?.fromOperationId, middle.id)
      assert.deepEqual(builder.inheritedBuilder?.resultRef, carried.inheritedBuilders![0].resultRef)
      assert.deepEqual(last.partitionEvidence?.map(item => item.inheritedReview?.fromOperationId), oldEvidence.map(() => middle.id))
      if (plannedBuilder) {
        const plan = read<import('./partition-execution.js').FileWriterPlan>(last.fileWriterPlanRef!)
        const previousPlan = read<import('./partition-execution.js').FileWriterPlan>(carried.fileWriterPlanRef!)
        assert.equal(plan.inheritedPlans?.length, 1)
        assert.deepEqual(plan.traces, previousPlan.traces)
        const local = read<import('./partition-execution.js').ImplementationPlanProposal>(plan.inheritedPlans![0].resultRef)
        assert.equal(local.inheritedPlan?.fromOperationId, middle.id)
        assert.deepEqual(local.inheritedPlan?.resultRef, previousPlan.inheritedPlans![0].resultRef)
      }
      return
    }
    if (builderReviewOnly || plannedBuilder || mixedDelta) {
      interruptAfter = 'export-intent'
      reopen()
      const resumed = await runUntilP1()
      assert.equal(resumed.status, 'recovery_required', JSON.stringify(resumed.failure))
      assert.ok(stages(store.listAttempts(active.id)[0]).has('export-intent'), '冷验已承接构建和新独审后进入当前正式验收')
      assert.deepEqual(currentCalls(), expectedCalls)
    }
    if (plannedBuilder) {
      const planner = previous.traces.find(trace => trace.purpose === 'implementation_plan')
      assert.ok(planner)
      assert.deepEqual(carried.traces.filter(trace => trace.purpose === 'implementation_plan'), [planner])
    }
    if (formalP2Retry) {
      const binding = store.readOperation(originalCurrent.id).crossFreezeBinding!.ref
      const fileWriterPlan = read<import('./partition-execution.js').FileWriterPlan>(carried.fileWriterPlanRef!)
      const proposal = read<import('./partition-execution.js').ImplementationPlanProposal>(fileWriterPlan.inheritedPlans![0].resultRef)
      assert.deepEqual(proposal.inheritedPlan?.bindingRef, binding)
      assert.deepEqual(read<GenerationResult>(carried.inheritedBuilders![0].resultRef).inheritedBuilder?.bindingRef, binding)
      assert.deepEqual(carried.partitionEvidence!.map(member => member.inheritedReview?.bindingRef), [binding])
      if (formalP2RetryCalls === 1) {
        protocol.withTransaction(tx => {
          if (wrongExpansionRole) {
            const unrelated = currentStages.get('partition-plan')!
            assert.ok(readEvidence(commonDir, unrelated).length)
            tx.exec("UPDATE sync_operations SET record_json=json_set(record_json,'$.contractScopeExpansions[0].evidenceRef.sha256',?) WHERE id=?", unrelated.sha256, active.id)
          } else tx.exec("UPDATE sync_operations SET record_json=json_remove(record_json,'$.contractScopeExpansions') WHERE id=?", active.id)
        })
        interruptAfter = wrongExpansionRole ? 'export' : undefined
        reopen()
        const rejected = await runUntilP1()
        assert.equal(rejected.failure?.code, 'cross_freeze_p1_approval_binding', JSON.stringify(rejected.failure))
        assert.deepEqual(currentCalls(), [])
        assert.equal(stages(store.listAttempts(active.id)[0]).has('v3:VERIFY-EXPORT-01'), false)
        assert.deepEqual({ operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }, oldBefore)
        return
      }
    }
    const missingScope = mixedDelta && !plannedBuilder
    const lost = missingScope ? calls.find(call => call.operationId === active.id && call.owner === 'source-scope')!.sessionId
      : reuseBuilder ? previous.traces.find(trace => trace.purpose === (plannedBuilder ? 'implementation_plan' : 'code_generate'))!.sessionId
      : oldEvidence.find(member => member.partitionId.startsWith('edge:'))!.traces[0].sessionId
    const path = realpathSync(sessionRecordPath(lost)), backup = join(parent, 'historical-edge-reviewer.runtime.json')
    assert.ok(path.startsWith(realpathSync(testHome) + sep))
    renameSync(path, backup)
    try {
      interruptAfter = undefined
      reopen()
      const rejected = await runUntilP1()
      assert.equal(rejected.failure?.code, missingScope ? 'cross_freeze_native_binding' : plannedBuilder ? 'accepted_implementation_plan_binding' : reuseBuilder ? 'accepted_builder_binding' : 'accepted_review_binding', JSON.stringify(rejected.failure))
      assert.deepEqual(currentCalls(), expectedCalls, '缺失的原构建或独审不静默补签或重派')
      assert.equal(stages(store.listAttempts(active.id)[0]).has('v3:VERIFY-EXPORT-01'), false)
    } finally {
      renameSync(backup, path)
    }
    assert.deepEqual({ operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }, oldBefore)
    return
  }
  if (identical) {
    assert.equal(currentInput.headCommit === oldInput.headCommit, changedParallel)
    assert.equal(currentInput.immutableTree, oldInput.immutableTree)
    interruptAfter = localKey
    if (reviewRules) {
      const prepared = await runUntilP1()
      assert.equal(prepared.status, 'recovery_required', JSON.stringify(prepared.failure))
      assert.equal(stages(store.listAttempts(active.id)[0]).has(localKey), false)
      reopen()
    }
    const interrupted = await runUntilP1()
    assert.equal(interrupted.status, 'recovery_required', JSON.stringify(interrupted.failure))
    const approvedRef = stages(store.listAttempts(active.id)[0]).get(localKey)
    assert.ok(approvedRef)
    const approved = read<ElaborationResult>(approvedRef), round = approved.rounds.at(-1)!
    const currentCalls = () => calls.filter(call => call.operationId === active.id).map(call => call.purpose)
    const expectedCalls = reviewRules ? ['elaboration_review'] : []
    assert.deepEqual(currentCalls(), expectedCalls)
    assert.equal(store.readBudgetUsage(active.id).callsUsed, expectedCalls.length)
    assert.notEqual(approved.inputDigest, original.inputDigest)
    assert.deepEqual(round.draft, oldRound.draft)
    if (reviewRules) {
      assert.equal(round.inheritedReview, undefined)
      assert.notEqual(round.traces[1].sessionId, oldRound.traces[1].sessionId)
      assert.deepEqual(round.traces[0], oldRound.traces[0])
      assert.equal(round.review?.inputDigest, approved.inputDigest)
    } else {
      assert.ok(round.inheritedReview)
      assert.deepEqual(round.review, oldRound.review)
      assert.deepEqual(round.traces, oldRound.traces)
    }
    assert.equal(round.crossFreezeAuthor?.oldOperationId, old.id)
    assert.deepEqual(round.crossFreezeAuthor?.oldResultRef, oldRef)
    interruptAfter = undefined
    reopen()
    if (missingOldReviewer) {
      const path = realpathSync(sessionRecordPath(oldRound.traces[1].sessionId)), backup = join(parent, 'historical-reviewer.runtime.json')
      assert.ok(path.startsWith(realpathSync(testHome) + sep))
      assert.equal(readRecord(oldRound.traces[1].sessionId)?.structuredExecution?.state, 'completed')
      renameSync(path, backup)
      try {
        const rejected = await runUntilP1()
        assert.equal(rejected.failure?.code, 'cross_freeze_p1_approval_binding', JSON.stringify(rejected.failure))
        assert.equal(stages(store.listAttempts(active.id)[0]).has('elaboration'), false)
        assert.deepEqual(currentCalls(), expectedCalls)
        assert.deepEqual(stages(store.listAttempts(active.id)[0]).get(localKey), approvedRef)
      } finally {
        renameSync(backup, path)
      }
      return
    }
    const replay = await runUntilP1()
    assert.equal(replay.failure?.message, stopBeforeGeneration, JSON.stringify(replay.failure))
    assert.deepEqual(currentCalls(), expectedCalls)
    assert.deepEqual(stages(store.listAttempts(active.id)[0]).get(localKey), approvedRef)
    if (threeFreezes) {
      const middle = active
      git(root, 'commit', '--allow-empty', '-qm', 'third committed initial with identical Git tree')
      const thirdInput = await captureInputSnapshot(root, { committed: true })
      assert.notEqual(thirdInput.headCommit, currentInput.headCommit)
      assert.equal(thirdInput.immutableTree, oldInput.immutableTree)
      reopen()
      active = await admit(thirdInput, 'p1-third-initial')
      if (reviewRules) {
        const order = await runUntilP1()
        assert.equal(order.status, 'recovery_required', JSON.stringify(order.failure))
        reopen()
      }
      interruptAfter = localKey
      const saved = await runUntilP1()
      assert.equal(saved.status, 'recovery_required', JSON.stringify(saved.failure))
      assert.deepEqual(currentCalls(), [])
      assert.equal(store.readBudgetUsage(active.id).callsUsed, 0)
      const thirdRef = stages(store.listAttempts(active.id)[0]).get(localKey)!
      const third = read<ElaborationResult>(thirdRef), thirdRound = third.rounds.at(-1)!
      assert.ok(thirdRound.inheritedReview)
      assert.equal(thirdRound.crossFreezeAuthor?.oldOperationId, middle.id)
      assert.deepEqual(thirdRound.crossFreezeAuthor?.oldResultRef, approvedRef)
      assert.equal(thirdRound.crossFreezeAuthor?.oldAttemptId, oldAttempt.id)
      assert.equal(thirdRound.crossFreezeAuthor?.oldInputId, oldInput.id)
      assert.equal(thirdRound.crossFreezeAuthor?.oldInputDigest, original.inputDigest)
      assert.deepEqual(thirdRound.draft, oldRound.draft)
      assert.deepEqual(thirdRound.review, round.review)
      assert.deepEqual(thirdRound.traces, round.traces)
      interruptAfter = undefined
      reopen()
      const cold = await runUntilP1()
      assert.equal(cold.failure?.message, stopBeforeGeneration, JSON.stringify(cold.failure))
      assert.deepEqual(currentCalls(), [])
      assert.deepEqual(stages(store.listAttempts(active.id)[0]).get(localKey), thirdRef)
      assert.deepEqual(read<ElaborationResult>(approvedRef), approved)
    }
    if (parentInterface) {
      const whole = read<ElaborationResult>(stages(store.listAttempts(active.id)[0]).get('elaboration')!)
      assert.equal(whole.partitionSeal?.passed, true)
      const locals = whole.partitionEvidence!.map(({ resultRef }) => read<ElaborationResult>(resultRef))
      const parent = locals.find(result => result.phase === 'interface_seed')!
      assert.ok(parent.rounds.at(-1)?.inheritedReview)
      const parentSpec = parseContract({ nodeId: 'export', path: parentPath, source: parent.changes[0].source }).contract!
      assert.ok(parentSpec.items.some(item => item.id === parentId && item.kind === 'REQ'))
      assert.ok(locals.find(result => result.phase === undefined)?.rounds.at(-1)?.inheritedReview)
    }
    assert.deepEqual(read<ElaborationResult>(oldRef), original)
    assert.deepEqual({ operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }, oldBefore)
    return
  }
  let p0Carrier: string | undefined
  if (mode === 'formal-retry-before-p1') {
    const originalCurrent = active
    failAfterP0 = true
    const stopped = await runUntilP1()
    assert.equal(stopped.operation.phase, 'failed', JSON.stringify(stopped.failure))
    assert.ok(store.readOperation(active.id).crossFreezeBinding)
    assert.deepEqual(calls.filter(call => call.operationId === active.id).map(call => call.impact ?? call.purpose), ['p0', 'code_behavior_review'])
    assert.equal(store.readRetryEligibility(active.id).eligible, true)
    p0Carrier = active.id
    reopen()
    const retry = store.admitAndEnqueue(await prepareSyncAdmission(currentInput, plan, {
      ingressKey: 'p1-formal-retry-before-impact', rootCauseId: 'p1-formal-retry-before-impact', retryOf: originalCurrent.id,
      origin: originalCurrent.origin, budget: originalCurrent.budget, managedRoot, model: 'claude:default',
      baselineSelection: store.readBusinessBaselineSelection(originalCurrent.id), executionScope: originalCurrent.scope, impactDigest: originalCurrent.impactDigest,
    }))
    active = store.ackDispatch(currentInput.source.repositoryId, retry.dispatchMessageId)
    assert.equal(active.input.id, originalCurrent.input.id)
    assert.equal(active.crossFreezeBinding, undefined)
    failAfterP0 = false
  }
  const currentCalls = () => calls.filter(call => call.operationId === active.id || call.operationId === p0Carrier)
  if (retryImpactFormat) {
    let result = await runUntilP1()
    const originalCurrent = active
    if (formalImpactRetry) {
      assert.equal(result.operation.phase, 'budget_exhausted', JSON.stringify(result.failure))
      assert.equal(store.readRetryEligibility(active.id).eligible, true)
      assert.equal(store.listAttempts(active.id).length, 1)
      reopen()
      const retry = store.admitAndEnqueue(await prepareSyncAdmission(currentInput, plan, {
        ingressKey: 'p1-formal-impact-retry', rootCauseId: 'p1-formal-impact-retry', retryOf: originalCurrent.id,
        origin: originalCurrent.origin, budget: originalCurrent.budget, managedRoot, model: 'claude:default',
        baselineSelection: store.readBusinessBaselineSelection(originalCurrent.id), executionScope: originalCurrent.scope, impactDigest: originalCurrent.impactDigest,
      }))
      active = store.ackDispatch(currentInput.source.repositoryId, retry.dispatchMessageId)
      assert.equal(active.input.id, originalCurrent.input.id)
      assert.equal(active.crossFreezeBinding, undefined)
      const missingSiblingReviewer = mode === 'impact-format-formal-retry-missing-sibling-reviewer'
      if (mode === 'impact-format-formal-retry-missing-native' || missingSiblingReviewer) {
        const failed = calls.find(call => call.operationId === originalCurrent.id && call.owner === failedImpactOwner && call.impact === 'p1')!
        const siblingKey = 'partition:' + firstImpactOwner + ':elaboration'
        const siblingRef = stages(store.listAttempts(originalCurrent.id)[0]).get(siblingKey)!
        const sibling = read<ElaborationResult>(siblingRef)
        const siblingReviewer = sibling.rounds.at(-1)?.traces.find(trace => trace.purpose === 'elaboration_review')
        assert.ok(sibling.structurePassed && sibling.reviewPassed && siblingReviewer)
        const hiddenId = missingSiblingReviewer ? siblingReviewer.sessionId : failed.sessionId
        const path = realpathSync(sessionRecordPath(hiddenId)), backup = join(parent, 'missing-review.runtime.json')
        assert.ok(path.startsWith(realpathSync(testHome) + sep))
        assert.equal(readRecord(hiddenId)?.structuredExecution?.state, 'completed')
        const original = readFileSync(path)
        const savedSiblingBytes = readEvidence(commonDir, siblingRef)
        renameSync(path, backup)
        try {
          assert.equal(readRecord(hiddenId)?.structuredExecution, undefined)
          if (missingSiblingReviewer) assert.equal(readRecord(failed.sessionId)?.structuredExecution?.state, 'completed')
          const blocked = await runUntilP1()
          assert.equal(blocked.failure?.code, missingSiblingReviewer ? 'cross_freeze_p1_approval_binding' : 'cross_freeze_native_binding',
            JSON.stringify({ failure: blocked.failure, calls: currentCalls().map(call => call.purpose) }))
          assert.deepEqual(currentCalls(), [])
          const activeStages = stages(store.listAttempts(active.id)[0])
          assert.equal(activeStages.has('elaboration'), false)
          if (missingSiblingReviewer) {
            assert.deepEqual(blocked.failure?.evidenceRefs, [siblingRef])
            assert.equal(activeStages.has(siblingKey), false)
            assert.equal(activeStages.has(siblingKey + ':provenance'), false)
          }
          assert.deepEqual(readEvidence(commonDir, siblingRef), savedSiblingBytes)
        } finally {
          renameSync(backup, path)
          assert.deepEqual(readFileSync(path), original)
        }
        return
      }
      assert.ok(failedImpactOwner)
      interruptAfter = 'partition:' + failedImpactOwner + ':elaboration'
      const interruptedFormalRetry = await runUntilP1()
      assert.equal(interruptedFormalRetry.status, 'recovery_required', JSON.stringify(interruptedFormalRetry.failure))
      const approvedBeforeRestart = stages(store.listAttempts(active.id)[0]).get(interruptAfter)
      assert.ok(approvedBeforeRestart)
      const beforeRestart = currentCalls().map(call => call.sessionId)
      reopen()
      const resultKey = interruptAfter
      interruptAfter = undefined
      result = await runUntilP1()
      assert.deepEqual(currentCalls().map(call => call.sessionId), beforeRestart, '正式重试已经产生的当前审核冷验不重派')
      assert.deepEqual(stages(store.listAttempts(active.id)[0]).get(resultKey), approvedBeforeRestart)
    }
    const allCalls = calls.filter(call => [originalCurrent.id, active.id].includes(call.operationId))
    assert.equal(result.failure?.message, stopBeforeGeneration, JSON.stringify({ failure: result.failure, calls: currentCalls() }))
    assert.equal(result.operation.id, active.id)
    assert.equal(result.operation.retryOf, formalImpactRetry ? originalCurrent.id : undefined)
    assert.ok(firstImpactOwner && failedImpactOwner && firstImpactOwner !== failedImpactOwner)
    const attempts = formalImpactRetry ? [...store.listAttempts(originalCurrent.id), ...store.listAttempts(active.id)] : store.listAttempts(active.id)
    assert.equal(attempts.length, 2)
    const [bad, recovered] = attempts, badStages = stages(bad), recoveredStages = stages(recovered)
    assert.equal(bad.failure?.code, 'cross_freeze_impact_review_retry')
    const failedKey = 'partition:' + failedImpactOwner + ':elaboration'
    const siblingKey = 'partition:' + firstImpactOwner + ':elaboration'
    const originalRef = oldStages.get(failedKey)!, originalP1 = read<ElaborationResult>(originalRef), originalDraft = originalP1.rounds.at(-1)!
    assert.equal(originalP1.structurePassed && originalP1.reviewPassed, true)
    assert.ok(originalDraft.draft)
    const drafts = impactDrafts.get(failedImpactOwner)!
    assert.equal(drafts.length, 2)
    for (const bytes of drafts) assert.equal(bytes.toString(), readStageDraft(commonDir, originalDraft.draft, originalDraft.draft))
    assert.equal(badStages.has(failedKey), false)
    assert.ok(badStages.get(siblingKey))
    assert.deepEqual(recoveredStages.get(siblingKey), badStages.get(siblingKey), '已审兄弟 P1 继续使用同一结果引用')
    assert.deepEqual(recovered.dispatchPlans.map(dispatch => dispatch.purpose), [CROSS_FREEZE_IMPACT_PURPOSE, 'elaboration_review'])
    if (!formalImpactRetry) {
      assert.ok(omittedBudgetHint && omittedBudgetHint.remainingCalls >= omittedBudgetHint.minimumCalls)
      assert.equal(recoveredStages.has('partition-budget'), false, '已开始的影响复核续审不靠首次复用预算提示')
    } else assert.equal(store.readBudgetUsage(originalCurrent.id).callsUsed, 7)
    assert.equal(store.readBudgetUsage(active.id).callsUsed, formalImpactRetry ? 2 : 9, '夹具保留正式预算计账')
    assert.equal(allCalls.some(call => ['code_behavior_analyze', 'elaboration_generate'].includes(call.purpose)), false)
    assert.deepEqual(allCalls.filter(call => call.owner === failedImpactOwner).map(call => call.impact ?? call.purpose),
      ['p0', 'code_behavior_review', 'p1', 'p1', 'elaboration_review'])
    assert.deepEqual(allCalls.filter(call => call.owner === firstImpactOwner).map(call => call.impact ?? call.purpose),
      ['p0', 'code_behavior_review', 'p1', 'elaboration_review'])
    assert.ok(attempts.every(attempt => store.listResources(attempt.id).every(resource => resource.phase === 'removed')))
    const failedCall = allCalls.find(call => call.owner === failedImpactOwner && call.impact === 'p1')!
    const failedDispatch = bad.dispatchPlans.find(dispatch => dispatch.session?.sessionId === failedCall.sessionId)!
    const failedResource = store.findResource(bad.id, failedDispatch.key)!
    const failedNative = read<NativeRunCheckpoint>(failedResource.checkpointRef)
    const invalid = failedNative.result!.output as CrossFreezeImpactOutput
    assert.deepEqual(invalid.paths.map(({ path }) => path), [sourcePath, sourcePath])
    assert.equal(bad.failure.evidenceRefs[0].sha256, failedResource.checkpointRef.sha256)
    const final = read<ElaborationResult>(recoveredStages.get(failedKey)!), finalRound = final.rounds.at(-1)!
    assert.equal(final.reviewPassed, true)
    assert.deepEqual(read(badStages.get(failedKey + ':cross-freeze-impact-retry')!), {
      version: 'cross-freeze-impact-retry-v1', sourceRef: store.readOperation(originalCurrent.id).crossFreezeBinding?.ref,
      authorRef: originalRef, currentInputDigest: final.inputDigest, checkpointRef: failedResource.checkpointRef,
    })
    assert.deepEqual(finalRound.crossFreezeAuthor?.oldResultRef, originalRef)
    assert.deepEqual(finalRound.draft, originalDraft.draft)
    assert.deepEqual(finalRound.traces[0], originalDraft.traces[0])
    assert.deepEqual({ operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }, oldBefore)
    assert.equal(git(root, 'status', '--porcelain'), '')
    return
  }
  const impactKey = localKey + ':cross-freeze-impact'
  interruptAfter = impactKey
  const interrupted = await runUntilP1()
  assert.equal(interrupted.status, 'recovery_required', JSON.stringify(interrupted.failure))
  assert.equal(interrupted.failure?.code, 'SYNC_FENCE_EXPIRED')
  assert.deepEqual(currentCalls().map(call => call.impact ?? call.purpose), ['p0', 'code_behavior_review', 'p1'])
  assert.ok(stages(store.listAttempts(active.id)[0]).has(impactKey))
  if (p0Carrier) {
    const impactRef = stages(store.listAttempts(active.id)[0]).get(impactKey)!
    assert.deepEqual(read<{ sourceRef: BlobRef }>(impactRef).sourceRef, store.readOperation(p0Carrier).crossFreezeBinding?.ref)
  }
  interruptAfter = localKey
  reopen()

  const approvalInterrupted = await runUntilP1()
  assert.equal(approvalInterrupted.status, 'recovery_required', JSON.stringify(approvalInterrupted.failure))
  assert.equal(approvalInterrupted.failure?.code, 'SYNC_FENCE_EXPIRED')
  assert.deepEqual(currentCalls().map(call => call.impact ?? call.purpose), ['p0', 'code_behavior_review', 'p1', 'elaboration_review'])
  const approvedRef = stages(store.listAttempts(active.id)[0]).get(localKey)
  assert.ok(approvedRef)
  interruptAfter = undefined
  if (acrossAttempt) assert.equal(store.requestControl(active.id, 'pause').phase, 'paused')
  if (acrossAttempt && !operatorChallenge) assert.equal(store.requestControl(active.id, 'run').phase, 'queued')
  reopen()

  const current = read<ElaborationResult>(approvedRef)
  const round = current.rounds.at(-1)!
  if (operatorChallenge) {
    const paused = store.readOperation(active.id)
    assert.equal(current.structurePassed, true)
    assert.equal(current.reviewPassed, false)
    assert.equal(current.failure?.code, 'repair_budget_exhausted')
    assert.equal(round.review?.verdict, 'repair')
    assert.equal(round.crossFreezeAuthor?.oldInputDigest, original.inputDigest)
    assert.notEqual(current.inputDigest, round.crossFreezeAuthor?.oldInputDigest)
    assert.deepEqual(round.traces[0], oldRound.traces[0])
    assert.ok(round.traces[1] && rejectedReviewSeed)
    const reviewerRecord = readRecord(round.traces[1].sessionId)
    const reviewed = reviewerRecord?.structuredExecution
    assert.ok(reviewerRecord && reviewed?.state === 'completed' && reviewed.resultWorktree)
    const origin = store.listAttempts(active.id)[0]
    assert.ok(store.listResources(origin.id).every(resource => resource.phase === 'removed'))
    assert.ok(current.partitionBinding && current.candidateDigest)
    const request = { operationId: active.id, requestId: 'cross-freeze-p1-operator-fixture',
      expectedRevision: paused.revision, inputId: currentInput.id, partitionId: current.partitionBinding.partitionId,
      resultRef: approvedRef, candidateDigest: current.candidateDigest, diagnostic: '追溯冻结测试及原有验收字段',
      evidencePaths: ['tests/export.test.mjs'],
    }
    const previous = readEvidence(commonDir, approvedRef)
    challenge = await prepareP1ReviewChallenge(store, paused, plan, request)
    assert.equal(challenge.origin.attemptId, origin.id)
    assert.deepEqual(challenge.resultRef, approvedRef)
    await assert.rejects(prepareP1ReviewChallenge(store, paused, plan, { ...request, evidencePaths: ['missing-proof.js'] }), /复审证据须在原独审冻结 Git 树/)
    try {
      writeRecord({ ...reviewerRecord, structuredExecution: { ...reviewed, resultWorktree: { ...reviewed.resultWorktree, tree: oldRound.draft.resultTree } } })
      await assert.rejects(prepareP1ReviewChallenge(store, paused, plan, request), /局部结果缺少合法作者及已完成的独立只读拒绝/)
    } finally {
      writeRecord(reviewerRecord)
    }
    assert.deepEqual(writeEvidence(commonDir, p1ReviewDiagnosticEvidence(request)), challenge.diagnosticRef)
    store.authorizeP1ReviewChallenge(active.id, challenge)
    assert.equal(store.requestControl(active.id, 'run').phase, 'queued')
    reopen()
    const resumed = await runUntilP1()
    assert.equal(resumed.failure?.message, stopBeforeGeneration, JSON.stringify(resumed.failure))
    assert.deepEqual(currentCalls().map(call => call.impact ?? call.purpose), ['p0', 'code_behavior_review', 'p1', 'elaboration_review', 'elaboration_review'])
    const [first, next] = store.listAttempts(active.id)
    assert.ok(next)
    assert.deepEqual(stages(first).get(localKey), approvedRef)
    assert.deepEqual(readEvidence(commonDir, approvedRef), previous)
    assert.ok(store.listResources(next.id).every(resource => resource.phase === 'removed'))
    const nextResult = read<ElaborationResult>(stages(next).get(localKey)!), nextRound = nextResult.rounds.at(-1)!
    assert.equal(nextResult.reviewPassed, true)
    assert.equal(nextResult.candidateDigest, current.candidateDigest)
    assert.deepEqual(nextRound.draft, round.draft)
    assert.deepEqual(nextRound.output, round.output)
    assert.deepEqual(nextRound.traces[0], round.traces[0])
    assert.deepEqual(nextRound.crossFreezeAuthor, round.crossFreezeAuthor)
    assert.notEqual(nextRound.traces[1].sessionId, round.traces[1].sessionId)
    assert.deepEqual({ operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }, oldBefore)
    assert.equal(git(root, 'status', '--porcelain'), '')
    return
  }
  if (mode === 'current-reviewer-absent' || mode === 'prior-attempt-reviewer-absent') {
    const reviewer = round.traces.find(trace => trace.purpose === 'elaboration_review')!
    assert.ok(reviewer && round.crossFreezeAuthor)
    const reviewerPath = realpathSync(sessionRecordPath(reviewer.sessionId)), backup = join(parent, 'current-reviewer.runtime.json')
    assert.ok(reviewerPath.startsWith(realpathSync(testHome) + sep), '只修改此 test-home 内的实际 reviewer 原件')
    assert.equal(readRecord(reviewer.sessionId)?.structuredExecution?.state, 'completed')
    const savedBytes = readFileSync(reviewerPath)
    const before = store.listAttempts(active.id)[0], beforeStages = stages(before)
    const impactRef = beforeStages.get(impactKey)!
    const evidenceRefs = [approvedRef, oldRef, impactRef]
    const evidenceBefore = evidenceRefs.map(ref => readEvidence(commonDir, ref))
    renameSync(reviewerPath, backup)
    try {
      assert.equal(readRecord(reviewer.sessionId)?.structuredExecution, undefined)
      assert.equal(readRecord(round.traces[0].sessionId)?.structuredExecution?.state, 'completed')
      const rejected = await runUntilP1()
      assert.deepEqual(currentCalls().map(call => call.impact ?? call.purpose), ['p0', 'code_behavior_review', 'p1', 'elaboration_review'])
      const recoveredAttempts = store.listAttempts(active.id)
      assert.equal(recoveredAttempts.length, acrossAttempt ? 2 : 1, JSON.stringify(rejected.failure))
      const resumedStages = stages(recoveredAttempts.at(-1)!)
      assert.equal(resumedStages.has('elaboration'), false, '缺少当前 reviewer 原件时不得进入 P1 全树封口')
      assert.equal(rejected.failure?.code, 'cross_freeze_p1_approval_binding', JSON.stringify(rejected.failure))
      if (acrossAttempt) {
        assert.equal(resumedStages.has(localKey), false, '新 attempt 不得保存缺原件的当前已审候选')
        assert.equal(resumedStages.has(localKey + ':provenance'), false, '新 attempt 不得登记缺原件的当前审批来源')
      }
      const originalStages = stages(recoveredAttempts[0])
      assert.deepEqual(originalStages.get(localKey), approvedRef)
      assert.deepEqual(originalStages.get(impactKey), impactRef)
      assert.deepEqual(evidenceRefs.map(ref => readEvidence(commonDir, ref)), evidenceBefore)
      assert.deepEqual({ operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }, oldBefore)
    } finally {
      renameSync(backup, reviewerPath)
      assert.deepEqual(readFileSync(reviewerPath), savedBytes)
    }
    return
  }

  const second = await runUntilP1()
  assert.equal(second.failure?.message, stopBeforeGeneration, JSON.stringify(second.failure))
  const attempts = store.listAttempts(active.id)
  assert.equal(attempts.length, acrossAttempt ? 2 : 1, JSON.stringify(second.failure))
  const attempt = attempts.at(-1)!, currentStages = stages(attempt)
  assert.deepEqual(currentCalls().map(call => call.impact ?? call.purpose), ['p0', 'code_behavior_review', 'p1', 'elaboration_review'])
  assert.ok(attempts.every(item => store.listResources(item.id).every(resource => resource.phase === 'removed')))
  assert.deepEqual(currentStages.get(localKey), approvedRef, '冷验保持精确当前 P1 审查的 resultRef')
  const impactRef = stages(attempts[0]).get(impactKey)!
  const impact = read<{ evidence: CrossFreezeImpactEvidence }>(impactRef).evidence
  assert.equal(current.structurePassed, true); assert.equal(current.reviewPassed, true)
  assert.equal(round.crossFreezeAuthor?.oldInputId, old.input.id)
  assert.equal(round.crossFreezeAuthor?.oldOperationId, old.id)
  assert.equal(round.crossFreezeAuthor?.oldAttemptId, oldAttempt.id)
  assert.deepEqual(round.crossFreezeAuthor?.oldResultRef, oldRef)
  assert.equal(round.crossFreezeAuthor?.version, 'elaboration-cross-freeze-author-v1')
  assert.deepEqual(round.crossFreezeAuthor.impactReviewRef, impactRef)
  assert.deepEqual(round.draft, oldRound.draft)
  assert.deepEqual(round.output, oldRound.output)
  assert.deepEqual(round.traces[0], oldRound.traces[0])
  assert.equal(impact.verdict, 'reuse')
  assert.equal(impact.binding.prior.attemptId, oldAttempt.id)
  assert.notEqual(current.inputDigest, original.inputDigest)
  assert.notEqual(round.traces[1].sessionId, oldRound.traces[0].sessionId)
  assert.notEqual(round.traces[1].sessionId, impact.trace.sessionId)
  assert.equal(round.review?.inputDigest, current.inputDigest)
  assert.equal(round.review?.candidateDigest, current.candidateDigest)
  assert.equal(readStageDraft(commonDir, round.draft!, oldRound.draft), oldDraft)
  assert.deepEqual(read<ElaborationResult>(oldRef), original)
  assert.deepEqual({ operation: store.readOperation(old.id), attempts: store.listAttempts(old.id), resources: store.listResources(oldAttempt.id) }, oldBefore)
  assert.equal(git(root, 'rev-parse', 'HEAD'), currentInput.headCommit)
  assert.equal(git(root, 'status', '--porcelain'), '')
})
