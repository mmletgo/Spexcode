import type { P0AuthorRuleEvidenceBinding, TestPathEvidenceBinding } from './cross-freeze-approval.js'
import type { ElaborationFact, ElaborationTrace } from './elaboration-types.js'
import type { BlobRef } from './operation-types.js'

export type SyncDecisionInput = {
  requestId: string; operationId: string; inputId: string; analysisRef: BlobRef; findingIds: string[]
  decision: { choice: 'keep_intent' | 'adopt_behavior' } | { choice: 'new_rule'; rule: string }
}
export type ContractNodeProposal = { action: 'move'; from: { nodeId: string; path: string }; to: { nodeId: string; path: string } } | { action: 'retire'; from: { nodeId: string; path: string } }
export type ContractNodeChange = ContractNodeProposal & { evidenceRef: BlobRef }
export type RetirementChangeProposal = { id: string; action: 'retire'; source: 'user:raw' | `decision:${string}`; reason: string }
export type ContractChangeProposal = AcceptanceChangeProposal | RetirementChangeProposal
export type SyncDecisionAuthority = {
  stableDecisionId: string; requestRef: BlobRef; operationId: string; inputId: string; analysisRef: BlobRef
  findingIds: string[]; ruleIds: string[]; affectedIds: string[]; paths: string[]; decision: SyncDecisionInput['decision']
}
export type AcceptanceChangeProposal = { id: string; action: 'update_acceptance'; source: 'user:raw' | `decision:${string}` | `code:${string}`; reason: string; ruleIds: string[] }
export type CodeBehaviorKind = 'refactor' | 'allowed_change' | 'coverage_gap' | 'conflict'
export type CodeBehaviorChange = {
  id: string; kind: CodeBehaviorKind; paths: string[]; affectedIds: string[]; ruleIds: string[]
  originalIntent: string; previousBehavior: string; sourceBehavior: string; deliveryBehavior: string
  evidence: string; counterexample: string
}
export type CodeBehaviorFinding = {
  id: string; kind: 'coverage_gap' | 'conflict'; affectedIds: string[]; paths: string[]; ruleIds: string[]
  originalIntent: string; sourceBehavior: string; deliveryBehavior: string; evidence: string
  counterexample: string; decision: string
}
type CodeBehaviorPriorAuthor = {
  oldOperationId: string; oldAttemptId: string; oldPartitionId: string; oldResultRef: BlobRef
  oldInputId: string; oldInputDigest: string; bindingRef: BlobRef
}
export type CodeBehaviorApprovalInputs = P0AuthorRuleEvidenceBinding & TestPathEvidenceBinding & {
  sourceTree: string; composedTree: string; taskDigest: string; analysisSchemaDigest: string
  omittedTestPaths?: readonly string[]
  sourceScopeRef?: BlobRef
  omittedSourcePaths?: readonly string[]
}
export type CodeBehaviorIdenticalAuthorProof = CodeBehaviorPriorAuthor & {
  version: 'code-behavior-identical-author-v1'; inputs: CodeBehaviorApprovalInputs; oldReviewInputDigest?: string
}
export type CodeBehaviorCrossFreezeAuthorProof = CodeBehaviorIdenticalAuthorProof | (CodeBehaviorPriorAuthor & {
  version: 'code-behavior-cross-freeze-author-v1'; impactReviewRef: BlobRef
})
export type CodeBehaviorAnalysis = {
  version: 'code-behavior-v1'; inputId: string; baselinePairId: string | null; baselineSelectionDigest?: string
  guidanceContractVersion?: 'code-behavior-guidance-v8' | 'code-behavior-guidance-v9'
  composedDigest: string; readSetDigest: string; policyDigest: string; inputDigest: string
  decisionAuthorities?: SyncDecisionAuthority[]
  decision?: { requestRef: BlobRef; analysisRef: BlobRef; findingIds: string[] }
  rawIntegrations?: { path: string; sourceRaw: string | null; deliveryRaw: string | null; resolvedRaw: string; expectedRaw: string }[]
  authorChanges?: { nodeId: string; path: string; beforeRaw: string | null; afterRaw: string | null; changedIds: string[] }[]
  changes: CodeBehaviorChange[]; findings: CodeBehaviorFinding[]
  facts: ElaborationFact[]; authorizedChanges: ContractChangeProposal[]; nodeChanges: ContractNodeProposal[]
  newNodes: { nodeId: string; path: string; rawSource: string; codePath: string }[]
  resolutions: { path: string; content: string | null; mode: '100644' | '100755' | '120000' | null }[]
  reviewDiagnosticRef?: BlobRef
  crossFreezeAuthor?: CodeBehaviorCrossFreezeAuthorProof
  inheritedReview?: true
  partitionCoverage?: { planDigest: string; partitionIds: string[]; changedPaths: string[] }
  partitionEvidence?: { partitionId: string; changedPaths: string[]; analysisRef: BlobRef; analysis: CodeBehaviorAnalysis }[]
  traces: ElaborationTrace[]; reviewPassed: boolean
}
export type CodeBehaviorEvidence = { ref: BlobRef; analysis: CodeBehaviorAnalysis }
export type GenerationDirection = 'preserve_business' | 'preserve_observed_behavior' | 'repair_to_intent'
