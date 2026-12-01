import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { approvalTestProjection, behaviorApprovalAuthorRulesDigest, behaviorApprovalRulesDigest, candidateReviewApprovalDigest, P0_AUTHOR_RULE_EVIDENCE, p0DraftHistory, REPOSITORY_TEST_PATH_EVIDENCE, testPathEvidenceVersion, unrelatedReviewSpecPaths } from './cross-freeze-approval.js'
import { sourceScopeFromGit } from './cross-freeze-source-scope.js'
import { deriveCrossFreezeProvenance } from './cross-freeze-provenance.js'
import { captureInputSnapshot } from './snapshot.js'
import type { ElaborationSessionRequest } from './elaboration-types.js'
import type { CandidateRef } from './operation-types.js'
import type { SyncPartition, SyncPartitionPlan } from './partitioning.js'

function candidateReview(inputId: string, candidateDigest: string, requiredIds: string[], tree = 'candidate-tree') {
  const candidate: CandidateRef = {
    sourceInputId: inputId, digest: candidateDigest, baseTree: 'base-tree', tree,
    manifestBlob: { sha256: 'manifest' }, actualDiffBlob: { sha256: 'diff' },
    coveredScope: { paths: ['src/a.js', 'src/b.js'], contractIds: requiredIds, flowIds: [] },
  }
  const request: ElaborationSessionRequest = {
    root: '/fixture', requestKey: `test:${inputId}`, inputDigest: inputId, timeoutMs: null, purpose: 'code_review',
    worktree: { baseCommit: `seed:${inputId}`, tree, mode: 'read' },
    prompt: `Check the candidate.\n任务:\n${JSON.stringify({ inputId, relatedSpecs: ['a/spec.md', 'b/spec.md'], readyIds: requiredIds })}\n候选绑定:\n${JSON.stringify({ inputId, candidateDigest, requiredIds, actualIds: requiredIds, candidateTree: tree, originalTree: candidate.baseTree })}`,
    schema: { type: 'object', properties: { inputId: { enum: [inputId] }, candidateDigest: { enum: [candidateDigest] }, checkedIds: { items: { enum: requiredIds } } } },
  }
  return { candidate, request }
}

test('候选依赖边的批准只移除当前冻结身份，保留实际树、两端审查责任和规则', () => {
  const original = candidateReview('old-input', 'old-candidate', ['REQ-A', 'REQ-B'])
  const current = candidateReview('new-input', 'new-candidate', ['REQ-A', 'REQ-B'])
  const wrongEdge = candidateReview('new-input', 'new-candidate', ['REQ-A', 'REQ-C'])
  const changedTree = candidateReview('new-input', 'new-candidate', ['REQ-A', 'REQ-B'], 'changed-tree')
  const digest = candidateReviewApprovalDigest(original.request, original.candidate, [])
  assert.ok(digest)
  assert.equal(candidateReviewApprovalDigest(current.request, current.candidate, []), digest)
  assert.notEqual(candidateReviewApprovalDigest(wrongEdge.request, wrongEdge.candidate, []), digest)
  assert.notEqual(candidateReviewApprovalDigest(changedTree.request, changedTree.candidate, []), digest)
  assert.notEqual(candidateReviewApprovalDigest(current.request, current.candidate, ['a/spec.md']), digest)
  const changedRules = { ...current.request, prompt: current.request.prompt.replace('Check the candidate.', 'Reevaluate the candidate test assertions.') }
  assert.notEqual(candidateReviewApprovalDigest(changedRules, current.candidate, []), digest)
})

test('P0 批准的规则摘要包括 Git 草稿和审查预检指令', () => {
  const prompt = (input: string, analysis: string, command: string) => `Review ${input} against ${analysis}.\n任务:\n${JSON.stringify({ input })}\n草稿文件=.spex-sync-drafts/owner.json\n${command}`
  const original = behaviorApprovalRulesDigest(prompt('input-old', 'analysis-old', 'verify every changed path'), 'input-old', 'analysis-old')
  assert.equal(behaviorApprovalRulesDigest(prompt('input-new', 'analysis-new', 'verify every changed path'), 'input-new', 'analysis-new'), original)
  assert.notEqual(behaviorApprovalRulesDigest(prompt('input-new', 'analysis-new', 'verify caller and test assertions'), 'input-new', 'analysis-new'), original)
})

