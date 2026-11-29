import { contentHash } from './snapshot.js'
import type { CodeBehaviorAnalysis } from './writeback-types.js'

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

export function behaviorApprovalRulesDigest(prompt: string, inputDigest: string, analysisDigest?: string): string {
  const rules = prompt.split('\n任务:\n', 1)[0].replaceAll(inputDigest, 'INPUT_DIGEST')
  return contentHash(analysisDigest ? rules.replaceAll(analysisDigest, 'ANALYSIS_DIGEST') : rules)
}
