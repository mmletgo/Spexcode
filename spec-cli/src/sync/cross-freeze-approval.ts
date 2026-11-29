import { contentHash } from './snapshot.js'
import type { CodeBehaviorAnalysis } from './writeback-types.js'
import type { CandidateRef } from './operation-types.js'
import type { ElaborationSessionRequest } from './elaboration-types.js'

export function behaviorApprovalTaskDigest(task: Record<string, unknown>): string | undefined {
  const { inputId: _inputId, historicalRoles, ...meaning } = task
  if (!Array.isArray(historicalRoles) || historicalRoles.length === 0) return undefined
  const roles: Record<string, unknown>[] = []
  for (const value of historicalRoles) {
    if (!value || typeof value !== 'object') return undefined
    const { baseCommit, ...role } = value as Record<string, unknown>
    if (typeof baseCommit !== 'string' || typeof role.tree !== 'string' || typeof role.role !== 'string') return undefined
    roles.push(role)
  }
  return contentHash(JSON.stringify({ ...meaning, historicalRoles: roles }))
}

export function behaviorApprovalCandidateDigest(analysis: CodeBehaviorAnalysis): string {
  const { authorChanges, rawIntegrations, changes, findings, facts, authorizedChanges,
    nodeChanges, newNodes, resolutions, decisionAuthorities, decision } = analysis
  return contentHash(JSON.stringify({ authorChanges, rawIntegrations, changes, findings, facts, authorizedChanges,
    nodeChanges, newNodes, resolutions, decisionAuthorities, decision }))
}

export function behaviorApprovalRulesDigest(prompt: string, inputDigest: string, analysisDigest?: string): string | undefined {
  const task = prompt.indexOf('\n任务:\n'), draft = prompt.indexOf('\n草稿文件=', task)
  if (task < 0 || draft < 0) return undefined
  const rules = (prompt.slice(0, task) + prompt.slice(draft)).replaceAll(inputDigest, 'INPUT_DIGEST')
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