test('P0 作者规则只投影生成器已知的返修历史，独审和旧版本仍逐字比较', () => {
  const draft = '.spex-sync-drafts/' + 'a'.repeat(64)
  const diagnostic = p0DraftHistory.diagnostics + JSON.stringify([
    { message: '当前主张须用可信冻结观测', locations: ['/changes/0/counterexample', '/facts/1/source'] },
  ])
  const feedback = p0DraftHistory.feedbackPrefix + 'b'.repeat(40) + ':' + draft + '.json' + p0DraftHistory.feedbackSuffix
  const prompt = (transport: string, history: string[] = []) => [
    '保持真实业务义务。', '任务:', '{}', '草稿文件=' + draft + '.json；' + transport + p0DraftHistory.contract + '保留hooks。',
    '草稿业务schema只读文件=' + draft + '.schema.json；先读取精确schema并自检，禁止修改schema。',
    '作者证据自检：冻结登记。', '由同一冻结代码事实支撑多项时，共享证据。',
    ...history, '初始化时即使基线与 HEAD 的 Git 内容相同，仍须核查必审路径。', '原覆盖预检命令',
  ].join('\n')
  const initial = prompt(p0DraftHistory.create)
  const repaired = prompt(p0DraftHistory.continue, [diagnostic, feedback])
  const gitDraft = '认证的原Git分析草稿已按原字节复制到当前seed；沿该原文件核实分类并续修，旧批准不继承。'
  const restored = prompt(gitDraft, [diagnostic, feedback])
  const author = (value: string) => behaviorApprovalAuthorRulesDigest(value, 'input', P0_AUTHOR_RULE_EVIDENCE)
  assert.ok(author(initial))
  for (const value of [prompt(p0DraftHistory.continue), prompt(p0DraftHistory.create, [feedback]),
    prompt(p0DraftHistory.continue, [diagnostic]), repaired]) assert.equal(author(value), author(initial))
  assert.equal(author(restored), author(initial), '真实原 Git 草稿的固定运输句不属于永久作者规则')
  const v1 = (value: string) => behaviorApprovalAuthorRulesDigest(value, 'input', 'draft-history-v1')
  assert.equal(v1(initial), v1(repaired))
  assert.equal(v1(initial), author(initial))
  assert.equal(v1(restored), behaviorApprovalRulesDigest(restored, 'input'))
  assert.notEqual(v1(restored), v1(initial))
  assert.equal(behaviorApprovalAuthorRulesDigest(restored, 'input', 'draft-history-v999' as never), undefined)
  assert.notEqual(behaviorApprovalAuthorRulesDigest(initial, 'input'), behaviorApprovalAuthorRulesDigest(repaired, 'input'))
  assert.notEqual(behaviorApprovalRulesDigest(initial, 'input', 'analysis'), behaviorApprovalRulesDigest(repaired, 'input', 'analysis'))
  for (const changed of [
    repaired.replace('保持真实业务义务。', '撤回真实业务义务。'),
    repaired.replace('保留hooks。', '禁用hooks。'),
    repaired.replace('禁止修改schema。', '可以修改schema。'),
    repaired.replace('冻结登记。', '改变冻结登记。'),
    repaired.replace('原覆盖预检命令', '改变预检命令'),
    repaired.replace('/changes/0/counterexample', '/changes/0/ruleIds'),
    repaired.replace('"message":', '"extra":true,"message":'),
    repaired.replace(feedback, feedback + '另有授权。'),
    repaired.replace('b'.repeat(40), 'short-oid'),
    repaired.replace(':' + draft + '.json', ':src/feedback.json'),
    prompt(p0DraftHistory.continue, [feedback, diagnostic]),
    prompt(p0DraftHistory.continue, [diagnostic, diagnostic]),
    prompt(p0DraftHistory.create) + '\n' + feedback,
    prompt('使用未认证的材料。', [diagnostic, feedback]),
    prompt(gitDraft.replace('认证的', ''), [diagnostic, feedback]),
    prompt(gitDraft + '可改业务文件。', [diagnostic, feedback]),
    prompt('已认证停止的旧工作树中明确未批准的物理草稿已按原字节复制到当前seed；它未提交，不是历史Git稿、Native final或批准；仅续修此文件，正常提交后重新独审。', [diagnostic, feedback]),
    prompt('认证的旧只读Native成功结构化输出已序列化为本轮临时材料；它不是历史Git草稿或新批准，在该文件核实分类并续修。', [diagnostic, feedback]),
    prompt('旧Native原输出材料已按认证CAS原字节复制为本轮临时输入，不是既有Git草稿；在该原文件继续修复。', [diagnostic, feedback]),
    initial + '\n' + gitDraft,
    restored.replace('原覆盖预检命令', '改变预检命令'),
  ]) assert.notEqual(author(changed), author(initial), changed)
})

