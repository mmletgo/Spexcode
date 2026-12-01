import { posix } from 'node:path'
import { parseRelation, relationClaimsPath } from '@spexcode/spec-core'
import { addedVerificationTargetPaths, parseFrontmatter } from '@spexcode/spec-core/contracts'
import { actualTreeDiff, isHostPrivatePath } from './candidate.js'
import { isUtf8Text } from './composition.js'
import { obligationPaths } from './prior-context.js'
import { coveredPath, frozenSyncTestRoles } from './settings.js'
import { contentHash, readObject, readTree, verifySnapshot } from './snapshot.js'
import type { CodeBehaviorAnalysis } from './writeback-types.js'
import type { CandidateRef, InputSnapshot } from './operation-types.js'
import type { ElaborationSessionRequest } from './elaboration-types.js'
import type { GenerationInput } from './generation-types.js'
import type { SyncPartition, SyncPartitionPlan } from './partitioning.js'

export const REPOSITORY_TEST_PATH_EVIDENCE = 'repo-relative-v1'
export type TestPathEvidenceVersion = 'basename-v1' | typeof REPOSITORY_TEST_PATH_EVIDENCE
export type TestPathEvidenceBinding = { testPathEvidence?: typeof REPOSITORY_TEST_PATH_EVIDENCE }
export type TestProjection = { commonDir: string; paths: ReadonlySet<string> } & TestPathEvidenceBinding

export function testPathEvidenceVersion(binding?: TestPathEvidenceBinding): TestPathEvidenceVersion {
  return binding ? binding.testPathEvidence ?? 'basename-v1' : REPOSITORY_TEST_PATH_EVIDENCE
}
export type TestDependencyScope = Pick<SyncPartition, 'readPaths' | 'sourcePaths' | 'changedPaths'>

export function generationTestScope(input: GenerationInput): TestDependencyScope {
  const obligations = input.contracts.flatMap(contract => contract.items.flatMap(item => item.kind === 'AC' ? [item.test.split('#')[0]] : []))
  return { readPaths: [...input.files.keys(), ...obligations],
    sourcePaths: [...input.allowedScope.paths, ...input.contracts.flatMap(contract => [...contract.code, ...contract.related].map(path => path.split('#')[0]))],
    changedPaths: [] }
}

export function approvalPartitionBasis({ readBytes, oversizedReads, ...owner }: SyncPartition, projection?: TestProjection): unknown {
  return projection ? { ...owner, oversizedReads: oversizedReads.filter(entry => !projection.paths.has(entry.path)) }
    : { ...owner, readBytes, oversizedReads }
}

export function unrelatedReviewSpecPaths(
  key: string, oldPlan: SyncPartitionPlan, plan: SyncPartitionPlan, oldScope: TestDependencyScope, scope: TestDependencyScope,
  oldCandidate: CandidateRef, candidate: CandidateRef, projection: TestProjection,
): string[] {
  const unit = key.slice('partition:'.length, -':candidate-review'.length)
  const endpoints = unit.startsWith('edge:') ? unit.split(':').slice(1) : [unit]
  const protectedOwners = new Set(endpoints)
  const protectedPaths = [...oldScope.readPaths, ...scope.readPaths, ...oldScope.sourcePaths, ...scope.sourcePaths]
  for (const basis of [oldPlan, plan]) {
    for (const edge of basis.dependencies) if (endpoints.includes(edge.from) || endpoints.includes(edge.to)) {
      protectedOwners.add(edge.from); protectedOwners.add(edge.to)
      protectedPaths.push(...edge.paths)
    }
    for (const owner of basis.partitions) if (endpoints.includes(owner.id)) protectedPaths.push(...owner.readPaths)
  }
  const { commonDir } = projection
  return actualTreeDiff(readTree(commonDir, oldCandidate.tree), readTree(commonDir, candidate.tree))
    .map(change => change.path).filter(path => {
      if (!path.startsWith('.spec/') || !path.endsWith('/spec.md') || coveredPath(path, protectedPaths)) return false
      const ownersOf = (basis: SyncPartitionPlan) => basis.partitions.filter(owner => owner.targets.some(target => target.path === path))
      const before = ownersOf(oldPlan), after = ownersOf(plan)
      return before.length === 1 && after.length === 1 && before[0].id === after[0].id && !protectedOwners.has(before[0].id)
    })
}

