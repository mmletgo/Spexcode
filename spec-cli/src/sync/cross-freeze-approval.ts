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
import type { SyncPartition } from './partitioning.js'

type TestProjection = { commonDir: string; paths: ReadonlySet<string> }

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

export function behaviorApprovalTestProjection(
  before: InputSnapshot, after: InputSnapshot, oldPartition: SyncPartition, partition: SyncPartition, approved: CodeBehaviorAnalysis,
  reviewedPaths: readonly string[],
): TestProjection | undefined {
  const previous = verifySnapshot(before), current = verifySnapshot(after)
  const changes = actualTreeDiff(previous, current)
  if (!changes.length || changes.some(({ path, preMode, postMode }) =>
    path.startsWith('.spec/') || isHostPrivatePath(path) || preMode === '120000' || postMode === '120000')) return undefined
  const roles = frozenSyncTestRoles(after)
  if (!roles) return undefined
  const mandatory = new Map<string, Set<string>>()
  for (const test of roles.mandatoryTests) {
    const ids = mandatory.get(test.testPath) ?? new Set<string>()
    ids.add(test.testId)
    mandatory.set(test.testPath, ids)
  }
  const { commonDir } = after.source
  const localPaths = new Set([...oldPartition.readPaths, ...partition.readPaths])
  const ownedPaths = [...oldPartition.sourcePaths, ...partition.sourcePaths, ...partition.changedPaths, ...oldPartition.changedPaths]
  const evidence = JSON.stringify({ changes: approved.changes, facts: approved.facts, findings: approved.findings, nodes: approved.newNodes })
  const changedPaths = changes.map(({ path }) => path)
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
      || evidence.includes(path) || evidence.includes(posix.basename(path))
  for (const path of changedPaths) {
    if (coveredPath(path, roles.sourcePaths)) return undefined
    const ids = mandatory.get(path)
    if (!ids) {
      if (!coveredPath(path, roles.testPaths) || localTest(path)) return undefined
      continue
    }
    if (explicitlyBound(path)) return undefined
    const oldEntry = previous.find(entry => entry.path === path), entry = current.find(item => item.path === path)
    if (!oldEntry || !entry || oldEntry.mode !== entry.mode) return undefined
    const oldText = readObject(commonDir, oldEntry.oid), newText = readObject(commonDir, entry.oid)
    if (!isUtf8Text(oldText) || !isUtf8Text(newText)) return undefined
    const targets = addedVerificationTargetPaths(oldText.toString('utf8'), newText.toString('utf8'), ids)
    if (!targets || targets.some(target => !coveredPath(target, roles.testPaths) || coveredPath(target, roles.sourcePaths)
      || !current.some(item => item.path === target && item.mode !== '120000') || localTest(target))) return undefined
  }
  return { commonDir, paths: new Set(changedPaths) }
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

export function behaviorApprovalRulesDigest(prompt: string, inputDigest: string, analysisDigest?: string, projectedReviewTree?: string): string | undefined {
  const task = prompt.indexOf('\n任务:\n'), draft = prompt.indexOf('\n草稿文件=', task)
  if (task < 0 || draft < 0) return undefined
  let rules = (prompt.slice(0, task) + prompt.slice(draft)).replaceAll(inputDigest, 'INPUT_DIGEST')
  if (projectedReviewTree && behaviorApprovalReviewTree(rules) === projectedReviewTree)
    rules = rules.replace(behaviorReviewPreflightTree, ' REVIEW_TREE')
  return contentHash(analysisDigest ? rules.replaceAll(analysisDigest, 'ANALYSIS_DIGEST') : rules)
}

export function candidateReviewApprovalDigest(request: ElaborationSessionRequest, candidate: CandidateRef, specWritePaths: readonly string[]): string | undefined {
  if (request.purpose !== 'code_review' || request.worktree?.mode !== 'read' || request.worktree.tree !== candidate.tree) return undefined
  const [rules, taskAndBinding] = request.prompt.split('\n任务:\n')
  const sections = taskAndBinding?.split('\n候选绑定:\n')
  if (sections?.length !== 2) return undefined
  const { inputId, ...task } = JSON.parse(sections[0]) as Record<string, unknown>
  const { inputId: bindingInputId, candidateDigest, ...binding } = JSON.parse(sections[1]) as Record<string, unknown>
  const { properties, ...schema } = request.schema as { properties: Record<string, unknown> }
  const { inputId: _inputId, candidateDigest: _candidateDigest, ...validation } = properties
  if (typeof inputId !== 'string' || bindingInputId !== inputId || candidateDigest !== candidate.digest) return undefined
  return contentHash(JSON.stringify({ rules, task, binding, schema, validation, specWritePaths }))
}