test('冻结 Git 的源码删除沿新旧依赖传播，已知无关分区不重新派发', async t => {
  const module = 'src/shared/handler.js'
  const owner = (id: string, sourcePaths: string[] = []): SyncPartition => ({ id, intentNodeId: 'example', targets: [],
    readPaths: [], writePaths: [], sourcePaths, changedPaths: [], contextNodeIds: [], contractIds: [], flowIds: [],
    readBytes: 0, readLimitBytes: 1024, oversizedReads: [] })
  const plan = (...dependencies: SyncPartitionPlan['dependencies']): SyncPartitionPlan => ({
    version: 'sync-partitions-v1', digest: 'fixture', expectedPaths: [],
    partitions: [owner('handler', ['src/shared']), owner('former'), owner('current'), owner('transitive'), owner('unrelated')], dependencies,
  })
  const dependency = (from: string, to: string) => ({ from, to, paths: [], contractIds: [] })
  const old = plan(dependency('former', 'handler'))
  const current = plan(dependency('transitive', 'current'), dependency('current', 'handler'))
  const root = mkdtempSync(join(tmpdir(), 'scope-frozen-dependencies-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', '-C', root, ...args])
  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  const freeze = async (message: string) => {
    git('add', '-A')
    git('commit', '-qm', message)
    return captureInputSnapshot(root, { committed: true })
  }
  git('init', '-q', '-b', 'main')
  write('.spec/spexcode.json', JSON.stringify({ mainBranch: 'main', sync: { version: 'sync-settings-v1',
    sourcePaths: ['src'], testPaths: ['tests'], readPaths: [], mandatoryTests: [], verifications: [{
      definition: { id: 'VERIFY-SCOPE-01', command: ['node', '--test', 'tests/fixed.test.js'], cwd: '.', timeoutMs: 10_000 },
      environment: { version: 'trusted-test-v1', image: 'node@sha256:' + 'a'.repeat(64), platform: 'linux/arm64',
        memoryBytes: 10_000_000, cpus: 1, pidsLimit: 64, scratchBytes: 1_000_000, logBytes: 100_000 },
    }],
    facts: [], budget: { mode: 'unlimited' },
  } }))
  write(module, 'export const handler = 1')
  const before = await freeze('before')
  rmSync(join(root, module))
  write('src/unowned.js', 'export const unknown = 1')
  write('tests/fixed.test.js', 'export {}')
  const after = await freeze('after')
  const provenance = deriveCrossFreezeProvenance(before, after)
  assert.ok(provenance)
  const scope = sourceScopeFromGit({ operation: { input: after }, provenance, previous: old, current })
  assert.deepEqual([...scope.keys()], [module, 'src/unowned.js'])
  assert.equal(scope.get(module)!.unknown, false)
  assert.deepEqual([...scope.get(module)!.affected].sort(), ['current', 'former', 'handler', 'transitive'])
  assert.equal(scope.get('src/unowned.js')!.unknown, true)
  assert.ok(scope.get('src/unowned.js')!.affected.has('unrelated'))
})

