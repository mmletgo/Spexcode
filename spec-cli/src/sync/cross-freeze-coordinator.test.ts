import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { Ajv } from 'ajv'
import { openProtocol } from '@spexcode/session-protocol'
import { nativeWorktreePrompt, nativeWorktreeResult } from '../native-worktree-runtime.js'
import { configuredSessionApplication } from '../session-application.js'
import { readRecord, writeRecord } from '../session-record.js'
import { StructuredSessionError, structuredExecutionPolicy } from '../session-structured-policy.js'
import { sessionIdForCreateKey } from '../sessions.js'
import { p0ReviewDiagnosticEvidence } from './behavior-review-challenge.js'
import { syncCheckpointArtifacts } from './checkpoint-evidence.js'
import { readCodeBehaviorContext, type CodeBehaviorContinuation } from './code-behavior.js'
import { prepareP0ReviewChallenge, prepareSyncAdmission, readCurrentSyncAnalysis, runSyncOperation } from './coordinator.js'
import type { SyncCoordinatorOptions, SyncCoordinatorPlan } from './coordinator-types.js'
import type { ElaborationSessionRequest } from './elaboration-types.js'
import { CROSS_FREEZE_IMPACT_PURPOSE, type CrossFreezeImpactEvidence, type CrossFreezeImpactOutput } from './cross-freeze-impact-review.js'
import { P0_AUTHOR_RULE_EVIDENCE } from './cross-freeze-approval.js'
import { migrateSyncStore } from './migrations.js'
import type { NativeRunCheckpoint } from './native-run.js'
import type { BlobRef, SyncAttempt } from './operation-types.js'
import { captureInputSnapshot, contentHash, readEvidence, writeEvidence } from './snapshot.js'
import { readStageDraft } from './stage-worktree.js'
import { SyncStore, SyncStoreError } from './store.js'
import type { CodeBehaviorAnalysis } from './writeback-types.js'

const fixture = new URL('../../test/fixtures/spec-sync/export-repo/', import.meta.url)
const exportSpec = '.spec/export/export-contract/spec.md'
const importSpec = '.spec/export/import-contract/spec.md'
const importSource = 'src/import.js'
const importTest = 'tests/import.test.mjs'
const verificationRegistry = 'verify/mandatory.test.mjs'
const boundary = 'fixture reached P0 whole before P1'
const digest = (value: unknown): string => contentHash(JSON.stringify(value))

const scenarios = [
  { useBaseline: false, mainBranch: 'main', checkout: 'main' },
  { useBaseline: false, mainBranch: 'main', checkout: 'main', priorFormalRetry: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main' },
  { useBaseline: true, mainBranch: 'main', checkout: 'feature' },
  { useBaseline: true, mainBranch: 'stable', checkout: 'stable' },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', hideCurrentReview: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retryImpactFormat: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retryImpactFormat: true, formalImpactRetry: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retryImpactFormat: true, formalImpactRetry: true, scopeAfterFormalRetry: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retryImpactFormat: true, formalImpactRetry: true, scopeAfterFormalRetry: true, recoverReservedLocalImpact: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retryBeforeImpact: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', pauseAfterLocalApproval: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', challengeApproval: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', unchangedTree: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', unchangedTree: true, hideCurrentReview: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', unchangedTree: true, sameCommitPolicy: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', unchangedTree: true, sameCommitPolicy: true, scopedOracle: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', unchangedTree: true, newReviewRule: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', unchangedTree: true, authorFeedbackRetry: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', unchangedTree: true, authorFeedbackRetry: true, historicalGitDraftRetry: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retainedAuthor: 'impact' },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retainedAuthor: 'equivalent', unchangedTree: true },
  { useBaseline: true, mainBranch: 'main', checkout: 'main', retainedAuthor: 'mixed', unchangedTree: true },
] as const