export function behaviorApprovalTreeDigest(tree: string, { commonDir, paths }: TestProjection): string {
  return contentHash(JSON.stringify(readTree(commonDir, tree)
    .filter(entry => !paths.has(entry.path)).map(({ path, mode, oid }) => [path, mode, oid])))
}

export function behaviorApprovalTaskDigest(task: Record<string, unknown>, projection?: TestProjection): string | undefined {
  const { inputId: _inputId, historicalRoles, ...meaning } = task
  if (!Array.isArray(historicalRoles) || historicalRoles.length === 0) return undefined
  const roles: Record<string, unknown>[] = []
  for (const value of historicalRoles) {
    if (!value || typeof value !== 'object') return undefined
    const { baseCommit, ...role } = value as Record<string, unknown>
    if (typeof baseCommit !== 'string' || typeof role.tree !== 'string' || typeof role.role !== 'string') return undefined
    roles.push(projection ? { ...role, tree: behaviorApprovalTreeDigest(role.tree, projection) } : role)
  }
  return contentHash(JSON.stringify({ ...meaning, historicalRoles: roles }))
}

function repositoryPathReferences(evidence: string, knownPaths: ReadonlySet<string>): ReadonlyMap<number, string> {
  const references = new Map<number, string>()
  // Index the basename position so a separate bare mention still keeps the test in scope.
  const pathToken = /(?:^|[\s"'`([{=,;，；、。！？：])([\p{L}\p{N}\p{M}_.@+-]+(?:\/[\p{L}\p{N}\p{M}_.@+-]+)+)(?=$|[\s"'`)\]},;:#!?，；、。！？：])/gu
  for (const match of evidence.matchAll(pathToken)) {
    const path = match[1]
    if (knownPaths.has(path)) references.set(match.index + match[0].length - posix.basename(path).length, path)
  }
  return references
}

function hasLocalEvidence(evidence: string, path: string, references: ReadonlyMap<number, string>): boolean {
  const basename = posix.basename(path)
  for (let index = evidence.indexOf(basename); index >= 0; index = evidence.indexOf(basename, index + 1)) {
    const qualified = references.get(index)
    if (qualified === undefined || qualified === path) return true
  }
  return false
}

export function approvalTestProjection(
  before: InputSnapshot, after: InputSnapshot, oldScope: TestDependencyScope, scope: TestDependencyScope, approved: unknown,
  reviewedPaths: readonly string[] = [], mode: 'equivalence' | 'impact' = 'equivalence',
  provenSourcePaths?: ReadonlySet<string>, pathEvidence: TestPathEvidenceVersion = REPOSITORY_TEST_PATH_EVIDENCE,
): TestProjection | undefined {
  const previous = verifySnapshot(before), current = verifySnapshot(after)
  const changes = actualTreeDiff(previous, current)
  if (!changes.length || changes.some(({ path }) => path.startsWith('.spec/') || isHostPrivatePath(path))) return undefined
  const roles = frozenSyncTestRoles(after)
  if (!roles) return undefined
  const mandatory = new Map<string, Set<string>>()
  for (const test of roles.mandatoryTests) {
    const ids = mandatory.get(test.testPath) ?? new Set<string>()
    ids.add(test.testId)
    mandatory.set(test.testPath, ids)
  }
  const { commonDir } = after.source
  const localPaths = new Set([...oldScope.readPaths, ...scope.readPaths])
  const ownedPaths = [...oldScope.sourcePaths, ...scope.sourcePaths, ...scope.changedPaths, ...oldScope.changedPaths]
  const evidence = JSON.stringify(approved) ?? ''
  const references = pathEvidence === REPOSITORY_TEST_PATH_EVIDENCE
    ? repositoryPathReferences(evidence, new Set([...previous, ...current].map(entry => entry.path))) : undefined
  const changedPaths = changes.map(({ path }) => path)
  const changed = new Set(changedPaths)
  const specClaims = new Set<string>()
  if (changedPaths.some(path => mandatory.has(path))) {
    for (const { path, mode, oid } of [...previous, ...current]) {
      if (!localPaths.has(path) || !path.startsWith('.spec/') || !path.endsWith('/spec.md') || mode === '120000') continue
      const source = readObject(commonDir, oid).toString('utf8')
      const { fm } = parseFrontmatter(source)
      for (const value of [fm.code, fm.related]) {
        const entries = typeof value === 'string' ? [value] : Array.isArray(value) ? value : []
        for (const entry of parseRelation(entries, 'related').entries) specClaims.add(entry.path)
      }
      for (const entry of obligationPaths(source, path, changedPaths, true)) specClaims.add(entry)
    }
  }
  const explicitlyBound = (path: string): boolean =>
    coveredPath(path, ownedPaths) || [...specClaims].some(claim => relationClaimsPath(claim, path))
  const localTest = (path: string): boolean =>
    localPaths.has(path) || explicitlyBound(path) || reviewedPaths.includes(path)
    || (references && coveredPath(path, roles.testPaths) ? hasLocalEvidence(evidence, path, references)
      : evidence.includes(path) || evidence.includes(posix.basename(path)))
  const paths = new Set(changes.filter(({ path, preMode, postMode }) => {
    if (preMode === '120000' || postMode === '120000') return false
    if (mode === 'impact') {
      // A literal Git pathspec also selects descendants when a file becomes a directory.
      for (let parent = posix.dirname(path); parent !== '.'; parent = posix.dirname(parent))
        if (changed.has(parent)) return false
    }
    if (coveredPath(path, roles.sourcePaths)) return provenSourcePaths?.has(path) === true && !localTest(path)
    const ids = mandatory.get(path)
    if (!ids) return coveredPath(path, roles.testPaths) && !localTest(path)
    if (explicitlyBound(path)) return false
    const oldEntry = previous.find(entry => entry.path === path), entry = current.find(item => item.path === path)
    if (!oldEntry || !entry || oldEntry.mode !== entry.mode) return false
    const oldText = readObject(commonDir, oldEntry.oid), newText = readObject(commonDir, entry.oid)
    if (!isUtf8Text(oldText) || !isUtf8Text(newText)) return false
    const targets = addedVerificationTargetPaths(oldText.toString('utf8'), newText.toString('utf8'), ids)
    return targets?.every(target => coveredPath(target, roles.testPaths) && !coveredPath(target, roles.sourcePaths)
      && current.some(item => item.path === target && item.mode !== '120000') && !localTest(target)) === true
  }).map(change => change.path))
  return paths.size && (mode === 'impact' || paths.size === changes.length)
    ? { commonDir, paths, ...(pathEvidence === REPOSITORY_TEST_PATH_EVIDENCE ? { testPathEvidence: pathEvidence } : {}) } : undefined
}

export function behaviorApprovalCandidateDigest(analysis: CodeBehaviorAnalysis): string {
  const { authorChanges, rawIntegrations, changes, findings, facts, authorizedChanges,
    nodeChanges, newNodes, resolutions, decisionAuthorities, decision } = analysis
  return contentHash(JSON.stringify({ authorChanges, rawIntegrations, changes, findings, facts, authorizedChanges,
    nodeChanges, newNodes, resolutions, decisionAuthorities, decision }))
}

const behaviorReviewPreflightTree = / ([a-f0-9]{40}|[a-f0-9]{64})(?= <<'SPEX_P0_REVIEW_PATHS'\n)/

export function behaviorApprovalReviewTree(prompt: string): string | undefined {
  return behaviorReviewPreflightTree.exec(prompt)?.[1]
}

export const P0_AUTHOR_RULE_EVIDENCE = 'draft-history-v2'
const p0AuthorRuleEvidenceVersions = ['draft-history-v1', P0_AUTHOR_RULE_EVIDENCE] as const
type P0AuthorRuleEvidence = typeof p0AuthorRuleEvidenceVersions[number]
export type P0AuthorRuleEvidenceBinding = { authorRuleEvidence?: P0AuthorRuleEvidence }

export function isP0AuthorRuleEvidence(value: unknown): value is P0AuthorRuleEvidence {
  return p0AuthorRuleEvidenceVersions.some(version => version === value)
}

export const p0DraftHistory = {
  create: '首次实际创建该文件。',
  continue: '已有原草稿已复制到当前seed，在原文件继续修改，不从零重答。',
  gitDraft: '认证的原Git分析草稿已按原字节复制到当前seed；沿该原文件核实分类并续修，旧批准不继承。',
  contract: '本段只把上文直接返回业务JSON的交付方式改为草稿文件；',
  diagnostics: '原草稿的证据预检问题，按位置在原稿集中修正：',
  feedbackPrefix: '用 git show ',
  feedbackSuffix: ' 读取本区最近一次真实业务独审的原JSON。沿其具体发现修复原草稿。原审查意见只供返修，不授予批准或新写权。',
} as const

const authorDiagnosticLocation = /^\/(?:changes\/\d+\/(?:previousBehavior|sourceBehavior|deliveryBehavior|evidence|counterexample)|facts\/\d+\/(?:source|text)|newNodes\/\d+\/basis|acceptanceChanges\/\d+\/reason)$/
const authorFeedbackObject = /^(?:[a-f0-9]{40}|[a-f0-9]{64}):\.spex-sync-drafts\/[a-f0-9]{64}\.json$/

function isAuthorDiagnosticLine(line: string | undefined): boolean {
  if (!line?.startsWith(p0DraftHistory.diagnostics)) return false
  const source = line.slice(p0DraftHistory.diagnostics.length)
  let issues: unknown
  try { issues = JSON.parse(source) }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; return false }
  return Array.isArray(issues) && issues.length > 0 && JSON.stringify(issues) === source && issues.every(issue =>
    issue && Object.keys(issue).join(',') === 'message,locations' && typeof issue.message === 'string' && issue.message.length > 0
      && Array.isArray(issue.locations) && issue.locations.length > 0
      && issue.locations.every((location: unknown) => typeof location === 'string' && authorDiagnosticLocation.test(location)))
}

export function behaviorApprovalAuthorRulesDigest(prompt: string, inputDigest: string, version?: P0AuthorRuleEvidenceBinding['authorRuleEvidence']): string | undefined {
  if (version === undefined) return behaviorApprovalRulesDigest(prompt, inputDigest)
  if (!isP0AuthorRuleEvidence(version)) return undefined
  const draft = prompt.indexOf('\n草稿文件=', prompt.indexOf('\n任务:\n'))
  const lines = prompt.slice(draft + 1).split('\n')
  const declared = /^草稿文件=(\.spex-sync-drafts\/[a-f0-9]{64})\.json；/.exec(lines[0])
  if (draft < 0 || !declared || !lines[1]?.startsWith('草稿业务schema只读文件=' + declared[1] + '.schema.json；先读取精确schema并自检，禁止修改schema。')
    || !lines[2]?.startsWith('作者证据自检：') || !lines[3]?.startsWith('由同一冻结代码事实支撑多项时，'))
    return behaviorApprovalRulesDigest(prompt, inputDigest)

  const draftPrefix = declared[0]
  const created = draftPrefix + p0DraftHistory.create
  const transports = [p0DraftHistory.create, p0DraftHistory.continue]
  const knownTransports = version === 'draft-history-v2' ? [...transports, p0DraftHistory.gitDraft] : transports
  const transport = knownTransports.find(text => lines[0].startsWith(draftPrefix + text + p0DraftHistory.contract))
  if (transport === undefined) return behaviorApprovalRulesDigest(prompt, inputDigest)
  let end = 4
  if (isAuthorDiagnosticLine(lines[end])) end++
  const feedback = lines[end]
  if (feedback?.startsWith(p0DraftHistory.feedbackPrefix) && feedback.endsWith(p0DraftHistory.feedbackSuffix)
    && authorFeedbackObject.test(feedback.slice(p0DraftHistory.feedbackPrefix.length, -p0DraftHistory.feedbackSuffix.length))) end++
  if (!lines[end]?.startsWith('初始化时即使基线与 HEAD 的 Git 内容相同，')) return behaviorApprovalRulesDigest(prompt, inputDigest)
  lines[0] = created + lines[0].slice(draftPrefix.length + transport.length)
  lines.splice(4, end - 4)
  return behaviorApprovalRulesDigest(prompt.slice(0, draft + 1) + lines.join('\n'), inputDigest)
}

export function behaviorApprovalRulesDigest(prompt: string, inputDigest: string, analysisDigest?: string, projectedReviewTree?: string): string | undefined {
  const task = prompt.indexOf('\n任务:\n'), draft = prompt.indexOf('\n草稿文件=', task)
  if (task < 0 || draft < 0) return undefined
  let rules = (prompt.slice(0, task) + prompt.slice(draft)).replaceAll(inputDigest, 'INPUT_DIGEST')
  if (projectedReviewTree && behaviorApprovalReviewTree(rules) === projectedReviewTree)
    rules = rules.replace(behaviorReviewPreflightTree, ' REVIEW_TREE')
  return contentHash(analysisDigest ? rules.replaceAll(analysisDigest, 'ANALYSIS_DIGEST') : rules)
}

export function candidateReviewApprovalDigest(request: ElaborationSessionRequest, candidate: CandidateRef, specWritePaths: readonly string[],
  projection?: TestProjection, unrelatedSpecs: readonly string[] = [],
): string | undefined {
  if (request.purpose !== 'code_review' || request.worktree?.mode !== 'read' || request.worktree.tree !== candidate.tree) return undefined
  const [rules, taskAndBinding] = request.prompt.split('\n任务:\n')
  const sections = taskAndBinding?.split('\n候选绑定:\n')
  if (sections?.length !== 2) return undefined
  const { inputId, ...task } = JSON.parse(sections[0]) as Record<string, unknown>
  const { inputId: bindingInputId, candidateDigest, ...binding } = JSON.parse(sections[1]) as Record<string, unknown>
  const { properties, ...schema } = request.schema as { properties: Record<string, unknown> }
  const { inputId: _inputId, candidateDigest: _candidateDigest, ...validation } = properties
  if (typeof inputId !== 'string' || bindingInputId !== inputId || candidateDigest !== candidate.digest) return undefined
  if (projection) {
    if (binding.originalTree !== candidate.baseTree || binding.candidateTree !== candidate.tree || !Array.isArray(binding.changedPaths)) return undefined
    binding.originalTree = behaviorApprovalTreeDigest(candidate.baseTree, projection)
    const candidateProjection = { ...projection, paths: new Set([...projection.paths, ...unrelatedSpecs]) }
    binding.candidateTree = behaviorApprovalTreeDigest(candidate.tree, candidateProjection)
    binding.changedPaths = binding.changedPaths.filter(path => !candidateProjection.paths.has(path as string))
  }
  return contentHash(JSON.stringify({ rules, task, binding, schema, validation, specWritePaths }))
}