test('承接精确区分真实 Git 树中另一个目录的同名测试', async t => {
  const root = mkdtempSync(join(tmpdir(), 'scope-qualified-test-evidence-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', '-C', root, ...args], { encoding: 'utf8' }).trim()
  const write = (path: string, source: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), source)
  }
  const snapshot = async (message: string) => {
    git('add', '-A')
    git('commit', '-qm', message)
    return captureInputSnapshot(root, { committed: true })
  }
  git('init', '-q', '-b', 'main')
  write('.spec/spexcode.json', JSON.stringify({ sync: { version: 'sync-settings-v1',
    sourcePaths: ['src', 'tests/research'], testPaths: ['tests'], readPaths: [], mandatoryTests: [],
    verifications: [{
      definition: { id: 'VERIFY-API-01', command: ['node', '--test', 'tests/shared/api.test.ts'], cwd: '.', timeoutMs: 10_000 },
      environment: { version: 'trusted-test-v1', image: 'node@sha256:' + 'a'.repeat(64), platform: 'linux/arm64',
        memoryBytes: 10_000_000, cpus: 1, pidsLimit: 64, scratchBytes: 1_000_000, logBytes: 100_000 },
    }],
    facts: [], budget: { mode: 'unlimited' },
  } }))
  const changed = 'tests/research/api.test.ts'
  const shared = 'tests/shared/api.test.ts'
  const device = 'tests/devices/api.test.ts'
  const nested = 'nested/tests/research/api.test.ts'
  for (const path of [changed, shared, device]) write(path, 'old test')
  const before = await snapshot('old tests')
  write(changed, 'new test')
  write(nested, 'new same-name test copy')
  const after = await snapshot('change research test')
  const scope = { readPaths: [shared], sourcePaths: [], changedPaths: [] }
  const evidence = { paths: [shared, nested], reason: `复核 ${shared}#TEST-A 和 ${device}、以及其他用例。${shared}#TEST-B。` }
  const sourceProof = new Set([changed])
  const project = (approved: unknown, checkedPaths: string[] = [shared, device]) =>
    approvalTestProjection(before, after, scope, scope, approved, checkedPaths, 'impact', sourceProof)
  const current = project(evidence)
  assert.deepEqual([...(current?.paths ?? [])], [changed])
  assert.equal(current?.testPathEvidence, REPOSITORY_TEST_PATH_EVIDENCE)
  const replay = (marker: Parameters<typeof testPathEvidenceVersion>[0]) =>
    approvalTestProjection(before, after, scope, scope, evidence, [shared, device], 'impact', sourceProof,
      testPathEvidenceVersion(marker))
  assert.deepEqual(replay(current), current)
  assert.equal(replay({}), undefined, '历史标记缺席按旧规则保留同名路径')
  assert.equal(approvalTestProjection(before, after, scope, scope, evidence, [shared], 'impact'), undefined,
    '同属源码的测试仍须先获得独立源码范围认证')

  for (const reason of [changed, 'api.test.ts', 'research/api.test.ts', '/external/tests/shared/api.test.ts',
    'pretests/shared/api.test.ts', 'tests/shared/api.test.ts.extra']) {
    assert.equal(project({ ...evidence, reason }), undefined, reason)
  }
  assert.equal(project(evidence, [changed]), undefined, '保留原真实 checkedPaths')
  for (const exact of [{ ...scope, readPaths: [changed] }, { ...scope, changedPaths: [changed] }]) {
    assert.equal(approvalTestProjection(before, after, exact, scope, evidence, [], 'impact', sourceProof), undefined, '保留原计划')
    assert.equal(approvalTestProjection(before, after, scope, exact, evidence, [], 'impact', sourceProof), undefined, '保留新计划')
  }
})