for (const scenario of scenarios) test(
  '跨冻结正式 P0 ' + ('recoverReservedLocalImpact' in scenario ? 'formal-impact-retry recovers the same reserved local review' : 'scopeAfterFormalRetry' in scenario ? 'formal-impact-retry uses shared source scope before repeating local review' : 'retryBeforeImpact' in scenario ? '正式重试承接尚未影响复核的原来源' : 'priorFormalRetry' in scenario ? '保留前序正式重试承接的旧作者' : 'formalImpactRetry' in scenario ? 'formal-impact-retry' : 'retryImpactFormat' in scenario ? '影响复核覆盖格式沿原稿续审'
    : 'hideCurrentReview' in scenario ? ('unchangedTree' in scenario ? 'whole 冷恢复缺少承接的原独审' : 'whole 冷恢复缺少当前独审原件')
    : 'challengeApproval' in scenario ? '正式质疑沿原稿派带诊断的独审'
    : 'pauseAfterLocalApproval' in scenario ? '局部已批准后暂停恢复沿用原作者和当前独审'
    : 'scopedOracle' in scenario ? '同一 HEAD 修改局部验收绑定仅重跑受影响分区'
    : 'sameCommitPolicy' in scenario ? '同一 HEAD 修改并发政策后直接承接原批准'
    : 'newReviewRule' in scenario ? '三次冻结沿用原作者与中间更新规则后完成的独审'
    : 'historicalGitDraftRetry' in scenario ? '正式同冻结重试承接用原 Git 稿生成的真实旧批准'
    : 'authorFeedbackRetry' in scenario ? '正式同冻结重试重新核验旧通用拒绝与真实作者返修历史'
    : 'retainedAuthor' in scenario ? `第三次冻结复核承接的原作者 (${scenario.retainedAuthor})`
    : 'unchangedTree' in scenario ? '不同 HEAD 下同一完整 Git 树直接承接原批准'
    : `configured=${scenario.mainBranch} checkout=${scenario.checkout} baseline=${scenario.useBaseline}`),
  async t => {
  const { useBaseline, mainBranch, checkout } = scenario
  const hideCurrentReview = 'hideCurrentReview' in scenario
  const retryImpactFormat = 'retryImpactFormat' in scenario
  const formalImpactRetry = 'formalImpactRetry' in scenario
  const scopeAfterFormalRetry = 'scopeAfterFormalRetry' in scenario
  const recoverReservedLocalImpact = 'recoverReservedLocalImpact' in scenario
  const retryBeforeImpact = 'retryBeforeImpact' in scenario
  const challengeApproval = 'challengeApproval' in scenario
  const unchangedTree = 'unchangedTree' in scenario
  const sameCommitPolicy = 'sameCommitPolicy' in scenario
  const scopedOracle = 'scopedOracle' in scenario
  const newReviewRule = 'newReviewRule' in scenario
  const authorFeedbackRetry = 'authorFeedbackRetry' in scenario
  const historicalGitDraftRetry = 'historicalGitDraftRetry' in scenario
  const legacyRejectionBoundary = 'fixture stopped after the legacy P0 rejection'
  const historicalDraftBoundary = 'fixture stopped after the authenticated original Git draft'
  const mixedDelta = 'retainedAuthor' in scenario && scenario.retainedAuthor === 'mixed'
  const scopedTestDelta = scopeAfterFormalRetry || 'retainedAuthor' in scenario && scenario.retainedAuthor !== 'impact'
  const canonicalCheckout = mainBranch === checkout
  assert.ok(process.env.SPEXCODE_TEST_HOME, '必须通过 test-home 隔离正式会话夹具')
  assert.equal(process.env.SPEX_SESSION_DATABASE_PATH, join(process.env.SPEXCODE_TEST_HOME, 'sessions.sqlite'))
  const parent = realpathSync(mkdtempSync(join(tmpdir(), 'sync-cross-freeze-coordinator-')))
  const root = join(parent, 'source'), managedRoot = join(parent, 'managed'), artifactRoot = join(parent, 'artifacts')
  cpSync(fixture, root, { recursive: true })
  mkdirSync(managedRoot, { mode: 0o700 })
  mkdirSync(artifactRoot, { mode: 0o700 })
  const previousCwd = process.cwd()
  let protocol = openProtocol(join(parent, 'sync.sqlite'))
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
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text, 'utf8')
  }
  const renamed = (path: string) => readFileSync(join(root, path), 'utf8')
    .replaceAll('export-job', 'import-job').replaceAll('EXPORT', 'IMPORT').replaceAll('export-contract', 'import-contract')
    .replaceAll('src/export.js', importSource).replaceAll('tests/export.test.mjs', importTest)
  write(importSpec, renamed(exportSpec))
  write(importSource, 'export class ImportService {}\n')
  write(importTest, 'import assert from "node:assert/strict"\nimport test from "node:test"\nimport { ImportService } from "../src/import.js"\ntest("import-oracle", () => assert.equal(ImportService.name, "ImportService"))\n')
  const registry = (selectors: string[]): string => 'export const suites = [{ id: "VERIFY-IMPORT-01", module: ".", targets: '
    + JSON.stringify(selectors) + ' }]\n'
  if (scopedTestDelta) write(verificationRegistry, registry([mixedDelta ? `${importTest}::import-oracle` : importTest]))
  write('.spec/spexcode.json', JSON.stringify({ mainBranch, harnesses: [],
    ...(scopedTestDelta ? { sync: {
      version: 'sync-settings-v1', sourcePaths: ['src'], testPaths: ['tests'], readPaths: [verificationRegistry], facts: [],
      mandatoryTests: [{ verificationId: 'VERIFY-IMPORT-01', testId: 'VERIFY-IMPORT-01', testPath: verificationRegistry }],
      budget: { mode: 'unlimited' }, verifications: [{
        definition: { id: 'VERIFY-IMPORT-01', command: ['node', '--test', verificationRegistry], cwd: '.', timeoutMs: 10_000 },
        environment: { version: 'trusted-test-v1', image: 'node@sha256:' + 'a'.repeat(64), platform: 'linux/arm64',
          memoryBytes: 10_000_000, cpus: 1, pidsLimit: 64, scratchBytes: 1_000_000, logBytes: 100_000 },
      }],
    } } : {}),
  }))
  git(root, 'init', '-q', '-b', mainBranch)
  const commit = (message: string) => {
    git(root, 'add', '-A')
    git(root, 'commit', '-qm', message)
  }
  commit('old clean committed initial')
  if (!canonicalCheckout) git(root, 'switch', '-qc', checkout)
  process.chdir(root)
  const oldInput = await captureInputSnapshot(root, { committed: true }), commonDir = oldInput.source.commonDir
  assert.equal(oldInput.source.branch, `refs/heads/${checkout}`)
  const read = <T>(ref: BlobRef): T => JSON.parse(readEvidence(commonDir, ref).toString('utf8'))
  let store = new SyncStore(protocol, { readBlob: ref => readEvidence(commonDir, ref) })
  const reopen = () => {
    protocol.close()
    protocol = openProtocol(join(parent, 'sync.sqlite'))
    store = new SyncStore(protocol, { readBlob: ref => readEvidence(commonDir, ref) })
  }
  let plan: Extract<SyncCoordinatorPlan, { version: 'sync-coordinator-v2' }> = {
    version: 'sync-coordinator-v2', direction: 'code_to_spec', agentWorkflow: 'native-worktree-v1',
    intentNodeId: 'export-contract', sourcePaths: ['src'], readPaths: ['.spec', 'src', 'tests'], writePaths: ['.spec'],
    targets: [{ nodeId: 'export-contract', path: exportSpec }, { nodeId: 'import-contract', path: importSpec }],
    facts: [], verifications: scopedOracle ? [{ definition: { id: 'VERIFY-IMPORT-ORACLE', command: ['node', '--test', importTest], cwd: '.', timeoutMs: 10_000 },
      environment: { version: 'trusted-test-v1', image: 'node@sha256:' + 'a'.repeat(64), platform: 'linux/arm64', memoryBytes: 10_000_000, cpus: 1, pidsLimit: 64, scratchBytes: 1_000_000, logBytes: 100_000 } }] : [], mandatoryTests: [],
    partitionPolicy: { version: 'sync-partition-policy-v1', maxReadBytes: 32768, maxParallel: 1 },
  }
  const admit = async (input: typeof oldInput, name: string, retryOf?: string) => {
    assert.equal(git(root, 'status', '--porcelain'), '')
    const executionScope = { paths: [exportSpec, importSpec, 'src/export.js', importSource], contractIds: [], flowIds: [] }
    const selected = useBaseline ? store.readBaselineSelection(input.source, executionScope.paths.map(path => ({ kind: 'path' as const, path }))) : undefined
    if (selected && !('selection' in selected)) assert.fail(selected.failure.message)
    const next = store.admitAndEnqueue(await prepareSyncAdmission(input, plan, {
      ingressKey: name, rootCauseId: name, origin: 'initial', budget: formalImpactRetry ? { maxAttempts: 1, maxCalls: 24, maxRepairs: 1, timeoutMs: 150_000 } : { mode: 'unlimited' }, managedRoot, model: 'claude:default',
      ...(retryOf ? { retryOf } : {}),
      ...(selected ? { baselineSelection: selected.selection, executionScope } : {}),
    }))
    return store.ackDispatch(input.source.repositoryId, next.dispatchMessageId)
  }
  const stages = (attempt: SyncAttempt) => new Map(attempt.checkpointRefs.flatMap(ref => {
    const wrapper = read<{ stage?: string; resultRef: BlobRef; readSetDigest?: string }>(ref)
    return wrapper.stage ? [[wrapper.stage, wrapper] as const] : []
  }))
  const calls: { freeze: string; purpose: string; owner: string; sessionId: string }[] = []
  const impactMaterials = new Map<string, Buffer>()
  let testDeltaAfter: typeof oldInput | undefined
  let active = await admit(oldInput, 'old-initial')
  const options: SyncCoordinatorOptions = {
    plan, readCurrentPlan: () => plan, managedRoot, artifactRoot,
    tools: { trustedRuntimeRoot: parent, toolEntry: join(parent, 'unused'), canonicalHooksDir: join(parent, 'unused-hooks') },
    nativeExecution: { pollMs: 2, runtime: {
      readRecord, cancel: async () => assert.fail('夹具禁止真实会话控制'),
      run: async request => {
        const seed = request.worktree!
        const createKey = request.sessionCreateKey!, sessionId = sessionIdForCreateKey(createKey)
        const threadId = 'thread-' + sessionId, turnId = 'turn-' + sessionId
        const branch = 'codex/cross-freeze-fixture-' + sessionId, workspace = join(parent, sessionId)
        git(root, 'worktree', 'add', '-q', '-b', branch, workspace, seed.baseCommit)
        let owner: string, output: unknown
        const impactFiles = request.purpose === CROSS_FREEZE_IMPACT_PURPOSE ? git(workspace, 'ls-files', '.spex-sync-drafts').split('\n') : []
        const scopePath = impactFiles.find(path => path.endsWith('/scope.json'))
        if (scopePath) {
          assert.ok(scopeAfterFormalRetry || mixedDelta && testDeltaAfter)
          assert.equal(seed.mode, 'read')
          const scope = JSON.parse(readFileSync(join(workspace, scopePath), 'utf8')) as { changes: { path: string }[]; previous: { commit: string } }
          assert.equal(scope.previous.commit, (testDeltaAfter ?? oldInput).headCommit)
          assert.deepEqual(scope.changes.map(change => change.path), [importSource])
          owner = 'source-scope'
          output = { inputDigest: request.inputDigest, paths: [{ path: importSource,
            affectedOwners: [oldOwners.IMPORT], evidence: 'ImportService is used only in the import test and import contract.' }] }
        } else if (request.purpose === CROSS_FREEZE_IMPACT_PURPOSE) {
          assert.equal(seed.mode, 'read')
          const materialPath = impactFiles.find(path => path.endsWith('/review.json'))!
          const material = JSON.parse(readFileSync(join(workspace, materialPath), 'utf8')) as
            CrossFreezeImpactEvidence['binding'] & { previous: { commit: string }; current: { commit: string }; changes: { path: string }[] }
          owner = material.owner
          const scopedImpact = testDeltaAfter && mixedDelta && owner !== oldOwners.IMPORT
          const changedPaths = testDeltaAfter ? [...(mixedDelta ? [importSource] : []),
            ...(scopedImpact ? [] : [importTest, ...(scopedTestDelta ? [verificationRegistry] : [])])]
            : unchangedTree ? [] : scopeAfterFormalRetry && active.retryOf && owner !== oldOwners.IMPORT ? [importSource] : [importSource, importTest]
          assert.deepEqual(material.changes.map(change => change.path), changedPaths)
          const diff = readFileSync(join(workspace, dirname(materialPath), 'changes.diff'), 'utf8')
          if (testDeltaAfter) {
            assert.equal(material.previous.commit, testDeltaAfter.headCommit)
            if (scopedImpact) {
              assert.deepEqual(material.omittedTestPaths, [importTest, verificationRegistry])
              assert.doesNotMatch(diff, /import-instance-oracle|mandatory\.test/)
              assert.match(diff, /changed import production/)
            } else {
              assert.equal(material.omittedTestPaths, undefined)
              assert.match(diff, /import-instance-oracle/)
            }
            assert.doesNotMatch(diff, /H2 import dependency/)
          } else if (unchangedTree) assert.equal(diff, '')
          else assert.match(diff, /H2 import dependency/)
          const affected = changedPaths.length > 0 && oldOwners.IMPORT === owner
          const impact: CrossFreezeImpactOutput = { inputDigest: request.inputDigest, verdict: affected ? 'affected' : 'reuse',
            history: { previousCommit: material.previous.commit, currentCommit: active.input.headCommit, evidence: importSource,
              reason: changedPaths.length ? 'Compare frozen call and test assertion paths for this contract.' : 'Both frozen commits have identical Git trees.' },
            paths: material.changes.map(({ path }) => ({ path, verdict: affected ? 'affected' : 'reuse',
              evidence: 'Read the complete frozen path and surrounding calls: ' + path, reason: 'Import dependency changes are material to ImportService only.' })),
          }
          impactMaterials.set(sessionId, readFileSync(join(workspace, dirname(materialPath), 'candidate.json')))
          if (retryImpactFormat && !affected && !calls.some(call => call.owner === owner && call.purpose === CROSS_FREEZE_IMPACT_PURPOSE)) {
            impact.paths[1] = { ...impact.paths[0] }
            assert.equal(new Ajv().validate(request.schema, impact), true, '重复路径须通过冻结 JSON schema，仅精确覆盖检查拒绝')
          }
          output = impact
        } else {
          assert.ok(request.purpose === 'code_behavior_analyze' || request.purpose === 'code_behavior_review', request.purpose)
          const { task, pendingAnalysis, requiredCheckedPaths } = readCodeBehaviorContext(request, commonDir)
          owner = (task.partition as { id: string }).id
          const paths = task.requiredChangedPaths as string[]
          const imports = paths.includes(importSource)
          const domain = imports ? 'IMPORT' : 'EXPORT'
          const rule = 'RULE-' + domain + '-05'
          const earlier = calls.filter(call => call.freeze === old.id && call.owner === owner && call.purpose === request.purpose).length
          const history = authorFeedbackRetry && !historicalGitDraftRetry && active.id === old.id && !imports
          const fallback = authorFeedbackRetry && active.id !== old.id && !active.retryOf && !imports
          const resumedDraft = historicalGitDraftRetry && old.id !== draftOrigin.id && active.id === old.id && !imports && !pendingAnalysis
          const needsRepair = history && pendingAnalysis && earlier === 0
          const draft = pendingAnalysis ? {
            inputDigest: request.inputDigest, analysisDigest: pendingAnalysis.analysisDigest, verdict: needsRepair ? 'repair' : 'accept',
            checkedPaths: requiredCheckedPaths ?? paths, checkedChangeIds: pendingAnalysis.analysis.changes.map(change => change.id),
            findings: needsRepair ? [{ message: '核查导出边界', evidence: '冻结导出函数的调用及断言', counterexample: '缺少导出错误的证据' }] : [],
          } : {
            changes: paths.map(path => ({ kind: 'refactor', paths: [path], affectedIds: [rule], ruleIds: [rule],
              originalIntent: '保留原业务', previousBehavior: '原业务行为', sourceBehavior: '现有重构不变更原业务语义',
              deliveryBehavior: '保留原交付行为', evidence: path,
              counterexample: history && earlier === 1 ? 'ImportError' : fallback ? '本冻结尚未独审的返修草稿'
                : resumedDraft ? '保留导出函数原有权限及状态事件' : '保留原任务权限和既有状态事件' })),
            facts: [], acceptanceChanges: [], newNodes: [], resolutions: [],
          }
          if (history && !pendingAnalysis && earlier === 2) {
            assert.match(request.prompt, /已有原草稿已复制到当前seed/)
            assert.match(request.prompt, /原草稿的证据预检问题.*\/changes\/0\/counterexample/)
            assert.match(request.prompt, /用 git show [a-f0-9]+:\.spex-sync-drafts\/[a-f0-9]+\.json 读取本区最近一次真实业务独审/)
          }
          if (active.id === old.id) oldOwners[domain] = owner
          const draftPath = /草稿文件=([^\s；]+)/.exec(request.prompt)?.[1]
          assert.ok(draftPath)
          if (resumedDraft) {
            assert.match(request.prompt, /认证的原Git分析草稿已按原字节复制到当前seed/)
            assert.equal(readFileSync(join(workspace, draftPath), 'utf8'), historicalDraftBytes)
          }
          mkdirSync(dirname(join(workspace, draftPath)), { recursive: true })
          writeFileSync(join(workspace, draftPath), JSON.stringify(draft, null, 2) + '\n', 'utf8')
          git(workspace, 'add', draftPath)
          git(workspace, 'commit', '-qm', 'Native fixture draft')
          output = { summary: 'Native fixture committed its Git draft' }
        }
        calls.push({ freeze: active.id, purpose: request.purpose, owner, sessionId })
        const worktree = nativeWorktreeResult(workspace, seed), resultDigest = digest(output)
        const execution = structuredExecutionPolicy(request)
        configuredSessionApplication().createSession({ sessionId, status: 'awaiting' })
        writeRecord({ session: sessionId, governed: true, worktreePath: workspace, base: seed.baseCommit, forkCommit: seed.baseCommit, branch,
          title: null, name: null, parent: null, issues: [], issue: null, proposal: null, merges: 0, note: null, sortKey: null,
          createdAt: Date.now(), harness: 'claude', harnessSessionId: threadId, runtimeStartToken: null, status: 'awaiting',
          stopped: false, archived: false, closedAt: null, launcher: null, launchCmd: null, launchOwner: null,
          createRequestId: contentHash(createKey), createPayloadHash: digest({ prompt: nativeWorktreePrompt(request.prompt, seed), parent: null, launcher: null, base: seed.baseCommit, structuredExecution: execution }),
          structuredExecution: { ...execution, state: 'completed', threadId, turnId, output, resultDigest, resultWorktree: worktree },
        })
        return { sessionId, threadId, turnId, output, resultDigest, worktree }
      },
    } },
  }
  const draftOrigin = active, oldOwners: Partial<Record<'EXPORT' | 'IMPORT', string>> = {}
  let old = active, historicalDraftBytes: string | undefined
  let interruptAfterImpact: string | undefined
  let interruptBeforeImpact: string | undefined
  let interruptAfterWhole = false
  let interruptBeforeP1 = false
  let pauseAfterWhole = false
  let pauseAfterLocalApproval: string | undefined
  let failBeforeImpact = false
  const impactWrites: string[] = []
  const runUntilP0 = async () => {
    const checkpoint = store.checkpoint.bind(store)
    let restartForReviewProtocol = false
    store.checkpoint = (fence, ref) => {
      const wrapper = read<{ stage?: string; resultRef: BlobRef }>(ref)
      if (interruptBeforeP1 && wrapper.stage === 'elaboration-draft-protocol') {
        throw new SyncStoreError('SYNC_FENCE_EXPIRED', '测试在冷验 P0 全图通过后停止')
      }
      if (authorFeedbackRetry && active.id !== old.id && !active.retryOf && wrapper.stage === 'behavior-draft-protocol') {
        const { authorRuleEvidence: _authorRuleEvidence, ...legacyProtocol } = read<Record<string, unknown>>(wrapper.resultRef)
        const protocol = historicalGitDraftRetry ? { ...legacyProtocol, authorRuleEvidence: 'draft-history-v1' } : legacyProtocol
        const replacement = writeEvidence(commonDir, protocol)
        checkpoint(fence, { ...writeEvidence(commonDir, { ...wrapper, resultRef: replacement }), artifacts: syncCheckpointArtifacts(protocol, replacement) })
        restartForReviewProtocol = true
        throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture restarts with legacy P0 author rules')
      }
      if (scopeAfterFormalRetry && active.id !== old.id && !active.retryOf && wrapper.stage === 'behavior-draft-protocol') {
        const { sourceScopeReview, scopedCrossFreezeImpact, testPathEvidence, authorRuleEvidence: _authorRuleEvidence, ...legacyProtocol } = read<Record<string, unknown>>(wrapper.resultRef)
        assert.equal(sourceScopeReview, true)
        assert.equal(scopedCrossFreezeImpact, true)
        assert.equal(testPathEvidence, 'repo-relative-v1')
        const replacement = writeEvidence(commonDir, legacyProtocol)
        checkpoint(fence, { ...writeEvidence(commonDir, { ...wrapper, resultRef: replacement }), artifacts: syncCheckpointArtifacts(legacyProtocol, replacement) })
        restartForReviewProtocol = true
        throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture restarts with the pre-scope P0 protocol')
      }
      if (newReviewRule && active.id !== old.id && wrapper.stage === 'behavior-draft-protocol') {
        const { reviewDuplicatePreflight, ...differentReviewRules } = read<Record<string, unknown>>(wrapper.resultRef)
        assert.equal(reviewDuplicatePreflight, true)
        const replacement = writeEvidence(commonDir, differentReviewRules)
        checkpoint(fence, { ...writeEvidence(commonDir, { ...wrapper, resultRef: replacement }), artifacts: syncCheckpointArtifacts(differentReviewRules, replacement) })
        restartForReviewProtocol = true
        throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture restarts with frozen P0 review rules')
      }
      const stage = wrapper.stage
      if (stage && stage === interruptBeforeImpact) throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture stops after native settlement and before local publication')
      const saved = checkpoint(fence, ref)
      if (historicalGitDraftRetry && active.id === draftOrigin.id && stage === 'partition:' + oldOwners.EXPORT + ':analysis:continuation') {
        const continuation = read<CodeBehaviorContinuation>(wrapper.resultRef)
        const draft = continuation.drafts.code_behavior_analyze
        if (draft && !continuation.readyAnalysis) {
          historicalDraftBytes = readStageDraft(commonDir, draft, draft)
          throw new StructuredSessionError('unsupported', historicalDraftBoundary)
        }
      }
      if (authorFeedbackRetry && active.id !== old.id && !active.retryOf && stage === 'partition:' + oldOwners.EXPORT + ':analysis:continuation') {
        const fallback = read<CodeBehaviorContinuation>(wrapper.resultRef)
        if (fallback.drafts.code_behavior_analyze && !fallback.readyAnalysis) throw new StructuredSessionError('unsupported', legacyRejectionBoundary)
      }
      if (stage && stage === pauseAfterLocalApproval) {
        store.requestControl(fence.operationId, 'pause')
        throw new StructuredSessionError('cancelled', '测试在 P0 局部批准持久化后正式暂停')
      }
      if (failBeforeImpact && stage === 'behavior-draft-protocol') {
        throw new StructuredSessionError('unsupported', 'fixture stopped after the source was locked and before first dispatch')
      }
      if (stage === 'analysis') {
        if (pauseAfterWhole) {
          store.requestControl(fence.operationId, 'pause')
          throw new StructuredSessionError('cancelled', '测试在当前 P0 whole 后正式暂停')
        }
        if (interruptAfterWhole) throw new SyncStoreError('SYNC_FENCE_EXPIRED', '测试在当前 whole 持久化后首次冷停')
        throw new StructuredSessionError('unsupported', boundary)
      }
      if (stage?.endsWith(':cross-freeze-impact')) impactWrites.push(stage)
      if (stage && stage === interruptAfterImpact) throw new SyncStoreError('SYNC_FENCE_EXPIRED', 'fixture process stops after impact checkpoint')
      return saved
    }
    const result = await runSyncOperation(store, active.id, options).finally(() => { store.checkpoint = checkpoint })
    if (restartForReviewProtocol) {
      assert.equal(result.status, 'recovery_required')
      reopen()
      return runUntilP0()
    }
    return result
  }
  if (historicalGitDraftRetry) {
    const seeded = await runUntilP0()
    assert.equal(seeded.failure?.message, historicalDraftBoundary, JSON.stringify(seeded.failure))
    assert.ok(historicalDraftBytes)
    assert.deepEqual(store.listRecoverableResources(), [])
    reopen()
    active = await admit(oldInput, 'old-formal-draft-retry', draftOrigin.id)
    old = active
  }
  const first = await runUntilP0()
  assert.equal(first.failure?.message, boundary, JSON.stringify(first.failure))
  assert.equal(first.operation.phase, 'failed')
  const { EXPORT: unaffected, IMPORT: affected } = oldOwners
  assert.ok(unaffected && affected && unaffected !== affected, JSON.stringify(calls))
  const oldAttempt = store.listAttempts(old.id).at(-1)!
  const oldStages = stages(oldAttempt)
  const oldContinuation = read<CodeBehaviorContinuation>(oldStages.get('partition:' + unaffected + ':analysis:continuation')!.resultRef)
  const original = read<CodeBehaviorAnalysis>(oldStages.get('partition:' + unaffected + ':analysis')!.resultRef)
  assert.ok(oldContinuation.readyAnalysis && oldContinuation.drafts.code_behavior_analyze)
  assert.equal(original.reviewPassed, true)
  assert.equal(store.readRetryEligibility(old.id).eligible, true)

  let carrier = old
  if ('priorFormalRetry' in scenario) {
    reopen()
    active = await admit(oldInput, 'old-formal-retry', old.id)
    carrier = active
    const carried = await runUntilP0()
    assert.equal(carried.failure?.message, boundary, JSON.stringify(carried.failure))
    assert.equal(carried.operation.input.id, old.input.id)
    assert.equal(carried.operation.callsUsed, 0)
    const [carriedAttempt] = store.listAttempts(carrier.id)
    const carriedStages = stages(carriedAttempt)
    const key = 'partition:' + unaffected + ':analysis'
    assert.deepEqual(carriedStages.get(key)?.resultRef, oldStages.get(key)?.resultRef)
    const ancestry = read<{ fromOperationId: string; fromAttemptId: string }>(carriedStages.get(key + ':provenance')!.resultRef)
    assert.equal(ancestry.fromOperationId, old.id)
    assert.equal(ancestry.fromAttemptId, oldAttempt.id)
  }
  if (sameCommitPolicy) {
    plan = scopedOracle ? { ...plan, mandatoryTests: [{ verificationId: 'VERIFY-IMPORT-ORACLE', testPath: importTest, testId: 'import-oracle' }] }
      : { ...plan, partitionPolicy: { ...plan.partitionPolicy, maxParallel: 2 } }
    options.plan = plan
  } else if (unchangedTree) {
    git(root, 'commit', '--allow-empty', '-qm', 'new committed initial with identical Git tree')
  } else {
    write(importSource, 'export class ImportService {} // H2 import dependency\n')
    write(importTest, readFileSync(join(root, importTest), 'utf8') + '// H2 test discovery assertion context\n')
    commit('new clean committed initial')
  }
  const currentInput = await captureInputSnapshot(root, { committed: true })
  reopen()
  active = await admit(currentInput, 'new-initial')
  assert.equal(active.input.headCommit === old.input.headCommit, sameCommitPolicy)
  assert.equal(active.input.source.branch, `refs/heads/${checkout}`)
  assert.equal(active.policyDigest === first.operation.policyDigest, !sameCommitPolicy)
  assert.equal(active.retryOf, undefined)
  const before = { operation: store.readOperation(old.id), attempts: store.listAttempts(old.id) }
  assert.equal(before.operation.phase, 'superseded')
  if (authorFeedbackRetry) assert.deepEqual(before.attempts.at(-1), { ...oldAttempt, status: 'superseded' })
  else assert.deepEqual(before.attempts, [{ ...oldAttempt, status: 'superseded' }])
  const impactKey = 'partition:' + unaffected + ':analysis:cross-freeze-impact'
  if (!useBaseline) {
    interruptAfterImpact = impactKey
    const interrupted = await runUntilP0()
    assert.equal(interrupted.status, 'recovery_required', JSON.stringify(interrupted.failure))
    assert.equal(interrupted.failure?.code, 'SYNC_FENCE_EXPIRED')
    assert.deepEqual(impactWrites.filter(stage => stage === impactKey), [impactKey])
    interruptAfterImpact = undefined
    reopen()
  }
  interruptAfterWhole = hideCurrentReview
  pauseAfterWhole = challengeApproval
  failBeforeImpact = retryBeforeImpact
  const carriedKey = 'partition:' + unaffected + ':analysis'
  if ('pauseAfterLocalApproval' in scenario) pauseAfterLocalApproval = carriedKey
  let second = await runUntilP0()
  const originalCurrent = active
  if (authorFeedbackRetry) {
    assert.deepEqual(calls.filter(call => call.freeze === old.id && call.owner === unaffected).map(call => call.purpose), historicalGitDraftRetry
      ? ['code_behavior_analyze', 'code_behavior_review'] : [
      'code_behavior_analyze', 'code_behavior_review', 'code_behavior_analyze', 'code_behavior_analyze', 'code_behavior_review',
    ])
    assert.equal(second.failure?.message, legacyRejectionBoundary, JSON.stringify(second.failure))
    const [legacyAttempt] = store.listAttempts(originalCurrent.id)
    const rejectionKey = carriedKey + ':cross-freeze-structure-rejection'
    const rejected = stages(legacyAttempt).get(rejectionKey)!
    assert.deepEqual(read(rejected.resultRef), { message: 'P0 行为校验未通过' })
    assert.equal(stages(legacyAttempt).has(carriedKey), false)
    const fallbackKey = carriedKey + ':continuation'
    const fallbackStage = stages(legacyAttempt).get(fallbackKey)!
    const fallback = read<CodeBehaviorContinuation>(fallbackStage.resultRef)
    const fallbackDraft = fallback.drafts.code_behavior_analyze!
    assert.equal(fallback.readyAnalysis, undefined)
    assert.match(readStageDraft(commonDir, fallbackDraft, fallbackDraft), /本冻结尚未独审的返修草稿/)
    const fallbackDispatch = legacyAttempt.dispatchPlans.find(dispatch => dispatch.purpose === 'code_behavior_analyze' && dispatch.key.includes(unaffected))!
    assert.equal(store.findResource(legacyAttempt.id, fallbackDispatch.key)?.phase, 'removed')
    assert.deepEqual(store.listRecoverableResources(), [])
    reopen()
    active = await admit(currentInput, 'p0-formal-author-rules-retry', originalCurrent.id)
    interruptAfterWhole = true
    second = await runUntilP0()
    assert.equal(second.status, 'recovery_required', JSON.stringify(second.failure))
    const [retry] = store.listAttempts(active.id)
    assert.deepEqual(retry.composedInput, legacyAttempt.composedInput)
    const reused = read<CodeBehaviorAnalysis>(stages(retry).get(carriedKey)!.resultRef)
    assert.equal(reused.inheritedReview, true)
    assert.deepEqual(reused.traces, original.traces)
    assert.equal(reused.crossFreezeAuthor?.version, 'code-behavior-identical-author-v1')
    assert.equal(reused.crossFreezeAuthor.inputs.authorRuleEvidence, P0_AUTHOR_RULE_EVIDENCE)
    assert.deepEqual(reused.crossFreezeAuthor.oldResultRef, oldStages.get(carriedKey)!.resultRef)
    assert.deepEqual(retry.dispatchPlans, [])
    interruptAfterWhole = false
    interruptBeforeP1 = true
    reopen()
    const cold = await runUntilP0()
    assert.equal(cold.failure?.code, 'SYNC_FENCE_EXPIRED', JSON.stringify(cold.failure))
    assert.match(cold.failure.message, /测试在冷验 P0 全图通过后停止/)
    assert.equal(cold.operation.callsUsed, 0)
    assert.deepEqual(store.listRecoverableResources(), [])
    const legacyStages = stages(store.readAttempt(legacyAttempt.id))
    assert.deepEqual(legacyStages.get(rejectionKey), rejected)
    assert.deepEqual(legacyStages.get(fallbackKey), fallbackStage)
    assert.match(readStageDraft(commonDir, fallbackDraft, fallbackDraft), /本冻结尚未独审的返修草稿/)
    t.diagnostic(JSON.stringify({ legacyRejection: rejected.resultRef, retainedApproval: reused.crossFreezeAuthor.oldResultRef,
      preservedUnapprovedDraft: fallbackDraft.oid, zeroDispatch: retry.dispatchPlans.length,
      sameFreeze: active.input.id === originalCurrent.input.id, cold: cold.failure?.code }))
    return
  }
  if ('pauseAfterLocalApproval' in scenario) {
    assert.equal(second.operation.phase, 'paused', JSON.stringify(second.failure))
    const [pausedAttempt] = store.listAttempts(active.id)
    const pausedStages = stages(pausedAttempt)
    const local = pausedStages.get(carriedKey)
    assert.ok(local)
    assert.equal(pausedStages.has('analysis'), false)
    const approved = read<CodeBehaviorAnalysis>(local.resultRef)
    assert.equal(approved.crossFreezeAuthor?.version, 'code-behavior-cross-freeze-author-v1')
    assert.equal(approved.reviewPassed, true)
    const callCount = calls.length
    reopen()
    assert.equal(store.requestControl(active.id, 'run').phase, 'queued')
    pauseAfterLocalApproval = undefined
    const resumed = await runUntilP0()
    assert.equal(resumed.failure?.message, boundary, JSON.stringify(resumed.failure))
    assert.deepEqual(resumed.operation.input, second.operation.input)
    const [, resumedAttempt] = store.listAttempts(active.id)
    assert.ok(resumedAttempt)
    assert.deepEqual(calls.slice(callCount).filter(call => call.owner === unaffected), [])
    assert.deepEqual(resumedAttempt.dispatchPlans.filter(dispatch => dispatch.key.includes(`:partition:${unaffected}:`)), [])
    const resumedStages = stages(resumedAttempt)
    const whole = read<CodeBehaviorAnalysis>(resumedStages.get('analysis')!.resultRef)
    assert.deepEqual(whole.partitionEvidence?.find(item => item.partitionId === unaffected)?.analysisRef, local.resultRef)
    assert.deepEqual(whole.partitionEvidence?.find(item => item.partitionId === unaffected)?.analysis, approved)
    assert.deepEqual(stages(store.readAttempt(pausedAttempt.id)).get(carriedKey), local)
    assert.deepEqual(store.listRecoverableResources(), [])
    assert.equal(git(root, 'status', '--porcelain'), '')
    return
  }
  if (formalImpactRetry || retryBeforeImpact) {
    assert.equal(second.operation.phase, formalImpactRetry ? 'budget_exhausted' : 'failed', JSON.stringify(second.failure))
    assert.equal(store.readRetryEligibility(active.id).eligible, true)
    assert.equal(store.listAttempts(active.id).length, 1)
    const [originalAttempt] = store.listAttempts(active.id)
    if (retryBeforeImpact) {
      assert.ok(store.readOperation(active.id).crossFreezeBinding)
      assert.equal(originalAttempt.dispatchPlans.length, 0)
      assert.equal(impactWrites.length, 0)
    }
    reopen()
    const retry = store.admitAndEnqueue(await prepareSyncAdmission(currentInput, plan, {
      ingressKey: 'p0-formal-impact-retry', rootCauseId: 'p0-formal-impact-retry', retryOf: originalCurrent.id,
      origin: originalCurrent.origin, budget: originalCurrent.budget, managedRoot, model: 'claude:default',
      baselineSelection: store.readBusinessBaselineSelection(originalCurrent.id), executionScope: originalCurrent.scope, impactDigest: originalCurrent.impactDigest,
    }))
    active = store.ackDispatch(currentInput.source.repositoryId, retry.dispatchMessageId)
    assert.equal(active.input.id, originalCurrent.input.id)
    assert.equal(active.crossFreezeBinding, undefined)
    failBeforeImpact = false
    if (recoverReservedLocalImpact) {
      const readAttempt = store.readAttempt.bind(store)
      // Reproduce the old dispatch order while leaving the real frozen protocol available on restart.
      store.readAttempt = attemptId => {
        const attempt = readAttempt(attemptId)
        if (attempt.operationId !== active.id) return attempt
        return { ...attempt, checkpointRefs: attempt.checkpointRefs.map(ref => {
          const wrapper = read<{ stage?: string; resultRef: BlobRef }>(ref)
          if (wrapper.stage !== 'behavior-draft-protocol') return ref
          const { sourceScopeReview, ...protocol } = read<Record<string, unknown>>(wrapper.resultRef)
          assert.equal(sourceScopeReview, true)
          const replacement = writeEvidence(commonDir, protocol)
          return { ...writeEvidence(commonDir, { ...wrapper, resultRef: replacement }), artifacts: syncCheckpointArtifacts(protocol, replacement) }
        }) }
      }
      interruptBeforeImpact = impactKey
      const interrupted = await runUntilP0().finally(() => { store.readAttempt = readAttempt; interruptBeforeImpact = undefined })
      const [liveAttempt] = store.listAttempts(active.id)
      assert.equal(interrupted.status, 'recovery_required', JSON.stringify(interrupted.failure))
      assert.equal(stages(liveAttempt).has(impactKey), false)
      const [originalDispatch] = liveAttempt.dispatchPlans
      assert.equal(originalDispatch?.purpose, CROSS_FREEZE_IMPACT_PURPOSE)
      const originalResource = store.findResource(liveAttempt.id, originalDispatch!.key)
      assert.equal(originalResource?.phase, 'removed')
      assert.ok(read<NativeRunCheckpoint>(originalResource!.checkpointRef).result)
      reopen()
    }
    second = await runUntilP0()
  }
  if (challengeApproval) {
    assert.equal(second.operation.phase, 'paused', JSON.stringify(second.failure))
    assert.equal(second.operation.control, 'pause')
  } else if (hideCurrentReview) {
    assert.equal(second.status, 'recovery_required', JSON.stringify(second.failure))
    assert.equal(second.failure?.code, 'SYNC_FENCE_EXPIRED')
  } else {
    assert.equal(second.failure?.message, boundary, JSON.stringify(second.failure))
    assert.equal(second.operation.phase, 'failed')
  }
  const attempts = formalImpactRetry ? [...store.listAttempts(originalCurrent.id), ...store.listAttempts(active.id)] : store.listAttempts(active.id)
  assert.equal(attempts.length, retryImpactFormat ? 2 : 1)
  const currentAttempt = attempts.at(-1)!, currentStages = stages(currentAttempt)
  const currentCalls = calls.filter(call => [originalCurrent.id, active.id].includes(call.freeze))
  if (scopeAfterFormalRetry) {
    const rejected = attempts[0]!
    const originalRejection = stages(rejected).get(impactKey + '-retry')
    assert.equal(rejected.failure?.code, 'cross_freeze_impact_review_retry')
    assert.ok(originalRejection)
    assert.deepEqual(currentAttempt.composedInput, rejected.composedInput)
    const resumedCalls = currentCalls.filter(call => call.freeze === active.id)
    const reused = read<CodeBehaviorAnalysis>(currentStages.get(carriedKey)!.resultRef)
    if (recoverReservedLocalImpact) {
      assert.deepEqual(resumedCalls.map(call => [call.owner, call.purpose]), [
        [unaffected, CROSS_FREEZE_IMPACT_PURPOSE], [unaffected, 'code_behavior_review'],
      ])
      const local = read<{ evidence: CrossFreezeImpactEvidence }>(currentStages.get(impactKey)!.resultRef).evidence
      assert.equal(local.trace.sessionId, resumedCalls[0]!.sessionId)
      assert.deepEqual(reused.traces[0], original.traces[0])
      assert.equal(reused.traces[1].sessionId, resumedCalls[1]!.sessionId)
      assert.equal(reused.reviewPassed, true)
      assert.equal(currentStages.has('cross-freeze-source-scope'), false)
      assert.equal(store.listAttempts(active.id).length, 1)
      assert.deepEqual(store.listRecoverableResources(), [])
      return
    }
    assert.deepEqual(resumedCalls.map(call => [call.owner, call.purpose]), [['source-scope', CROSS_FREEZE_IMPACT_PURPOSE]])
    assert.equal(reused.reviewPassed, true)
    assert.equal(reused.inheritedReview, true)
    assert.deepEqual(reused.traces, original.traces)
    assert.ok(reused.crossFreezeAuthor?.version === 'code-behavior-identical-author-v1')
    assert.equal(reused.crossFreezeAuthor.inputs.testPathEvidence, 'repo-relative-v1')
    assert.deepEqual(reused.crossFreezeAuthor.inputs.sourceScopeRef, currentStages.get('cross-freeze-source-scope')?.resultRef)
    assert.equal(currentStages.has(impactKey), false)
    assert.deepEqual(stages(store.readAttempt(rejected.id)).get(impactKey + '-retry'), originalRejection)
    assert.deepEqual(store.listRecoverableResources(), [])
    return
  }
  if (unchangedTree) {
    assert.equal(active.input.id === old.input.id, sameCommitPolicy)
    assert.equal(currentInput.immutableTree, oldInput.immutableTree)
    assert.ok(currentAttempt.composedInput && oldAttempt.composedInput)
    assert.equal(currentAttempt.composedInput.tree, oldAttempt.composedInput.tree)
    if (sameCommitPolicy) {
      const locked = read<{ equivalenceOnly?: true; oldOperationId: string }>(store.readOperation(active.id).crossFreezeBinding!.ref)
      assert.equal(locked.equivalenceOnly, true)
      assert.equal(locked.oldOperationId, old.id)
    } else {
      assert.deepEqual(active.planBlob, old.planBlob)
      assert.deepEqual(currentStages.get('partition-plan')?.resultRef, oldStages.get('partition-plan')?.resultRef)
    }

    const analysisKey = 'partition:' + unaffected + ':analysis'
    const whole = read<CodeBehaviorAnalysis>(currentStages.get('analysis')!.resultRef)
    const accepted = whole.partitionEvidence?.find(item => item.partitionId === unaffected)
    assert.ok(accepted?.analysis.reviewPassed)
    assert.deepEqual(accepted.analysis.changes, original.changes)

    const authorDraft = oldContinuation.drafts.code_behavior_analyze
    const reviewDraft = oldContinuation.drafts.code_behavior_review
    assert.ok(authorDraft && reviewDraft && oldContinuation.reviewResult)
    const reviewRequest = read<ElaborationSessionRequest>(oldContinuation.reviewResult.requestRef)
    const reviewContext = readCodeBehaviorContext(reviewRequest, commonDir)
    const requiredPaths = reviewContext.requiredCheckedPaths ?? reviewContext.task.requiredChangedPaths
    assert.deepEqual(accepted.changedPaths, requiredPaths)
    assert.deepEqual(JSON.parse(readStageDraft(commonDir, reviewDraft, reviewDraft)), {
      inputDigest: original.inputDigest, analysisDigest: reviewContext.pendingAnalysis!.analysisDigest,
      verdict: 'accept', checkedPaths: requiredPaths, checkedChangeIds: original.changes.map(change => change.id), findings: [],
    })
    assert.deepEqual(JSON.parse(readStageDraft(commonDir, authorDraft, authorDraft)).changes,
      original.changes.map(({ id: _id, ...change }) => change))
    assert.deepEqual(read<CodeBehaviorAnalysis>(oldStages.get(analysisKey)!.resultRef), original)

    assert.deepEqual(currentCalls.filter(call => call.owner === unaffected).map(call => call.purpose), newReviewRule ? ['code_behavior_review'] : [],
      '局部 Git 输入不变时只核已变化的审查规则')
    assert.deepEqual(currentAttempt.dispatchPlans.filter(dispatch => dispatch.key.includes(`:partition:${unaffected}:`)).map(dispatch => dispatch.purpose), newReviewRule ? ['code_behavior_review'] : [])
    assert.equal(currentStages.has(impactKey), false)
    assert.deepEqual(accepted.analysis.traces[0], original.traces[0])
    if (newReviewRule) assert.notEqual(accepted.analysis.traces[1].sessionId, original.traces[1].sessionId)
    else assert.deepEqual(accepted.analysis.traces[1], original.traces[1])
    assert.equal(accepted.analysis.inheritedReview, newReviewRule ? undefined : true)
    assert.equal(accepted.analysis.crossFreezeAuthor?.version, 'code-behavior-identical-author-v1')
    assert.deepEqual(accepted.analysis.crossFreezeAuthor?.oldResultRef, oldStages.get(analysisKey)!.resultRef)
    assert.deepEqual(currentCalls.map(({ owner, purpose }) => ({ owner, purpose })), newReviewRule ? [affected, unaffected].sort().map(owner => ({ owner, purpose: 'code_behavior_review' })) : scopedOracle ? [
      { owner: affected, purpose: 'code_behavior_analyze' }, { owner: affected, purpose: 'code_behavior_review' },
    ] : [])
  } else if (canonicalCheckout) {
    const reusedCalls = currentCalls.filter(call => call.owner === unaffected)
    assert.deepEqual(reusedCalls.map(call => call.purpose), [
      ...(retryImpactFormat ? [CROSS_FREEZE_IMPACT_PURPOSE] : []), CROSS_FREEZE_IMPACT_PURPOSE, 'code_behavior_review',
    ])
    assert.deepEqual(currentCalls.filter(call => call.owner === affected).map(call => call.purpose), [CROSS_FREEZE_IMPACT_PURPOSE, 'code_behavior_analyze', 'code_behavior_review'])
    const locked = store.readOperation(originalCurrent.id).crossFreezeBinding
    assert.ok(locked)
    const binding = read<{ canonicalBranch: string; oldOperationId: string }>(locked.ref)
    assert.equal(binding.canonicalBranch, `refs/heads/${mainBranch}`)
    assert.equal(binding.oldOperationId, carrier.id)
    const originalDraft = oldContinuation.drafts.code_behavior_analyze
    assert.ok(originalDraft)
    const reused = read<CodeBehaviorAnalysis>(currentStages.get('partition:' + unaffected + ':analysis')!.resultRef)
    const impactStage = currentStages.get(impactKey)!
    const newImpact = read<{ evidence: CrossFreezeImpactEvidence }>(impactStage.resultRef).evidence
    assert.deepEqual(reused.traces[0], original.traces[0])
    assert.equal(reused.traces[1].inputDigest, reused.inputDigest)
    assert.notEqual(reused.inputDigest, original.inputDigest)
    assert.notEqual(reused.traces[1].sessionId, original.traces[1].sessionId)
    assert.notEqual(reused.traces[1].sessionId, newImpact.trace.sessionId)
    assert.equal(reused.crossFreezeAuthor?.oldOperationId, old.id)
    assert.equal(newImpact.binding.prior.operationId, old.id)
    assert.equal(newImpact.binding.current.operationId, active.id)
    assert.equal(reused.crossFreezeAuthor?.oldAttemptId, oldAttempt.id)
    assert.equal(reused.crossFreezeAuthor?.oldInputDigest, original.inputDigest)
    assert.ok(reused.crossFreezeAuthor?.version === 'code-behavior-cross-freeze-author-v1')
    assert.deepEqual(reused.crossFreezeAuthor.impactReviewRef, impactStage.resultRef)
    assert.deepEqual(impactWrites.filter(stage => stage === impactKey), [impactKey], '冷重启必须直接读取已认证的影响复核')
    assert.equal(impactStage.readSetDigest, second.operation.readSetDigest)
    assert.equal(newImpact.verdict, 'reuse')
    assert.deepEqual(newImpact.output.paths.map(path => path.path), [importSource, importTest])
    assert.equal(readEvidence(commonDir, newImpact.binding.prior.resultRef).toString('utf8'), readStageDraft(commonDir, originalDraft, originalDraft))
    assert.equal(newImpact.binding.prior.approvalRef?.sha256, oldStages.get('partition:' + unaffected + ':analysis')!.resultRef.sha256)
    if (retryImpactFormat) {
      const [rejected] = attempts
      assert.equal(rejected.failure?.kind, 'repairable')
      assert.equal(rejected.failure?.code, 'cross_freeze_impact_review_retry')
      assert.equal(rejected.composedInput?.sourceInputId, currentInput.id)
      assert.deepEqual(currentAttempt.composedInput, rejected.composedInput)
      assert.deepEqual(second.operation.input, active.input)
      assert.equal(second.operation.retryOf, formalImpactRetry ? originalCurrent.id : undefined)
      assert.equal(stages(rejected).has(impactKey), false)
      assert.deepEqual(currentAttempt.dispatchPlans.map(dispatch => dispatch.purpose), [CROSS_FREEZE_IMPACT_PURPOSE, 'code_behavior_review'])
      const brotherStage = 'partition:' + affected + ':analysis'
      assert.deepEqual(currentStages.get(brotherStage)?.resultRef, stages(rejected).get(brotherStage)?.resultRef)
      const [rejectedCall, approvedCall] = reusedCalls
      assert.notEqual(rejectedCall.sessionId, approvedCall.sessionId)
      const failedDispatch = rejected.dispatchPlans.find(dispatch => dispatch.session?.sessionId === rejectedCall.sessionId)!
      const failedResource = store.findResource(rejected.id, failedDispatch.key)!
      const checkpoint = read<NativeRunCheckpoint>(failedResource.checkpointRef)
      assert.equal(failedResource.phase, 'removed')
      assert.equal(checkpoint.status, 'completed')
      assert.deepEqual((checkpoint.result?.output as CrossFreezeImpactOutput).paths.map(item => item.path), [importSource, importSource])
      const draft = Buffer.from(readStageDraft(commonDir, originalDraft, originalDraft))
      assert.deepEqual(impactMaterials.get(rejectedCall.sessionId), draft)
      assert.deepEqual(impactMaterials.get(approvedCall.sessionId), draft)
    }
  } else {
    assert.deepEqual(currentCalls.map(call => call.purpose), [
      'code_behavior_analyze', 'code_behavior_review', 'code_behavior_analyze', 'code_behavior_review',
    ], '未配置的分支应按正常 P0 路径运行，不能派发跨冻结影响复核')
    assert.equal(first.operation.crossFreezeBinding, undefined)
    assert.equal(second.operation.crossFreezeBinding, undefined)
    assert.equal(currentStages.has(impactKey), false)
    assert.deepEqual(impactWrites, [])
    const local = read<CodeBehaviorAnalysis>(currentStages.get('partition:' + unaffected + ':analysis')!.resultRef)
    assert.equal(local.crossFreezeAuthor, undefined)
    assert.equal(local.reviewPassed, true)
    assert.notEqual(local.traces[0].sessionId, original.traces[0].sessionId)
  }
  if (!unchangedTree) assert.equal(read<CodeBehaviorAnalysis>(currentStages.get('partition:' + affected + ':analysis')!.resultRef).crossFreezeAuthor, undefined)
  if (hideCurrentReview) {
    const whole = currentStages.get('analysis')!
    const local = read<CodeBehaviorAnalysis>(currentStages.get('partition:' + unaffected + ':analysis')!.resultRef)
    const reviewAttempt = unchangedTree ? oldAttempt : currentAttempt
    const currentReview = reviewAttempt.dispatchPlans.find(dispatch => dispatch.purpose === 'code_behavior_review' && dispatch.session?.sessionId === local.traces[1].sessionId)
    assert.ok(currentReview)
    const resource = store.findResource(reviewAttempt.id, currentReview.key)
    assert.equal(resource?.phase, 'removed')
    reopen()
    const findResource = store.findResource.bind(store)
    const reserveDispatch = store.reserveDispatch.bind(store)
    const attempted: string[] = []
    store.findResource = (attemptId, key) => attemptId === reviewAttempt.id && key === currentReview.key ? null : findResource(attemptId, key)
    store.reserveDispatch = (_fence, dispatch) => {
      attempted.push(dispatch.purpose)
      throw new SyncStoreError('SYNC_FENCE_EXPIRED', '测试在试图新增 Native 派发处停止')
    }
    try {
      const cold = await runSyncOperation(store, active.id, options)
      assert.deepEqual(attempted, [], '独审原件缺席时，冷恢复不能进入 P1 或重派 P0')
      assert.equal(cold.failure?.code, 'cross_freeze_approval_binding', JSON.stringify(cold.failure))
      assert.equal(cold.operation.callsUsed, second.operation.callsUsed)
      const recovered = store.readAttempt(currentAttempt.id)
      assert.deepEqual(recovered.dispatchPlans, currentAttempt.dispatchPlans)
      assert.deepEqual(stages(recovered).get('analysis'), whole)
      assert.deepEqual(stages(recovered).get(impactKey), currentStages.get(impactKey))
    } finally {
      store.findResource = findResource
      store.reserveDispatch = reserveDispatch
    }
    assert.deepEqual(store.findResource(reviewAttempt.id, currentReview.key), resource)
  }
  if (challengeApproval) {
    const paused = second.operation
    assert.equal(store.listRecoverableResources().length, 0)
    const analysisKey = 'partition:' + unaffected + ':analysis'
    const analysisRef = currentStages.get(analysisKey)!.resultRef
    const originalLocal = read<CodeBehaviorAnalysis>(analysisRef)
    assert.ok(originalLocal.crossFreezeAuthor)
    const request = { operationId: paused.id, expectedRevision: paused.revision, inputId: paused.input.id, partitionId: unaffected,
      requestId: 'challenge-reused-p0', analysisRef, diagnostic: '请用冻结的导出测试独立检查原来批准的分类。',
      evidencePaths: ['tests/export.test.mjs'] }
    const challenge = await prepareP0ReviewChallenge(store, paused, plan, request)
    const diagnosticRef = writeEvidence(commonDir, p0ReviewDiagnosticEvidence(request))
    assert.deepEqual(challenge.diagnosticRef, diagnosticRef)
    const accepted = store.authorizeP0ReviewChallenge(paused.id, challenge)
    assert.equal(accepted.challenge.origin.attemptId, currentAttempt.id)
    assert.equal(accepted.operation.phase, 'paused')
    assert.equal(accepted.operation.callsUsed, paused.callsUsed)
    assert.equal(readCurrentSyncAnalysis(store, accepted.operation), null)
    assert.deepEqual(store.readAttempt(currentAttempt.id), currentAttempt)

    reopen()
    assert.equal(store.requestControl(paused.id, 'run').phase, 'queued')
    pauseAfterWhole = false
    const resumed = await runUntilP0()
    assert.equal(resumed.failure?.message, boundary, JSON.stringify(resumed.failure))
    assert.equal(resumed.operation.callsUsed, paused.callsUsed + 1)
    assert.deepEqual(resumed.operation.input, paused.input)
    const resumedAttempts = store.listAttempts(paused.id)
    assert.equal(resumedAttempts.length, 2)
    const reviewAttempt = resumedAttempts[1], reviewStages = stages(reviewAttempt)
    assert.deepEqual(reviewAttempt.dispatchPlans.map(dispatch => dispatch.purpose), ['code_behavior_review'])
    const continued = read<CodeBehaviorAnalysis>(reviewStages.get(analysisKey)!.resultRef)
    assert.deepEqual(continued.crossFreezeAuthor, originalLocal.crossFreezeAuthor)
    assert.deepEqual(continued.traces[0], originalLocal.traces[0])
    assert.notEqual(continued.traces[1].sessionId, originalLocal.traces[1].sessionId)
    assert.deepEqual(continued.reviewDiagnosticRef, diagnosticRef)
    const continuation = read<CodeBehaviorContinuation>(reviewStages.get(analysisKey + ':continuation')!.resultRef)
    const review = read<ElaborationSessionRequest>(continuation.reviewResult!.requestRef)
    const context = readCodeBehaviorContext(review, commonDir)
    assert.equal(context.pendingAnalysis?.analysisDigest, challenge.origin.analysisDigest)
    assert.deepEqual(context.operatorReviewDiagnostic, { ref: diagnosticRef, text: request.diagnostic, evidencePaths: request.evidencePaths })
  }
  assert.deepEqual(store.readOperation(old.id), before.operation)
  assert.deepEqual(store.listAttempts(old.id), before.attempts)
  for (const attempt of [oldAttempt, ...store.listAttempts(active.id)]) {
    const resources = store.listResources(attempt.id)
    assert.equal(resources.length, attempt.dispatchPlans.length)
    for (const resource of resources) {
      assert.equal(resource.phase, 'removed')
      const checkpoint = read<NativeRunCheckpoint>(resource.checkpointRef)
      assert.equal(checkpoint.status, 'completed')
      assert.ok(checkpoint.result?.worktree)
      assert.ok(readRecord(checkpoint.expectedSessionId)?.archived)
      assert.equal(existsSync(checkpoint.result.worktree.worktreePath), false)
    }
  }
  assert.equal(git(root, 'rev-parse', 'HEAD'), currentInput.headCommit)
  assert.equal(git(root, 'status', '--porcelain'), '')
  if ('retainedAuthor' in scenario) {
    const middle = active
    const middleLocal = read<CodeBehaviorAnalysis>(currentStages.get(carriedKey)!.resultRef)
    const middleImpact = currentStages.get(impactKey)
    assert.equal(middleLocal.crossFreezeAuthor?.version, scenario.retainedAuthor === 'impact'
      ? 'code-behavior-cross-freeze-author-v1' : 'code-behavior-identical-author-v1')
    testDeltaAfter = currentInput
    write(importTest, readFileSync(join(root, importTest), 'utf8') + 'test("import-instance-oracle", () => assert.ok(new ImportService() instanceof ImportService))\n')
    if (scopedTestDelta) write(verificationRegistry, registry(mixedDelta ? [importTest] : [importTest, `${importTest}::import-instance-oracle`]))
    if (mixedDelta) write(importSource, 'export class ImportService { name = "changed import production" }\n')
    commit('third freeze changes a business test and its verification selection')
    const finalInput = await captureInputSnapshot(root, { committed: true })
    assert.deepEqual(git(root, 'diff', '--name-only', currentInput.headCommit, finalInput.headCommit).split('\n'),
      [...(mixedDelta ? [importSource] : []), importTest, ...(scopedTestDelta ? [verificationRegistry] : [])])
    reopen()
    active = await admit(finalInput, 'third-initial')
    interruptAfterWhole = true
    const third = await runUntilP0()
    assert.equal(third.failure?.code, 'SYNC_FENCE_EXPIRED', JSON.stringify(third.failure))
    const [lastAttempt] = store.listAttempts(active.id)
    const lastStages = stages(lastAttempt)
    const lastCalls = calls.filter(call => call.freeze === active.id)
    assert.deepEqual(lastCalls.filter(call => call.owner === unaffected).map(call => call.purpose),
      scenario.retainedAuthor !== 'impact' ? [] : [CROSS_FREEZE_IMPACT_PURPOSE, 'code_behavior_review'])
    assert.deepEqual(lastCalls.filter(call => call.owner === affected).map(call => call.purpose),
      mixedDelta ? ['code_behavior_analyze', 'code_behavior_review'] : [CROSS_FREEZE_IMPACT_PURPOSE, 'code_behavior_analyze', 'code_behavior_review'])
    assert.equal(lastCalls.filter(call => call.owner === 'source-scope').length, mixedDelta ? 1 : 0)
    const whole = read<CodeBehaviorAnalysis>(lastStages.get('analysis')!.resultRef)
    const retained = whole.partitionEvidence?.find(item => item.partitionId === unaffected)?.analysis
    assert.ok(retained?.reviewPassed)
    assert.deepEqual(retained.traces[0], original.traces[0])
    assert.ok(retained.crossFreezeAuthor)
    assert.equal(retained.crossFreezeAuthor.oldOperationId, middle.id)
    assert.equal(retained.crossFreezeAuthor.oldAttemptId, currentAttempt.id)
    assert.deepEqual(retained.crossFreezeAuthor.oldResultRef, currentStages.get(carriedKey)!.resultRef)
    assert.equal(retained.crossFreezeAuthor.oldInputId, oldInput.id)
    assert.equal(retained.crossFreezeAuthor.oldInputDigest, original.inputDigest)
    if (scenario.retainedAuthor !== 'impact') {
      assert.equal(retained.inheritedReview, true)
      assert.deepEqual(retained.traces[1], middleLocal.traces[1])
      assert.equal(retained.crossFreezeAuthor.version, 'code-behavior-identical-author-v1')
      assert.deepEqual(retained.crossFreezeAuthor.inputs.omittedTestPaths, [importTest, verificationRegistry])
      if (mixedDelta) {
        assert.deepEqual(retained.crossFreezeAuthor.inputs.omittedSourcePaths, [importSource])
        assert.deepEqual(retained.crossFreezeAuthor.inputs.sourceScopeRef, lastStages.get('cross-freeze-source-scope')?.resultRef)
      }
      assert.equal(lastStages.has(impactKey), false)
    } else {
      assert.equal(retained.inheritedReview, undefined)
      assert.equal(retained.traces[1].inputDigest, retained.inputDigest)
      assert.notEqual(retained.traces[1].sessionId, middleLocal.traces[1].sessionId)
      assert.equal(retained.crossFreezeAuthor.version, 'code-behavior-cross-freeze-author-v1')
      assert.deepEqual(retained.crossFreezeAuthor.impactReviewRef, lastStages.get(impactKey)!.resultRef)
      const impact = read<{ evidence: CrossFreezeImpactEvidence }>(retained.crossFreezeAuthor.impactReviewRef).evidence
      assert.equal(impact.binding.prior.operationId, middle.id)
      assert.equal(impact.binding.prior.attemptId, currentAttempt.id)
      assert.equal(impact.binding.prior.inputId, currentInput.id)
      assert.deepEqual(impact.binding.prior.approvalRef, currentStages.get(carriedKey)!.resultRef)
      assert.deepEqual(impact.binding.prior.author, original.traces[0])
      assert.deepEqual(impact.binding.prior.reviewer, middleLocal.traces[1])
      assert.notEqual(retained.traces[1].sessionId, impact.trace.sessionId)
      assert.equal(impact.output.history.previousCommit, currentInput.headCommit)
      assert.equal(impact.output.history.currentCommit, finalInput.headCommit)
      assert.equal(impact.verdict, 'reuse')
      const originalDraft = oldContinuation.drafts.code_behavior_analyze!
      assert.deepEqual(impactMaterials.get(impact.trace.sessionId), Buffer.from(readStageDraft(commonDir, originalDraft, originalDraft)))
    }

    reopen()
    interruptBeforeP1 = true
    const replay = await runUntilP0()
    assert.equal(replay.failure?.code, 'SYNC_FENCE_EXPIRED', JSON.stringify(replay.failure))
    assert.match(replay.failure?.message ?? '', /测试在冷验 P0 全图通过后停止$/)
    assert.equal(replay.operation.callsUsed, third.operation.callsUsed)
    assert.deepEqual(calls.filter(call => call.freeze === active.id), lastCalls)

    reopen()
    const findResource = store.findResource.bind(store)
    const reserveDispatch = store.reserveDispatch.bind(store)
    const scopeCall = lastCalls.find(call => call.owner === 'source-scope')
    const scopeDispatch = scopeCall && lastAttempt.dispatchPlans.find(dispatch => dispatch.session?.sessionId === scopeCall.sessionId
      && dispatch.purpose === CROSS_FREEZE_IMPACT_PURPOSE)
    const requiredProof = middleImpact
      ? { attemptId: currentAttempt.id, key: read<{ evidence: CrossFreezeImpactEvidence }>(middleImpact.resultRef).evidence.requestKey }
      : scopeDispatch ? { attemptId: lastAttempt.id, key: scopeDispatch.key }
        : { attemptId: oldAttempt.id, key: oldAttempt.dispatchPlans.find(dispatch => dispatch.session?.sessionId === original.traces[0].sessionId)!.key }
    const resource = findResource(requiredProof.attemptId, requiredProof.key)
    assert.ok(resource)
    assert.equal(resource.phase, 'removed')
    const checkpoint = read<NativeRunCheckpoint>(resource.checkpointRef)
    assert.ok(checkpoint.result)
    const invalidResource = middleImpact || scopeDispatch ? null : {
      ...resource,
      checkpointRef: writeEvidence(commonDir, { ...checkpoint, result: { ...checkpoint.result, threadId: 'foreign-author-thread' } }),
    }
    store.findResource = (attemptId, key) => attemptId === requiredProof.attemptId && key === requiredProof.key ? invalidResource : findResource(attemptId, key)
    const attempted: string[] = []
    store.reserveDispatch = (_fence, dispatch) => {
      attempted.push(dispatch.purpose)
      throw new SyncStoreError('SYNC_FENCE_EXPIRED', '测试在试图新增 Native 派发处停止')
    }
    try {
      const cold = await runSyncOperation(store, active.id, options)
      assert.deepEqual(attempted, [])
      assert.equal(cold.failure?.code, middleImpact || scopeDispatch ? 'cross_freeze_native_binding' : 'cross_freeze_approval_binding', JSON.stringify(cold.failure))
      assert.equal(cold.operation.callsUsed, third.operation.callsUsed)
      assert.deepEqual(store.readAttempt(lastAttempt.id).dispatchPlans, lastAttempt.dispatchPlans)
      assert.deepEqual(stages(store.readAttempt(lastAttempt.id)).get('analysis'), lastStages.get('analysis'))
    } finally {
      store.findResource = findResource
      store.reserveDispatch = reserveDispatch
    }
    assert.deepEqual(store.findResource(requiredProof.attemptId, requiredProof.key), resource)
    assert.deepEqual(stages(store.readAttempt(currentAttempt.id)).get(carriedKey), currentStages.get(carriedKey))
    assert.deepEqual(stages(store.readAttempt(currentAttempt.id)).get(impactKey), middleImpact)
    assert.deepEqual(store.listRecoverableResources(), [])
    assert.equal(git(root, 'status', '--porcelain'), '')
  } else if (unchangedTree && !hideCurrentReview && !sameCommitPolicy) {
    const previous = active
    git(root, 'commit', '--allow-empty', '-qm', 'third committed initial with identical visible Git tree')
    const finalInput = await captureInputSnapshot(root, { committed: true })
    reopen()
    active = await admit(finalInput, 'third-initial')
    const third = await runUntilP0()
    assert.equal(third.failure?.message, boundary, JSON.stringify(third.failure))
    assert.equal(third.operation.callsUsed, 0)
    assert.deepEqual(calls.filter(call => call.freeze === active.id), [])
    const analysisKey = 'partition:' + unaffected + ':analysis'
    const [latest] = store.listAttempts(active.id)
    const carried = read<CodeBehaviorAnalysis>(stages(latest).get(analysisKey)!.resultRef)
    assert.equal(carried.inheritedReview, true)
    const earlier = read<CodeBehaviorAnalysis>(currentStages.get(analysisKey)!.resultRef)
    assert.deepEqual(carried.traces, earlier.traces)
    assert.equal(carried.crossFreezeAuthor?.oldOperationId, previous.id)
    assert.deepEqual(carried.crossFreezeAuthor?.oldResultRef, currentStages.get(analysisKey)!.resultRef)
  }
})
