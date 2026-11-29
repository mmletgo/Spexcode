import assert from 'node:assert/strict'
import { test } from 'node:test'
import { behaviorApprovalRulesDigest, candidateReviewApprovalDigest } from './cross-freeze-approval.js'
import type { ElaborationSessionRequest } from './elaboration-types.js'
import type { CandidateRef } from './operation-types.js'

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