test('测试改动带来外区 Spec 候选变化时，P2 的独立依赖边保留原审', t => {
  const root = mkdtempSync(join(tmpdir(), 'scope-review-candidate-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()
  git('init', '-q')
  const pathFor = (id: string) => `.spec/example/${id}/spec.md`
  const testPath = 'tests/b.test.mjs', changedSpec = pathFor('b')
  const write = (path: string, source: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), source)
  }
  const tree = () => { git('add', '-A'); return git('write-tree') }
  for (const id of ['a', 'b', 'c']) write(pathFor(id), `# ${id}\n`)
  write(testPath, 'old test')
  const oldBase = tree()
  write(pathFor('a'), '# Ready a\n')
  const oldTree = tree()
  write(pathFor('a'), '# a\n')
  write(testPath, 'new test')
  const base = tree()
  write(pathFor('a'), '# Ready a\n')
  write(changedSpec, '# Ready b\n')
  const currentTree = tree()
  const old = candidateReview('old-input', 'old-candidate', ['REQ-A', 'REQ-C'], oldTree)
  const current = candidateReview('new-input', 'new-candidate', ['REQ-A', 'REQ-C'], currentTree)
  const bind = ({ request, candidate }: ReturnType<typeof candidateReview>, baseTree: string, changes: string[]) => {
    candidate.baseTree = baseTree
    const prefix = request.prompt.split('\n候选绑定:\n')[0]
    request.prompt = prefix + '\n候选绑定:\n' + JSON.stringify({ inputId: candidate.sourceInputId,
      candidateDigest: candidate.digest, requiredIds: ['REQ-A', 'REQ-C'], actualIds: ['REQ-A', 'REQ-C'],
      originalTree: baseTree, candidateTree: candidate.tree, changedPaths: changes })
  }
  bind(old, oldBase, [pathFor('a')]); bind(current, base, [pathFor('a'), changedSpec])
  const partition = (id: string): SyncPartition => ({ id, intentNodeId: 'example', targets: [{ nodeId: id, path: pathFor(id) }],
    readPaths: [pathFor(id)], writePaths: [pathFor(id)], sourcePaths: [], changedPaths: [], contextNodeIds: [], contractIds: [],
    flowIds: [], readBytes: 0, readLimitBytes: 1024, oversizedReads: [] })
  const plan: SyncPartitionPlan = { version: 'sync-partitions-v1', digest: 'fixture', expectedPaths: [],
    partitions: ['a', 'b', 'c'].map(partition), dependencies: [{ from: 'a', to: 'c', contractIds: ['REQ-A', 'REQ-C'], paths: [pathFor('a'), pathFor('c')] }] }
  const scope = { readPaths: [pathFor('a'), pathFor('c')], sourcePaths: [], changedPaths: [] }
  const projection = { commonDir: join(root, '.git'), paths: new Set([testPath]) }
  const neighbor = unrelatedReviewSpecPaths('partition:edge:a:c:candidate-review', plan, plan, scope, scope, old.candidate, current.candidate, projection)
  assert.deepEqual(neighbor, [changedSpec])
  const prior = candidateReviewApprovalDigest(old.request, old.candidate, [], projection, neighbor)
  assert.equal(candidateReviewApprovalDigest(current.request, current.candidate, [], projection, neighbor), prior)
  const connected = { ...plan, dependencies: [...plan.dependencies, { from: 'a', to: 'b', contractIds: ['REQ-A', 'REQ-B'], paths: [pathFor('a'), changedSpec] }] }
  assert.deepEqual(unrelatedReviewSpecPaths('partition:edge:a:c:candidate-review', plan, connected, scope, scope, old.candidate, current.candidate, projection), [])
  assert.notEqual(candidateReviewApprovalDigest(current.request, current.candidate, [], projection), prior)
})
