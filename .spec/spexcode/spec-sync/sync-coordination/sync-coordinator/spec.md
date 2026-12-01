---
title: 持续同步中央编排
status: active
hue: 175
desc: 从稳定输入经独立细化生成及四层验证结算真实私有交付。
code:
  - spec-cli/src/sync/coordinator.ts
related:
  - spec-cli/src/native-terminal-cleanup.test.ts
  - spec-cli/src/sync/coordinator.test.ts
---
# 持续同步中央编排

## raw source

一次高层需求应自动完成可信细化、实现、真实验收和可复核交付；暂停、取消、进程中断和输入变化不能重复副作用或用旧结果覆盖新输入。

## expanded spec

P2 候选机械检查通过、原 Native 已完成而拒绝结论无 finding 或存在 [[sync-candidate-review]] 的引用绑定错误时，核验原冻结局部请求、候选和真实已移除资源，以原候选续派该独审。引用绑定错误缺少原候选、冻结请求或已结算审查证明时，以 review_source_binding 停止，保留原失败和候选。可复用的兄弟审查和已审 P1 沿各自原检查点，后续获取的合格审查按原门禁处理。

新 Code→Spec 普通 `candidate_review` 接续在原已审 owner、局部输入和冻结候选认证后，把 `reviewed-owner-v1` 随该 owner 的返修来源记录保存，再派发 [[sync-partition-execution]]。原来源的 marker 和 CAS 引用随冷恢复复验；既有记录或已保留请求无版本时原样重放。升级与回滚沿 [[sync-migrations]]。

P1 影响复核的已结算格式拒绝进入同 operation 的下一次尝试。固定该分区的当前完整摘要、原稿及 Native 原件。有限预算仍由原围栏扣减，已开始的同稿影响复核续审沿原资格。

Manager 预约拒绝在同尝试的实际派发精确认证未启动并正式结算后可进入原预算内的新尝试。重新派发沿冻结输入及原功能组普通选路。已有合格 P1 候选按同稿规约续审，保留原作者、候选和失败证据。P2 沿原候选的完整审查计划核对每个结论或未启动回执，再续尚无独立结论的审查。原请求、名额或原生启动状态未证实时继续恢复资源。

P2 尚有预约拒绝时保留同候选和既有 repair、accept。恢复从逐分区检查点检测未完成的审查，即使旧汇总只记录业务修复意见。精确回执复核后只补缺失独审，结果齐备后才将实际业务发现交回对应 owner。

有 P1 已审待实现诊断的新分区 P2 尝试，在文件规划或构建派发前将 `implementationRepairScope: owner-v1` 冻结在 `partition-generation-budget`，由 [[sync-partition-execution]] 按原认证 ID 投影。既有预算或预留派发缺该字段时按旧完整请求恢复；同 Git 候选的独审续跑沿候选原投影版本认证各组请求与实际构建。旧尝试已有错误诊断的分区在完成结算后由正式后继重派，旧请求与失败原件保持。职责确切且完整局部请求保持等价的原构建继续依原 Native、真实 Git 与唯一写者门承接。writer 升降级沿 [[sync-migrations]]。

新 Native 分区 P2 尝试在同一预算检查点独立冻结 `specOnlyAuthorGuidance: spec-only-v1`。既有预算或派发缺该字段时按原作者请求恢复。只续同一候选独审时沿原候选预算重建作者请求；实际生成范围、各组审查和批准仍照常认证。

同操作已结算的 Native P2 候选若仅由 `missing-implementation` 阻断，允许 [[sync-partition-execution]] 续修已有实现的治理映射。最早保留的来源须与后来同类失败有同一冻结 P1、计划、组合与原 scope，逐项保留真实失败。已有后续合格候选、交付或未结算资源时不选择该来源。原失败、候选检查点、完整 file-writer-plan、已审 P1 和原作者 Native/Git 全部冷验，并在当前尝试冻结 `candidate-mapping-repair` 的原始引用。仅对冻结确切写者登记新的作者预算，完整最终独审仍调度原各组。新候选及同候选续审重验同一来源、技术差量和全部实际作者。未知证据保持原门禁。writer89 升降级沿 [[sync-migrations]]。

同操作已结算的 Native P2 候选若通过 V1 且 V2 仅有精确归属的源码返修，可沿该实际 Git 候选继续。原候选、P1、file-writer-plan、原作者及每组局部和跨边 Native verdict 均沿冻结检查点认证，包含已有治理映射续修来源。保留后来退回结构失败的真实原件。有后续合格交付或未结算资源时不选择旧来源。首次合格尝试冻结 `candidate-semantic-repair` 引用，仅命中 owner 获得新作者预算，新候选和冷恢复执行原 V1–V4、完整独审及正式交付。无法精确约束的发现仍沿普通返修。writer90 升降级沿 [[sync-migrations]]。

新尝试在原来源检查点冻结 `candidate-semantic-repair-v2`，可将真实局部或跨边 V2 发现按 [[sync-partition-execution]] 的确切冻结关系交给对端唯一文件写者。原 Native 的请求、覆盖和判定与实际候选完全匹配后才能派发。沿原作者与源码映射保存真实候选，保留只按 v1 认证的旧请求。writer91 升降级沿 [[sync-migrations]]。

严格私有交付在可信工具预检失败并正式结算时，同冻结的 `retryOf` 可以沿原候选续交付。资格要求同一来源、输入、政策、读集、业务基线、作用域、全候选与全部原验收组合，没有交付绑定、journal、实际交付分支或未结算资源。原准备所有权和失败原件须证明尚未开始 Git 写入。协调器冷验原 P0/P1、V1、完整 V2 原件以及每个已通过 V3 的冻结导出、实际验收报告与结算回执，接续仍要求四层报告与同一候选精确绑定。新尝试固定 `verified-delivery-retry-v1` 的原验证引用，零新增模型及隔离运行，重做 V4 和现有严格 Git 交付。原失败、原验证及其历史保持，后继继续按真实交付及正规采纳结算。缺少证据或冻结范围漂移时拒绝承接。writer92 升降级沿 [[sync-migrations]]。

前次续交付若在绑定组合树前因 `checkpoint_artifact_binding` 终止，后继仅在整条空操作历史仍无阶段、会话、派发、资源、验证、发布基树或实际交付时沿正式谱系检查完整原候选。空操作的来源、模型、政策、读集与授权保持。已保存的组合树必须逐值匹配。原封口 writer 在正式替换后仍须按 [[sync-checkpoint-evidence]] 验证原失败和结算。

续验与续交付沿每个已审 P1 局部的精确封口及复用引用，分别核对真实生产者的 Native 派发、模型、审查结果与 Git 原稿。承接操作上的聚合只定义待认证的原局部范围。

已结算的 P0 或 P1 影响复核遇格式失败，自动尝试耗尽后，正式同输入 retryOf 可由分区失败检查点承接原冻结来源和作者 Git 稿。逐项核完整输入、范围、组合树、原请求与已移除的 Native 原件，只在当前尝试重新影响复核并独审。未登记来源的分区沿原准入与预算，来源和审查始终归实际派发操作。完整匹配当前局部输入及计划的祖先跨冻结 P1 批准须重验真实独审原件。原件缺失时明确拒绝并保留原结果引用，不降格为普通待生成分区。

同一冻结的正式 `retryOf` 沿已结算且输入、读集、政策、计划、影响范围和业务基线选择相同的祖先读取首次固定的来源。尚未影响复核的 P0 和 P1 分区沿正常条件取得原作者，按当前预算、实际范围和当前组合树首次派影响复核。已审检查点、当前候选、结构拒绝及返修诊断沿原优先级。影响复核记录属于实际派发的重试操作，原来源仍属于首次锁定它的操作，冷恢复沿同一来源认证已结算的影响复核。

跨冻结局部的正式复审和同输入正式重试仍校验当前候选与诊断。跨冻结 P0 沿原 binding 和原影响复核取得真实旧作者，跨冻结 P1 核旧作者的原请求摘要及当前独审的输入摘要。P0 新尝试或同冻结正式 `retryOf` 按 [[cross-freeze-approval]] 从同一固定来源重新核验等价原稿，即使旧尝试曾留通用结构拒绝，也要以当前规则、原件与候选校验结果决定。原失败留存；当前已登记的批准、实际草稿和已冻结派发分别沿各自原件。旧拒绝之后仍无等价证明时走原准入及返修。

连续跨冻结 P0 冷验紧邻来源的局部批准，并沿已绑定的等价或影响复核逐跳找回最初真实作者及 Git 草稿。新影响复核按紧邻两次冻结的完整 Git 差量执行，附最近实际批准的 operation、attempt、结果及独审。作者稿件继续绑定其最初冻结输入和真实提交。只有完整等价证明才可直接承接批准。影响复核判定 `reuse` 时保原稿并派当前独审，判定 `affected` 时按当前普通作者与独审处理。

跨冻结 P0 全图通过原分区计划重新认证每个复用 owner 的原作者、影响复核和当前正式 Native 独审。P1 的完整候选续验也复验对应局部当前正式独审和原件。证据失配阻止继续派发或验证，不靠已写入的 whole 摘要授信。

P1 纯父及普通完整叶的等价程序证明沿 [[cross-freeze-approval]] 绑定首次固定来源、旧冻结的真实作者及独审、两端的局部 P0 证据、当前实际生成及审查请求。回放沿原 operation、attempt、资源、Native canonical 原件与 Git/CAS 重验。完整候选续验与按 owner 诊断共享原证据身份。连续三次及更多冻结按每一跳的最近批准结果认证，源头定位实际作者和实际独审。中间冻结仅重审时，接受的新独审成为下一跳的比较基准，原作者仍来自最初 Git 提交。已登记跨冻结批准失去证据时阻止封口或续验。

冷验已登记的旧 `elaboration-identical-author-v1` 批准时，若其固定前序是同冻结正式重试的局部副本，保留旧标记的前序身份和原请求。沿正式 `retryOf` 逐跳核对已结算尝试、同一输入、读集、作用域、基线、局部结果、分区计划和组合树，再由实际生产者认证 Git、Native 独审或其原等价请求。此资格限当前持久批准的精确冷验。新影响复核继续按实际批准来源准入。

正式同冻结重试首次进入 P2 时，预算预检、实现文件规划、实际构建和候选独审沿 [[cross-freeze-approval]] 核原操作首次固定的来源。合法扩域逐跳核原接入、正式扩域原件和基线，已登记 P1/P2 复用标记仍按原来源冷验。只有满足当前阶段完整等价校验的原件才减免派发，仍受同一正式预算和 V1–V4 约束。

P2 有实际构建时，普通等价构建可用原已批准候选中仍可认证的 Git 与 Native 原件。冷恢复、同候选续审及正式续验沿本次局部写者记录重验原调用和原准备差量；验证已批准的全候选确实包含该差量。已登记继承失去旧 Git、Native 或等价任务时，当前候选停止进入后续验证。

已承接的文件规划保留局部原件及其当前冻结输入，随文件 writer 计划引用进入候选。在候选冷验和同候选续审时核原只读 Native、完整请求和实际路径。旧显式 high 和正式 CLI 缺省强度统一经原生请求冻结规则核对。

已固定的旧操作若通过正式 `retryOf` 承接 P0 批准，程序沿原分区批准引用逐跳认证同一冻结输入、政策及计划的已结算祖先。影响复核的原作者、原独审及稿件绑定到实际产生证据的操作与 attempt，来源绑定仍指向原选定操作。冷验从该绑定重建同一祖先链与影响复核。当前候选继续按当前分区和冻结输入独审。

跨冻结 P1 的普通局部细化可承接原已结算且通过结构的 Git 草稿。程序绑定原调用、原完成回执、原草稿、原候选及适用时的原批准，并在当前真实组合树及已审上下文上执行完整差量影响复核。紧邻冻结已通过等价核验，或通过影响复核及其独审时，后继复核使用紧邻冻结的完整 Git 差量、局部批准检查点与实际独审。草稿身份沿各跳冷验至最初真实作者的冻结输入、生成尝试、Git 和 Native 原件。直接作者在同一旧冻结内先生成后续审时，原影响复核请求仍绑定实际生成尝试。当前正常结构和独审继续绑定当前输入。冷验或正式同输入重试分别去所属冻结读取原稿、影响复核和当前独审。真正业务返修沿原稿产生当前 Git 提交。

紧邻冻结在同一操作的后续尝试保存局部批准副本时，影响复核沿正式来源引用逐跳核对局部结果、计划、读集、基线及组合树，最终绑定实际核准的尝试。末端以当前尝试的真实 Native 独审或已认证的等价审查请求为证。普通原生 P1 的已批准副本也可沿已结算的同一冻结正式 retryOf 链认证，逐跳额外核原政策与局部批准摘要。影响复核绑定紧邻冻结上保存该副本的操作与尝试，原作者、原独审和 Git 稿绑定实际生产者。缺失正式来源或链路失配时拒绝承接。

纯父接口的历史作者在当前仍为同一父接口阶段时，可通过真实影响复核进入当前结构预检。当前候选由原 Git 草稿渲染且通过预检时，只派新独审并保留适用的父契约 ID。历史批准仅在完整等价证明成立时直接承接。受影响的父接口或无法通过当前预检的草稿继续按原生成与独审。所有局部、完整封口及 V1–V4 门禁保持。writer97 升降级沿 [[sync-migrations]]。

首次登记新 Native P1 尝试的草稿协议时冻结 `crossFreezeDraftRepair`。普通完整叶通过正式影响复核，但在当前已审上下文中仅有本区可写目标的悬空引用阻断时，沿 [[sync-elaboration]] 把已认证原字节和结构诊断送入当前作者的 Git 草稿。冷恢复按原影响复核、冻结协议及当前 seed 重建请求。原字段缺席时沿原入口和字节恢复。

重新冻结的正式 committed initial 可在首个 Native 派发前固定 [[cross-freeze-binding]]。P0 分区从原结算记录认证原稿、原批准和独审。由 [[cross-freeze-source]] 程序证明输入、候选及规则等价时直接承接原批准，作者、影响复核和独审均不再派发。证明只支持作者同一时沿同稿补当前独审。不能程序证明适用时，由 [[cross-freeze-impact-review]] 核对实际组合树和完整差量。已登记的原证据冷验不一致则停在该原件；其他分区按各自资格执行。局部承接继续接受当前全图覆盖、V1–V4 和交付采纳门禁。

P0 的测试范围证明沿 [[cross-freeze-approval]] 在派发影响复核前认证。连续冻结使用最近一次实际独审的冻结树和原 Git 回执定位测试依赖，冷验同时重核紧邻承接结果和当前分区。新 attempt 在行为草稿协议冻结 `scopedCrossFreezeImpact`，混合差量仅派出程序尚未证明无关的变化，冷验和格式续审重算同一范围。旧协议按原请求复核。已受影响分区照原流程取得当前批准，整体验证计划完整保留。writer99 升降级沿 [[sync-migrations]]。

新 P0、P1 尝试冻结 `sourceScopeReview`，按 [[cross-freeze-source-scope]] 以冻结 Git 差量和两端分区依赖保存一份当前源码影响范围。正式同冻结重试在重复派发局部影响复核前，先按原 Git 请求认证已结算的局部格式拒绝，再按当前协议核验共用范围和原批准的完整等价性。等价分区直接承接原批准；明确受影响的分区走当前阶段，未证实范围保留在原稿的局部复核。同一尝试已冻结的精确局部请求先按原请求键结算。已承接的批准与原结算继续按其各自原件冷验。纯 Spec→代码操作可以在 P1 首次派发该范围。P1 的局部影响复核同时冻结无关测试范围，与 P0 共用同一判据。P2 对实际实现规划、实现者与 V2 依赖边继续验证各自的候选、测试和授权；局部旧批准引用该范围，冷验重算确定性 Git 范围或认证历史 Native 范围，也复核当前阶段义务。writer103 升降级沿 [[sync-migrations]]。

新原生 P1 派发前冻结任务提示协议。已派发的操作与同输入正式重试选择原 P1 协议，缺字段的历史请求保持原字节。精简协议沿 [[sync-elaboration]] 使用当前分区的只读分析和同一候选，缓存批准与失败续审仍沿原身份认证。

P1 局部结构已通过，独审在原生会话启动前失败时，沿 [[sync-checkpoint-evidence]] 核对当前冻结输入和已结算的原独审。用同一 Git 候选、schema 和只读任务发起新的独审，保留原作者追踪、原失败、既有只读诊断及匹配的兄弟批准。全体原资源结算及全图封口继续按原门。

原 P1 Grok 只读独审在公开回合前达到正式额度结算时，沿 [[sync-checkpoint-evidence]] 认证原失败、空槽、停止和同树归档，再用实际失败会话向 Manager 取得同组后继。只续原 Git 候选的独审。

Grok 精确周期进程观测故障须以原 `failed` 类型、实际启动、正式停止和未发布身份通过 [[sync-checkpoint-evidence]] 与 [[grok-structured-runtime]]。只读归档提交的唯一直接父为原审查 seed，整树相同。原候选通过结构且原作者、JSON 稿及冻结输入全部匹配时，只重新独审该候选。缺证、未知停止或归档失配阻止派发，原失败继续留存。

[[sync-p1-review-challenge]] 核验当前暂停操作的冻结读集、局部阶段、原分区计划、结构已通过的 candidate、原 Git 作者和已完成的真实独立拒绝。复审证据路径须存在于原候选只读树。恢复时重新绑定当前分区的输入摘要和授权，指定分区从同一候选的只读独审开始。

P1 只读独审的托管额度失败按各分区的正式失败与停止记录处理。可自动恢复的尝试完成资源结算后，由同一 operation 的新尝试重核结构已通过的原 Git 草稿、候选摘要、只读 seed、schema 及业务范围，再派发不同会话的独审。[[sync-native-run]] 只给该独审使用实际失败会话的后继。其他分区及其已通过阶段继续沿原结果。组内无可用后继或 Manager 暂不可达时保留原候选及失败原因，后续正式恢复沿同一原稿与额度记录续审。其他分区阻断整个 operation 时，正式恢复仍按本分区原记录认定续审资格。 普通正式重试遇到组内没有后继或 Manager 暂不可达且该 owner 未派发时，下一次正式重试沿祖先保留的原额度失败 resultRef、候选和作者身份继续。原件失配时阻止该 owner 派发。

首次登记的新 Native P1 协议一并冻结普通完整叶的草稿编辑器入口。本 attempt 已保存或已 reserve 的历史派发沿原入口和阶段证据恢复。[[incremental-elaboration-draft]]

普通 P1 叶的托管 Claude 作者发生真实额度失败时，同冻结后继可接续正式归档中已提交的单一草稿。资格取该分区的实际失败记录，整轮可因其他分区以不同原因结束。原生派发、额度与进程停止全部结算后，协调器核对原冻结、分区、作者输入、schema、受保护树和 Git 归档，再将原稿作为未批准材料交给当前作者。原错误、草稿提交、来源和检查点随材料保留。当前作者仍须正常提交，由不同会话按完整规则独审。未提交材料和缺证的候选沿既有规则处理。writer98 升级与回滚沿 [[sync-migrations]]。

已结算的 ZCode P1 provider 拒绝通过精确的原独审派发、原生终态和 Git 候选识别。准入时所选厂商可以与该独审实际执行器不同。
托管操作按冻结的业务输入和准入身份编排阶段。新原生会话由 [[sync-native-run]] 向原功能组选路。协调器冷验从真实来源操作和精确派发取得当次实际模型，按该路线重建原生请求，再核对完整摘要、会话、Git 及独立审查证据。父阶段和局部批准继续绑定原输入与候选，Manager 排序变化不触发重新分析。额度失败记录协调器采用的原生失败派发回执，供 [[sync-application]] 核对显式续路。

[[sync-p0-review-challenge]] 使用现有 P0 局部原件和续审 provenance。按正式 retryOf 追踪待响应授权，以新真实独审请求绑定的诊断引用筛选当前、whole 及历史缓存。新执行冷验原计划、作用域、组合和 owner。仅后续真实 review 应答清除该次阻断。当前及历史的局部批准、whole、依赖阶段和只读查询复用 v2 响应时，都沿原分区来源链查原作者与独审的正式 Native 请求和 Git 稿。程序核对原 v2 授权诊断、必审覆盖及实际冻结 schema。缺少原件或绑定失配时在新派发前停止，保留原稿与原批准记录。 独审要求业务返修后清除该稿的已校验状态。若后继 attempt 中断且未产生新的作者稿，沿精确续跑链核对先前正式完成的作者 Native 请求、实际模型和 Git 稿，将该稿连同已认证的审查发现交给同 owner 续修。

普通正式 `retryOf` 可从已结算祖先续审仍处于 `readyAnalysis` 的原生 P0 分析。完整冻结输入、用户意图、计划、组合输入、读集、基线、执行范围、分区和分析 schema 必须一致。沿原 continuation、请求、Native 结果和 Git 稿核验原作者及其冻结模型；当前操作用选定模型发起新的独立审查。已有有效批准沿原件承接。未完成独审的原候选经本次程序校验和独审后方可批准。冷恢复及后继操作认证混合来源时分别按各自的正式派发和冻结模型核验。候选消费历史 P0 时，沿续审实际发生时的 scope 摘要核原授权；仅真实同次 P1 批准导致的正式 null 扩域可回接原选择、读集、计划与同一组合树。最新相关独审的业务 repair 清除已校验资格，后续沿原 Git 稿和真实业务发现继续分析。来源缺证或绑定失配只能按已有草稿准入和新分析流程处理。

同一 operation 正式暂停时，已落存的 P1 局部结果可能先于 attempt 级失败汇总。恢复按同一冻结输入、owner、P0、计划和较新生成边界核对该原件。只有候选结构已通过、原 Git 生成和已完成的独立只读请求/输出/追踪均可认证、资源已结算，且本地阻断全是独审范围或 ID 绑定错误时，才沿既有入口对同候选重新派只读独审。重新核原候选和拒因，保留未批准状态及原件。缺少精确独审原件须明确拒绝，已有合法业务返修沿原机制。预算及后续严格验收门保持。局部独审仅格式失败，而兄弟分区因原检查点绑定失败中止尝试时，正式恢复也沿本分区的结构、原只读请求、拒稿和停止原件核验。原件匹配后续审同一 Git 候选，原件缺失或不符时阻止派发。较新的作者派发仍挡住较早候选。

普通正式 `retryOf` 可以承接已结算祖先的 P1 局部独审，即使兄弟分区使原操作终止。只承接结构已通过且独审未产生有效结论的原稿。资格包括纯独审绑定拒绝、已结算的独审格式失败、真实托管额度失败，以及有同身份原失败观察和正式停止的无输出独审。正式停止须证明只读归档及候选树一致。 Claude 原生独审的已结算格式失败可缺 final。按原 Claude 会话与回合、进程组退出、只读工作树见证和归档核验；原请求没有拒稿 packet 时不补签拒稿。核对同一冻结来源、业务基线、读集、执行范围、组合、P0、分区计划和当前 owner 输入，再使用原独立只读请求、Git 候选、schema 及正式失败结算重派审查。较新的作者派发或局部结果挡住更早的候选。各阶段按实际所属 operation、attempt 和派发路线分别认证。新操作的来源 checkpoint 记录原 resultRef；后续续审和批准复用沿该引用回到真实作者。原失败和原审批均保留，分区业务返修、预算准入、全树独审及 V1–V4 仍按现有规则。[[sync-migrations]] writer79 保护跨 operation 的 P1 续审来源。

已通过结构的 P1 只读独审若留下 `cancellation_pending` 且无已发布输出，正式恢复或同输入重试可在原资源正式停止结算后只重审同一候选。按 [[sync-checkpoint-evidence]] 核对原独审中断时的 `created/cancelling`、随后同会话的 `removed/cancelled` 及不可变只读 Git 归档。Grok 在发布回合前中断时核对实际原生启动与原取消证据，仍承接同一候选。当前输入、owner、候选、原作者和冻结独审请求都须相符。原失败保留，新独审按原组普通选路并须完整通过。

长候选的冷恢复逐组核验原分区请求、结果和正式结算，同一次完整认证只读取每棵 Git 树一次。已领取恢复轮在组间检查原控制和租约，取消时停止后续认证。

显式 `retryOf` 与 `inheritRetryBudget` 的模型交接只续审已结算直接父操作的同源 code→spec 候选。原输入、计划、读集、完整 selection/scope、预算族与截止时间须匹配，父操作不得进入验证资源或交付 journal，候选发布沿原 parentCommit/tree 和完整逐路径来源。P0 须使用当前指导或通过下述 git-json-v4/v7 专用冷验。过时 v8 或缺少完整 P0/P1、候选或 required P2 原件时停止，不回退重做 P0/P1。原 P0/P1 与合法 accept/repair 结论沿精确 resultRef 和真实生产者 Native/Git 保留；新独审仅消费原格式失败组。跨模型比较只将当前 P2 输入的 model/requestKey 投影回原值，随后仍逐字重建原请求并核原摘要、输出与身份。新操作持久保存来源引用，冷重启重新认证；全部协议组齐备后才从子操作自身完整 aggregate 派生原 owner 业务返修，普通重试与同操作恢复的模型政策保持。

候选交接和 [[sync-checkpoint-evidence]] 共用正式直接父操作的授权判据。父操作已批准局部若经正式扩域沿用，接手时仍以父操作原扩域和实际 Native 原件验证其诊断。

候选独审阶段出现原生停止待证时，保留本轮完整分区结果及原失败。正式结算后，新尝试核对候选、全部必要独审组和原生请求，只补原中断组。沿用每个已完成组的 accept 或业务 repair 原件。中断组须有原创建和取消观察、真实停止结算及一致的冻结请求；没有受认证的结果不进入本轮业务诊断。原有格式续稿保留，已停止会话的真实正常提交按 [[sync-generation]] 供同一组继续审查。

同一 operation 的 code_to_spec 已有原冻结候选时，git-json-v4 / v7 的 P0 只可沿该候选专用冷验恢复。原完整计划、读集和基线、P0 每个 owner 的分析及独审、P1 实际生成与独审、仅分析覆盖、候选 Git/CAS 与全部 required P2 原件须一致，Native 成功也核 canonical 请求、输出和身份。每个旧局部批准的读集及组合摘要独立对照原 whole，跨正式祖先也按该读集重建阶段视图。正式 freezeCandidate 尚未执行时，原 partition:candidate 与实际独审绑定可证明该既有候选；不能重造候选或补旧 failure。组间交还控制并续原租约，先仅补格式失败，再沿合法发现回精确 P1 owner，随后继续原 V1–V4。资格仅在本轮同 operation/input/source/candidate 范围有效，退出后清除；普通自动复用只接受当前指导 v9，无正式来源的跨操作、新业务、缺证或漂移不借旧批准。原P0/P1生产者可来自严格更早且正式结算的 retryOf 链；逐跳保原计划、local ref及Git组合内容，null扩域只凭该wrapper原selection/readSet与同次已审whole证明回接。模型按各真实生产者原冻结请求认证，正式重试已换模型不重签旧请求。生成与独审可来自原同操作的不同轮。原 v7 标记、缺席字段、raw、Git/Native 和调用账本保持，不追加数据库协议。

未登记 Native 工作树协议的旧 inline code→spec 操作，可在同一操作的已结算 V1 引用失败后继续原 P1 owner 返修。原 P0 whole 与各区的实际生产者均须属于同一操作，whole 与 owner 的来源链不能跨正式重试。P0 分析及独审都须由无工作树的实际 inline 请求生成。原 P1 的组合树、读集、计划与生成及独审原件须逐项一致。计划冻结早于扩域时，沿同一 P1 作证的正式扩域记录恢复原选择，核对既有 binding 保持与新增资源全为 null。无 worktree 的原请求按同一原派发、会话记录、已移除资源及结果重验，冻结传输还须重验原读取证据。只在当前返修范围复用原 P0 refs，候选仍须经过新 P1 独审和完整 V1；该证明不授候选独审续轮或换模型交接资格。原 wrapper、协议字段缺席及失败不改签。

已结算的未发布 v8 候选沿同一 operation 原模型、输入和预算进入下一 attempt 时，以当前指导重新分析及独审，再做 P1 细化与 P2 候选独审。旧指导下的 P1 批准、候选及组结论、依赖这些批准的返修依据不进入自动批准或续审来源；真实历史 refs、failure、Native 请求、草稿和证据保持原样。此边界不改变已验证、正在 apply 或已交付的真实 Git/journal 恢复。

候选独审的已审来源校验沿 [[sync-input-composition]] 的原 v1 分段摘要核精确冻结选择；大范围共享 pair 时也保持原字节顺序及全部身份。

同一冻结 operation 的 code→spec 原生 P1 完整候选可复核本轮新提议的 code/derived missing_fact GAP。复用原 runner、request/session、fence、调用/返修预算和阶段 refs；严格核 original aggregate/local Git/独审、plan、readSet/selection、composed、完整输入与只读 Native 请求及正式结果。合法 repair 只派原 GAP owner 续稿并新独审，旧 accept 不改成失败；仍须当前严格 seal 和全部 P2 门。已复核的真实未知、冲突或无新发现保持原 blocked，冷恢复重验原结果而不重复模型调用；错绑定或无合法独审不能授予续稿。JSON合法但ID、边界或独立性协议未过时，在原预算下一attempt只续只读审查；previousReviewRef严格指向同operation较早的同候选失败原件，拒因和原输出仅在当次prompt现读，原owner批准保持。合法负例不走该续审。新 checkpoint 只引用已有结果原件和稳定身份，不重复归档诊断正文，不把临时诊断或草稿纳入产品 Git。

同候选 P2 协议续审只消费原 P2 格式诊断，不先复核 GAP 或加载 GAP 续稿；历史可选 GAP checkpoint 缺席不能触发新阶段。协议齐备后，普通与遗漏诊断只派实际 owner，保原未决 GAP 全部列；这些 owner 新独审并通过严格全图 seal 形成新 aggregate 后，才允许其候选 GAP 独立复核。各阶段诊断不相互增加写权。

P1 全图 seal、GAP 首次复核与冷恢复、完整候选 V1 仅从原 planBlob 的 [[sync-historical-coverage]] 描述构造同一逐 ID 冷验。完整政策摘要、真实 input/composed/candidate 与原收据绑定后才保留历史 warning；不读当前资源头、扩大 ready/coveredScope 或将其记成本轮已执行验收。P1 局部只收到原业务输入。

P1 输入只透传原 planBlob 已冻结的 contextVerifications，供 [[sync-partition-execution]] 的全图封口引用校验；局部模型和 V3 继续使用原 verifications 与 mandatoryTests。旧计划没有该字段时不读取当前 settings 补签。

候选独审未通过后的资源结算使用当前 attempt 的一份已认证阶段索引。每个局部生成或独审按原 resultRef 和精确读集、基线绑定取原结论；同次收尾共用同一选择认证，各组之间交还事件循环。原生 RPC 故障仍核真实停止和资源结算，暂停仍可在写失败结论前中断。

P0 后置回审先按实际受影响的冻结 owner 及 `refactor_business_meaning_changed` 发现筛选原轮。普通 P1 结构、测试绑定或审查诊断留在 P1。跨操作重验命中的 Git 草稿用原已认证 Native 任务的完整 targets 计算 owner，包括 P0 已审后才加入的规格叶，继续核原 schema、真实 Git 对象及保活引用。

Grok Build 的派发、候选和独审沿现有原生工作树编排。续用 Grok 格式拒绝前核对同一原生会话和 request ID。已停的只读复审在原候选下继续。

普通协调器显式启用[[sync-native-run]]的已结算工作树回收：completed及精确停止的failed/cancelled只在原请求/资源/Native和当前clean Git相符时正式close，原结果、错误、branch/archive、会话与JSON原件保持。P0/P1既有停止材料路径先完整认证Native/removed/request/owner/schema/保护面，再await[[archive]]临时checkout接缝；callback继续原physical/Git observer、capture及未批准provenance，空稿返回null继续来源顺序，观察或恢复异常亦只回收本次创建且经原归属证明的临时checkout。已捕获Git稿直接按对象冷读。dirty/未知停止保留，pending不改业务结果或预算；全程不启动旧Native、execution wake或队列，不增加扫描器或持久状态。

正式恢复复用同一回收入口，也检查本 operation 已 removed 但尚未 close 的原生工作树；仅从既有 attempt/resource 的冻结计划冷重放，完整请求、checkpoint、canonical 停止及 clean Git 门禁保持。removed 只结算容量，不独立授予删除；缺停止证明、dirty 或身份漂移保留，历史 failed 不补签。资源专用离线恢复继续禁止 Native/模型派发、队列和 execution wake。

只读P1返修的已审因果绑定与当前pending owner分开保存。正常重入即使已完成返修，也保留原readonlyOwnerRepair及其原readonlyBaseRef，历史latest repair-input已清空时只从同attempt已认证历史取最近完整绑定，不改旧CAS或以较旧绑定覆盖冲突。已审返修whole缺少该因果或与原owner/候选/独审不符时明确拒绝，不能回选较旧正文。

普通暂停恢复若没有新的修复输入，只能从原每组独审的冻结input或accepted provenance承接原诊断上下文。除此字段外完整当前输入须一致，再沿原Native请求、摘要、候选与停止原件严格认证accept。新修复输入、业务变化、缺证或漂移仍失效，不向fresh模型补旧诊断，不忽略repairContext或弱化digest。


事实继承资格通过既有checkpoint回调按acceptedRef精确命中本owner原local，逐字核完整changes、partition身份与批准状态，并复用elaborationGenerationSource认证原Native/Git来源，取实际generation attempt的V5而非复制wrapper的版本。new、prior重建和saved/accepted缓存共用此资格；当前V5、任意历史changes或草稿内容不能单独授继承权。原relatedIds只授权新差量，已批准旧事实只能作为确定值保留。

普通path#ID只读review诊断将已验证的原finding.affectedIds原样保存到既有ContractFinding.relatedIds，prose定位继续保同owner结构化映射。loadReadonlySpecRepair仅将已有relatedIds投影到已认证prior.changes的本owner唯一ID，原ReadonlyOwnerRepair/CAS保完整全局IDs及完整message；外owner-only为空但不删除finding，未知ID仍在完整原件门拒绝，局部不可见兄弟不当全局未知。[[sync-elaboration]]仅从该精确generationRef/reviewEvidence认证的当前readonlySpecRepair消费typed IDs，不从累计修复消息推断权限。旧已冻结诊断的relatedIds缺席不补写、不授事实权：冷验只在重算derived对照值中按saved对应finding的原始字段缺席窄投影该字段，随后仍完整canonical相等；已存在relatedIds及任何其它差异均不得忽略。同attempt的saved诊断只有在derived按原缺席投影后全部来源/候选/owner/reviewEvidence仍完整canonical相等时保原形状，来源不同明确拒绝。正常新attempt可从同一原合法review重新派生带relatedIds的新诊断，不改旧saved请求、原件或摘要。V1–V4及字段缺席不取得事实权限，旧V4的VERIFY续修提示保持。新V5事实资格参与返修inputDigest与缓存身份，普通无repair输入沿原摘要承接兄弟；旧批准owner按其真实sourceAttempt的原protocol重建输入冷验，只有新返修输入使用V5。writer33在任何写入前拒绝旧writer。

V3 正常运行、普通 recover 与 resource-only recover 共用可信注入的 [[verification-transport]]，不在 coordinator 重建远端执行器。原 operation/fence/attempt/runId/candidate/resource/receipt 保持；实际远端 evidence 仍需 V1/V2/V4 与当前写权才交付。resource-only 仅关闭和排空原绑定，不上传/create/start，不能用手工环境诊断替代正式 V3。

当前有效 attempt 的 V3 `recovery_required` stage 是待续观察，不是可永久复用的终态。普通重调度沿同一 [[verification-executor]] 资源桥恢复原 run/resource/checkpoint。原候选、请求、deadline 和失败 CAS 不变，新观察另存 stage，不为恢复重做模型或新建 run。原 deadline 已过的 planned 仅经原 target/daemon 的 closed、effect 排空及精确不存在结算 timeout，再确认 staging 清算后 removed 并沿原失败策略处理。不借用户取消赋予停止证明。锁未排空、未知 effect、身份失配或缺失 receipt 时仍 recovery_required 并保容量。此重入只处理当前明确 V3，不扩大历史资源回收为停止当前 Native。removed 重入只读原结论，不访问 driver/SSH 或补 checkpoint。

全局P1存在仅分析分区时，首次封口、封口返修及同operation的V1来源恢复重新核原P0 whole wrapper、原读集/基线、冻结计划与各区真实原件。跨attempt承接沿严格更早的正式provenance定位原分析和独审，复算独审覆盖及精确摘要。真实P1和认证的仅分析P0在原计划上互斥且完整，后者没有返修writer资格。同operation的code_to_spec即使原V1未通过，也只凭同P1原件造成的精确null扩域恢复原计划；V1候选及后续审查仍须真实重验。原P1局部输入、派发及V1–V4和交付门槛保持。

新的有效fence可沿原严格较新来源顺序读取已认证且正式stop/removed的精确物理JSON草稿；ZCode另须[[sync-stage-worktree]]规定的原精确turn.failed，原canonical cancelled不单独构成拒绝，普通暂停的turn.completed/turn.cancelled不取得此物理资格，既有正常Git暂停材料政策保持。P0保existingDraft来源截断，旧物理稿不因晚observedAt/mtime覆盖后来正常Git稿。仅owner draft可dirty，所有原request/dispatch/Native身份、source/tests/schema/context/index授权外变化及当前fence/lease/CAS门保持。新checkpoint仅记approved:false、sourceKind:physical_draft、原Native/stop引用、observedHEAD/tree、indexSHA与含原文的JSON材料CAS，不追补旧witness或将文件伪称Git稿/Native final。原errors及repairDiagnostics继续给新seed；P0 review仅续审且保原ready分析。P1通过内存binding/readonly seed/inputDigest/existingDraft回调精确定位旧稿真实Native attempt/round，仅严格较新的物理来源可替换；新旧程序可信readonly overlay按精确path/mode/OID投影比较，其余保护面不变，并完整保留原errors/冻结诊断；原文经真实Agent正常提交、原JSON/schema/业务/独审后才有新draft身份。writer27保护此准入，不授额外自动重试。

P0 分析沿较新来源及普通正式 retryOf 换模型时，canonical failed 的 Claude 原稿仅在原 failed 观察、精确完整派发、removed checkpoint 与正式进程组停止及 [[claude-structured-runtime]] 的退出投影全部认证后进入物理观察。通过原 owner、输入、策略、选择、原 seed、schema、工作树保护面及当前 fence 门后，将精确未提交的原字节作为 physical_draft / approved:false 续入新分析 seed。此来源不进入已提交草稿路径，不能填 ready 或继承独审。不改原失败、Native、Git 或 CAS。 新请求 reserve 前先冻结该物理材料的原件引用及摘要。冷续重验同一原 Native 来源，再从冻结 CAS 读取同一字节。若同一分析请求的新 Git 结果已记录但尚未完成 schema 校验与 ready 写入，仍用冻结原稿重建该请求并重放其已结算 Native 结果。若原资格失效，明确拒绝，并保留已绑定请求及旧调用。已经 reserve 但没有此材料原件的历史请求保持原 seed 和请求身份。

P1完整生成的`ac-test-flow-binding-v2`、`ac-test-flow-review-binding-v3`与`ac-test-flow-review-verify-repair-v4`在本owner尚未reserve时，可沿同一较新顺序和原停止认证读取[[sync-stage-worktree]]精确已提交草稿。若物理托管文件与 Git blob 有差异，由原冻结 seed 的隔离重建与完整双读认证后才冻结材料。`stopped_git_draft`记录approved:false、真实commit/tree/OID和index SHA、原Native计划/检查点/失败及材料CAS。原错误和诊断随同冻结到当前owner/seed，冷恢复用同一材料CAS重放原请求。已有reserved而未冻结此材料、旧v1、缺字段及P0仍使用原准入。原Native/Git见证与批准状态不补签。 仅P1阶段与原派发均缺席时，新attempt冻结v4归属提示版本。已有阶段按其原版本重建，已有reserved请求不补字段。

P1生成的ZCode `session/events` 精确超时也可沿上述已提交材料准入。沿P0相同的原typed失败、正式派发与结算核对，由[[zcode-structured-runtime]]只读确认原turn成功、idle、closed及停止。原任务、owner、计划、schema、只读overlay和保护树仍须相符。只有同一已停edit的正常后代HEAD存在唯一指定草稿的实际更新、工作树和index证明该Git对象时，才将原字节及真实失败诊断冻结为未批准材料。无合格提交时继续检查较早合格来源，保留原失败；不得使用未提交正文、赋予成功输出或继承批准。下一真实生成仍须提交、校验并独审。

Grok 完整 P1 细化若在成功终态后逾期退出并正式失败，未 reserve 的同 owner 可沿相同已提交材料准入。原失败须绑定局部阶段、轮次、请求与已结算的 Native 资源，冷验原归档提交的唯一父及同树，并核对冻结计划、输入、源码、测试和 schema。沿原来源顺序保留最新合格草稿的原字节和原失败诊断；已通过的候选与已取得资格的续审优先。材料只进入下一次生成，仍须正常提交并重新独立审查。父接口、只读独审、未提交草稿和已有 reserve 的请求不取得此资格。

上述观察只从通过原请求和停止身份认证的 ZCode Native root 派生原树槽供 [[content-filter]] 字节核验。共用 filter root 指针不能代替原身份。无可认证树槽时仍要求物理字节匹配 Git 对象。

P0 只在本次 attempt 尚无阶段检查点和 code_behavior saved/reserved 派发时冻结 git-json-v6。已冻结的 git-json-v1/v2/v3/v4/v5、缺席字段及原请求保持精确恢复，未知传输在派发前拒绝。新运输沿 v2 正文和失败状态策略以及 [[sync-code-behavior]] 的只读自检，并在分析自检定位非 user:raw 验收变更的未变化只读来源；新 v6 另冻结真实方向并向分析和独审共享作者当前意图规则。新指导重新分析与独审，旧请求、原草稿及原批准对象保持。已审 wrapper 的指导从程序 analysis 原字段读取，历史字段缺席保持 v7；原 v8 字段不补签为当前 v9。真实草稿、审查结果、source/tests 保护及资源结算仍依原门核验。

P0 同次回放由当前运行 fence 授权。沿既有冻结材料规则重验原来源，按当前 operation、attempt、输入、派发键和阶段认证原 removed Native 编辑请求、结果与 canonical 会话，再交 [[sync-code-behavior]] 核对原 Git 与当前冻结任务。认证直接取当前完成的 Native 原件，也覆盖本次草稿保存前的中断。canonical 会话缺席或绑定失配立即拒绝回放，即使原 seed 与正常空提交的结果树相同。新 attempt 未登记完成原件时沿原续稿流程。请求证据保留操作模型与原派发的实际托管模型各自的身份。

新 Native P0 attempt 首次冻结 `behavior-draft-protocol` 时登记 `reviewCoveragePreflight`，供 [[sync-code-behavior]] 的独审现场自检沿原候选与当前 Git 评审稿核必审路径与变化 ID。历史已冻结协议及已有派发保持原提示。

仅新冻结的 Native P0 attempt 登记 `authorEvidencePreflight`。检查拒绝沿既有原稿修复预算，合法其他分区的批准与正式独审继续执行；已冻结尝试和历史请求保持原协议及绑定。[[sync-migrations]] writer74 保护该标记。

支持重复项自检的新 attempt 在同一协议检查点登记 `reviewDuplicatePreflight`。恢复已冻结 attempt 时按原字段生成请求，原先没有该字段的覆盖自检继续保持原字节；新 attempt 只增强评审自检，不改变待审分析和原批准条件。

新 P0 attempt 在首次冻结原 behavior-draft-protocol 时登记 exactChangedPathsPreflight，启用 [[sync-code-behavior]] 的分区分析越界路径自检。已冻结协议或已有 saved/reserved 派发时沿原冻结值，历史缺席保持。该标记只改变新分区分析请求的自检提示，原任务、草稿 schema、业务摘要和独审继续沿原绑定，重新派发的同 owner 可接续已认证原草稿。[[sync-migrations]] writer56 保护提示冻结。

Native git-json-v6 分区 P0 重续时，从本轮和正式已结算来源逐区核对最新批准。核验复用须回到原作者及独立评审的 Native/Git 原件，每一跳保持原 resultRef、冻结输入、计划与业务基线。首个新派发前持久记录逐区清单及计划摘要。已有批准项记录原操作、attempt、检查点、结果、当前业务输入摘要和复用来源或失效依据；证据明确失配记为阻断并保留原件。阻断清单随失败结果可查。软件版本变化本身不作为失效依据。局部预检不替代后续全树聚合、独审或验收。

显式 retryOf 只沿正式已结算祖先复用通过独审的局部 P0。冻结来源、输入、原意、计划、读集、业务基线、组合及局部 schema 和范围均一致时，认证原分析与独审、Git 原件和旧模型绑定，保存来源和原 resultRef。新操作只派发未批准分区，允许选择不同模型。原 attempt、调用、草稿及独审不补签。更早祖先因新准入被替代时，仍须重新核对已终结 attempt、活租约、资源和 journal 的结算。当前重新装配完整 P0；P1 仅分析资格及候选续验回到原操作复验该批准，全部当前封口和验证继续执行。

正式 retryOf 同样可保留尚未完成全图 P1 时已经独审 accept 的完整叶与父接口分区。沿既有已结算失败、取消及正式 superseded 祖先核对冻结计划、source、readSet、业务 selection、scope、组合树和完整局部输入；父接口分类及父子上下文必须相同。批准仍由原模型的实际生成与独立只读审查、完整请求摘要和 Git 草稿证明，原物理工作树已回收时从保活对象冷读。只保存原 resultRef 与真实来源，未批准 owner 使用本次模型继续；当前 schema、正文渲染及全图 seal 仍须重新核验。同 owner 较新的候选拒绝、错误或只读返修诊断阻止回退旧 accept，未采纳 settled 重验不得跨过去继承旧批准。历史字段、旧请求、调用及失败结论保持。

封口返修在复制载体找不到原Native生成时，沿同owner及同resultRef的正式provenance逐跳回到原生成和独立只读审查。每跳核原冻结计划、组合树、读集和业务selection，只承接严格较早且已结算的同操作轮次或正式重试祖先。草稿新鲜度以实际生成的operation、attempt及轮次比较，原批准与Git见证保持原样。

封口返修沿 [[sync-elaboration]] 的局部批准判据读取已审原件。纯 `implementation-review` 延后实现的局部批准须认证原 Native 作者、Git 稿、独审与实际递延发现，保留其 `repair` 结论。合法的待实现发现留在原全局证据，后续由实现和验收阶段处理。只读实现缺口继续作为 P1 阻断。较新的已认证返修材料优先。受影响分区的原 Git 稿与当前 owner、路径和 schema 相容时，沿原封口与局部批准定位实际生成请求，将原稿作为返修材料，无论原局部结论是 `accept` 还是允许递延的 `repair`。新 attempt 的细化草稿协议冻结发现路由和材料选择；旧协议字段缺席时按原请求重放并核验原返修锚。原全局拒绝及发现保持，按实际受影响分区重新严格封口。

同一冻结的正式恢复可越过已结算的 `partition_final_seal_binding` 前置拒绝查找原封口失败。该 attempt 必须与当前组合输入、基线、分区计划和 P0 原件精确对应，只含封口前的计划、P0 和协议检查点，且没有派发、资源、候选、验证或交付记录。保留该拒绝，继续严格核验更早的全局失败、局部原件与受影响分区。

同一 operation 的封口返修在新路由仅移除可递延实现发现时，优先读取同输入已认证的草稿；否则沿同一原失败全局封口、局部批准、组合树和原 owner 取最新正式结算且符合 schema 的真实 Native Git 稿。程序分别重算新旧局部输入摘要，重验原冻结路由、请求、Git 树保护面和唯一草稿。原稿只作为未批准续修材料，新候选仍需结构校验、新独审及严格全图封口。新派发前保存原稿引用，冷恢复重验并继续同一稿；已有请求沿原 seed。

P0 分析的精确 owner 请求首次派发保留前，可沿既有 Native 停止资格观察原正常提交，复用 [[sync-stage-worktree]] 的已提交草稿核验，包括从原冻结树重建的托管投影。全量保护文件、索引与原停止身份均通过时，冻结真实草稿 Git 引用及当前 input、seed、owner、schema。续入先读取该冻结稿，旧已保留请求沿原规则。原稿仍待新分析及独审，原批准分区和诊断运输协议保持原绑定。

[[sync-p0-review-challenge]] v2 批准及业务返修均使用真实产出独审的冻结 context 和 schema。冷验从原诊断 CAS 复算必审集合，要求与原请求及结果一致。覆盖拒绝沿同候选继续独审，同 operation 的其他已批准 owner 和历史 v1 审查仍按原依据承接。

同一 operation 正式暂停并恢复时，未 reserve 的 P0 分析可读取正常取消前已提交的同 owner 草稿。原 attempt 须已 superseded，原生派发须完整绑定实际 session/thread/turn、请求与 frozen policy。canonical 会话和 removed 资源保存原 cancelled/stop，且无 failed 观察或已发布成果。按 [[zcode-structured-runtime]] 核实同轮取消及正常退出，按 [[sync-stage-worktree]] 核实唯一允许提交的正常 Git 草稿、完整索引和工作区保护面，已归档时还须匹配原归档的父提交和树。原计划、读集、选择、组合树、owner、模型、任务和 schema 逐项吻合后，当前 fence 冻结原 Git 对象与未批准材料来源。若已认证的正常取消来源只观察到未提交草稿，保留原件并跳过该来源。按原顺序查找其他合格材料，无合格材料则正常派发新分析。ZCode 物理草稿仍须精确失败终态。重启时凭原请求、资源与公开取消原件复验，沿已冻结的 Git 对象重放本轮 seed。只有新分析正常提交并经独立审查才有新结论。审查稿、P1、跨 operation 和已有 reserve 但未冻结该材料的请求保持各自准入。

P1权限/绑定非法的独审沿[[sync-elaboration]]现有同owner repairDiagnostics重审原合法候选。续审保留原generation trace，不要求新review轮号存在generate；按真实session/thread/turn命中该operation原attempt实际dispatch，再冷验完整保存Native请求、原结果/summary摘要及Git草稿seed/result身份。只有当前局部完整输入与原candidate机械校验保持、原review重新判为越界/绑定非法时才跳过生成；旧seed排除draft的边界、原请求字段缺席、控制attempt跳过判据、预算/资源/取消及全图seal保持。多次续审与后续只读owner返修均追溯同一真实generation来源，不把新审查轮当新生成。

Codex 原生工作树独审的格式拒绝可按同一原稿续审。须核原生 thread、turn、原文、冻结 schema、精确停止及原候选的 Git 绑定，原拒绝通过 [[sync-checkpoint-evidence]] 冷验。

同一operation的P1已通过结构但未获得独审输出，若原独审因 ZCode `session/events` 超时或 Grok 超过原生退出观察期限并正式结算，现有 repairDiagnostics 只重开独审。单体及分区均冷验原检查点、完整冻结输入、组合树、readSet与selection；分区同时核原计划及owner。原Native生成请求、summary及Git草稿须精确绑定同一候选。失败独审须有原只读请求、canonical 失败及逐值匹配的正式 removed 和停止原件。ZCode 核已启动的精确 session/thread/turn。Grok 核原未发布的 session、正式派发、原生启动和停止原件、归档的原只读种子，thread/turn 保持缺席。原失败保留，当前fence只沿现有provenance引用原resultRef。全局失败记录前暂停时，恢复须有同owner局部原件及同样完整的结算证明。较新生成派发或不同生成来源阻止旧候选优先，同一生成的只读续审被暂停仍可续审。其他方法超时、生成失败、业务repair、未知停止及跨operation按原准入处理。当前独审仍使用冻结提示政策，原请求和检查点无需补字段。

ZCode 已结算的 provider 拒绝保留原 `unsupported` 结论。操作员显式暂停再恢复同一 operation 后，结构通过且尚未审定的 P1 Git 候选可沿同一接缝只续独审。[[zcode-structured-runtime]] 的固定公开错误投影只定位待核记录，其他 `unsupported` 沿既有流程。须同时核原只读原生终态归因、失败派发、canonical 会话、removed/stop 和候选冻结绑定。原件缺失、文件读取或解码失败，及身份、结算、候选绑定失配时以 `review_retry_binding` 停在新派发前。Git 进程启动失败和程序异常沿既有错误处理保留原诊断。新独审绑定同一候选、控制范围和模型，原失败、请求、Git 稿及生成追踪保持。此路径仅用于同 operation、同模型的显式恢复。

P1 并发执行因另一分区的协调异常停止时，已落地的局部检查点仍能提供结构通过的候选与原独审格式失败。正式暂停并恢复同一 operation 后，仅在冻结局部输入、原作者 Git 稿、原只读独审及所有原派发资源的结算证明均成立时，为该候选新派只读独审。保留原不支持结论、候选、作者追踪及审批空值。无 aggregate、原独审格式拒绝以外的失败或未结算资源不能自行取得候选批准；认证失败保持明确拒绝。

整轮因兄弟资源停止待证留下 `cancellation_pending` 时，正式恢复仍按本 owner 的局部失败定性。结构已通过且只读独审因格式失败时，沿现有 Native 停止与拒稿认证规则仅续审原 Git 候选。已预留的较新 owner 生成保持优先。冻结输入、原计划、owner、格式证据或派发资源结算失配时拒绝续审。

正式恢复核对同一 operation 的 P1 独审历史时，已被替代的 `unsupported` 尝试如果保留相同的冻结输入、分析和分区计划，所有资源均已结算，而且当前分区没有局部结果、派发预留或资源，可继续认证更早的同分区候选。已有本分区派发或局部结果保持历史优先。

P1 作者的 provider EPIPE 沿同一 operation 的显式暂停恢复接续未批准物理稿。先由原 attempt 的正式 `unsupported` 类结论和暂停后 `superseded` 证明非自动重试。分区可由同批另一 owner 的 `unsupported` 主导汇总，provider 资格由本 owner 的局部失败和 [[zcode-structured-runtime]] 原公开终态证明。原各派发资源须全部结算，本 owner 的 canonical failed 请求、模型、完整 session/thread/turn、removed/stop、输入、分区、seed 和 schema 逐项匹配，且没有原候选、生成结果或拒稿见证。沿 [[sync-stage-worktree]] 在原 HEAD/tree 等于 seed 时只读观察授权物理草稿，核对源、测试、其他路径和 index。 启用了分批编辑时，同一输入的当前 seed 允许改绑程序描述的本 owner 请求键和草稿槽。原编辑描述及 schema、只读上下文、源码、测试和其余 Git 对象继续精确匹配。原件以及原失败保持，当前 fence 只记录既有 `physical_draft` 未批准来源并复制精确字节。缺稿沿既有无稿流程，原件或保护面失配停止承接。新作者在该稿上续修并正常提交，照常执行结构检查和独立审查。其它 provider 归因、真实模型不支持以及未写出正式非自动失败的中断保持原材料资格。

授权草稿缺席且原工作区仅有其他未跟踪文件时，[[sync-stage-worktree]] 完整认证后按无稿派发。原文件留在作者工作区，新 seed 和证据使用原冻结输入。同一 operation 的已结算 provider EPIPE 作者若同时留下未跟踪授权草稿和其他未跟踪文件，且无受跟踪文件或 index 改动，完整认证保护面后拒绝该来源。被忽略的附属文件留在原工作区。另存原稿和原 Native、seed、index、状态摘要作为拒绝证据。该 owner 继续使用更早合格材料或从冻结 seed 派发。其他 owner 继续各自检查点。源码、测试、schema、index、身份或观察稳定性失配仍终止。正式跨执行器重试沿原严格材料规则。

操作员沿正式 `retryOf` 切换原生执行器时，也可承接同形已停止的 ZCode P1 作者物理稿。只从直接父操作的当前正式失败 attempt 认证原稿，原操作和资源均须已经结算。原冻结输入、意图、政策、完整计划、读集、选择、范围及影响摘要保持，局部 P1、owner、精确 seed 和 schema 与新请求相同。用原操作的 ZCode 模型和原 Native 身份认证旧终态，由新操作固定的执行器收到未批准的原稿字节并重新提交及独立审查。同执行器换模型、多跳祖先、普通故障与 HTTP 429 不取得此材料资格。原生终态认证为 HTTP 429 时，即使旧通用失败记录未投影额度码，也跳过其物理草稿观察。旧请求和工作树仍留档。旧稿缺席沿原无稿规则，跨操作只复用已认证原字节和现有 provenance。

P1的whole缓存沿[[sync-elaboration]]同时核身份与当前owner范围。分区whole不直接继承ready，必须回原local input逐owner核缓存资格并重新严格seal；单体的当前saved与历史accepted入口均须消费资格结果。scope失效只放弃当前ready复用，优先沿既有草稿来源，必要时用已冷验缓存末轮Git稿继续，不丢JSON或改原reviewPassed/trace/ref，重新生成及独审后才保存新结果。

最终分区独审的程序字段格式失败沿现有reviewRepair续审同一候选。旧Native completed而程序曾接受的无效定位也只在原dispatch、request/input、plan、candidate、输出digest/trace及removed终态完整认证后作为未批准材料读取；不改旧status/resultDigest，不伪造rejectedOutput或Native失败。待处理只读发现必须先取得合法位置，格式错误先续该review组，已accept兄弟按原完整输入及原件严格复用；新稿校验通过的真实repair再回原唯一P1。缺原件、身份/候选失配、未知/重复affectedIds或错误path/ID不得因草稿续修扩大业务权限。原失败请求冷重建及已accept组来源重验从既有aggregate的p2SpecWritePaths恢复同一瞬态写范围，再调用共享请求构造接缝，不将可写owner套入只读定位约束。复用同一stage-worktree临时稿与现有refs，无DB版本或持久字段变更。

未批准P0/P1草稿、旧只读Native材料及P1后置分类质疑共用正式retryOf来源链：input/source、原意、policy、readSet、selection与scope精确一致，分区另核plan/owner，原JSON与当前精确schema匹配才overlay；所有stage、dispatch、Native计划/终态和Git refs均按所属operation/attempt认证。较新控制中断、无输出或身份未认证稿不遮蔽更早合格祖先；已认证且停稳的格式失败原稿仍可续修。换模型只采用正式新操作，不沿材料继承readyAnalysis或accept，新分析与独审必须重做；旧失败、wrapper、JSON、Git对象及摘要原样保留，当前fence只登记真实provenance。P1在生成本轮schema后通过进程内回调选源，不新增持久字段或DB版本。该迁接仅消费原v6 worktree read/edit传输协议；无worktree的旧frozen请求继续原历史恢复接缝，不热升级为新材料。已读取并核真的Git稿命中后不再求备选Native材料，字节、错误、标签与provenance保持同一来源。独审格式拒绝的final只作审查诊断，业务材料必须来自另外认证的原generation output，不能把review JSON当业务行。

后置P1 refactor_business_meaning_changed只向其原P0真实变更owner回审：每轮从当前operation或精确绑定的正式retryOf祖先已结算原round重算资格，核原analysisRef、readSet/selection/composed及分区plan/owner，旧行须与原候选beforeDigest逐字一致。无关P1漂移、非原affectedId、非本owner、缺失或错误引用以及AC/VERIFY不取得分类回授。精确质疑进入新P0输入身份，原已审whole及受影响局部不得直接复用，原Git/Native稿只作认证材料并重新分析和独审；同预算族、fence、operation、attempt/calls/repairs及deadline不变，已有reserved请求摘要不得重签。新analysisRef使P1依赖沿完整原binding重新生成及独审，兄弟P0仍按原唯一输入摘要承接；不承诺兄弟P1缓存不变。与该来源认证共用的P1修复诊断也接收已有rendered candidate的完整round.findings，且必须保持同owner、inputDigest及新requestKey，只作actualprompt诊断，不转成seed、不补写旧draft短errors或旧原件。

定位原P1阶段时，各分区在本次回审扫描内共享同一历史attempt的完整认证检查点，并保留各自的来源优先顺序与绑定校验。只读P1原件和草稿选源在同次恢复查询中共用历史wrapper视图，保持原operation绑定；当前活动attempt不进入该共享索引，重入重新读取，具体来源的Native与资源资格继续按原门认证。首次读取历史检查点和处理匹配阶段前，沿当前fence续租、让出事件循环并复核租约。

新P0按attempt显式冻结code-behavior-draft-v1，已有code_behavior reserved派发不补签。whole与partition的临时草稿continuation沿原stage/input/readSet/selection保存，分区另核原plan digest；来源由当前operation及正式retryOf祖先的已终结attempt统一枚举；续修材料跨operation不携readyAnalysis或批准，前述局部批准复用单独按原件认证；加载时记录原resultRef provenance，沿精确continuation-provenance核已校验分析及当前独审的原请求、summary回执、Native身份与真实Git draft path/OID/schema/seed/resultCommit/resultTree。业务摘要不包含非权威修复诊断，但真实prompt/request仍包含；格式失败沿原预算新attempt续原JSON，review格式失败保留此前已校验分析，业务拒绝仍重新分析与独审。已有只读Native格式拒绝沿authenticateNativeRejectedFinal核原请求/精确schema/input、canonical Native错误及已停止removed资源；旧累计诊断仅从原/当前任务的可复算结构化表示移除顶层repairDiagnostics，其余指令、业务字段、待审分析与只读seed、selection/composed及精确schema完全一致才迁接，认证仍使用原inputDigest；不因最新schema不符默退旧材料。只将原CAS文本和真实错误投影为下一真实临时输入，保plan/checkpoint provenance，不补历史draft或accept。

P0已校验分析准备独审时，正式认证及停止的历史独审物理稿发现精确 Git 状态越界，或 v2 Claude 的原公开历史快照缺席时，记录拒绝原因及原 plan/checkpoint，跳过整份来源，不从该工作树捕获Git稿或沿用批准。继续查找其他合格材料或发起当前独审，当前已校验分析保持。身份、停止、Git/IO、索引或竞态失败仍按原方式报错，P0分析和P1的材料门不变。

Grok P0 独审达到原生退出期限后，按 [[sync-native-run]] 认证失败原件及本轮资源已结算，沿当前 operation、预算与冻结输入开启下一 attempt。使用同一已校验分析的原 Native/Git 证据，只重派有此失败的独审；同批已批准分区保留，其他并发失败仍各自判定。失败独审保持未批准，完成 P0 需要新的独立会话通过复审。

Grok P0 分析在相同退出故障及停止资格下，沿同一 operation 的新 attempt 重新执行该 owner 的分析。原归档提交只有通过现有完整 Git 草稿认证才作为未批准输入。新分析正常提交、校验后才发送独立审查，同批已批准分区保持原件。

Grok P0 的分析或独审在任一分区逾期退出，经认证该派发已结算后，[[sync-partition-execution]] 继续调度本轮独立分区。失败原件保留并阻断全树 P0 聚合。协调器在本轮全部派发资源结算后，才按原故障分类和预算进入下一尝试。

P0 分析结果精确返回已有草稿的冻结 seed、没有新提交时，以可返修失败留存，沿同一 operation 和原预算重派该分析。原 JSON、原提交保护及独审门照常执行。diff 越权、原 seed 或工作树身份失配继续终止该结果。

P0仅续独审后得到合法业务repair时，最新continuation清除readyAnalysis，但继承的原分析Git稿仍沿已有continuation-provenance逐跳认证真实analyze来源，不能要求本轮存在未派发的analyze。每跳核同operation、已结算且严格较早attempt、完整input/readSet/selection/composed、原分区plan、来源resultRef与完整draft身份，终点保留原Native及Git/schema认证；恢复和保存仍采用最新语义状态与完整finding，不返回祖先ready。review草稿始终要求所属当前attempt的真实产出，只有旧稿搬运且新review cancelled/removed、没有新结果的较新attempt不能遮蔽已认证语义repair；不改变stage排序、历史字段或权限。

Grok 的 P0 分析因成功终态后未及时自然退出而正式失败时，后续同绑定的续修可观察原已结算并正式归档的工作树中的新正常提交。沿 [[sync-checkpoint-evidence]] 和 [[grok-structured-runtime]] 精确冷验原失败及停止，沿 [[sync-stage-worktree]] 核对同 owner、输入、受保护树、schema、实际 Git 差量和索引。仅续入原 UTF-8 草稿，沿原临时恢复路径读取，归档收据的唯一父必须是观察到的 HEAD，且整树相同。使用最新合格来源，保留原诊断和原历史，仍需新分析与独立审查。没有正常提交、无内容差量或未确证停止的来源不取得续修资格。

正式retryOf迁接上述分析稿时，原continuation的已完成reviewResult独立于父attempt根失败及partitionFailures诊断存在。即使父失败为环境/不支持且短errors为空，也须冷验该review的原Native/Git、完整input、精确schema、原analysisDigest与检查范围，将合法repair作为未批准依据交给同owner的新分析。新P0只引用真实Git独审结果的commit与path，旧运输沿原合同传具体finding。原review与continuation身份、owner或分析绑定失配拒绝迁接，不继承ready/accept，不补写旧原件。

new tagged whole current/latestApproved接受先核原source协议；单体用当前完整输入重核Git正文与候选绑定，分区whole回到既有owner缓存重放与strict seal，不以聚合缓存跳过各owner的实际Git/schema校验。source tag沿ref精确匹配的原provenance读取，不能由当前新marker反向补给legacy；新tag缺draft拒绝，无tag旧原件不增新门。

同一operation内，已通过结构的P1候选若独审以明确的格式/schema失败正式结算，且原完整拒稿有对应round和CAS，可沿原仅续独审入口。沿原输入、owner、P0、计划、较新生成和控制恢复门限认证原generation及只读请求。原失败状态、停止、正式dispatch、拒稿packet、CAS正文与canonical Native原件都匹配才授予诊断；原checkpoint的ref若缺席不追补。此前已续审的附件还须按原resultRef核回真实失败round及其正式Native/CAS原件。新fence只继承同一候选及原生成trace，重新派独审，不重新派生成，不改历史原件或预算，完整格式及语义门保持。

格式拒稿收尾附带的可选 `failedWorktree` 继续作为失败原件。只读请求的见证须与 canonical Native、正式 checkpoint 及原会话路径逐值一致，并通过既有 Git seed 校验，证明实际 HEAD/tree 未变化。同一候选仅续独审继续保留该见证、完整拒稿及原失败；原历史无见证保持缺席。见证失配、源码或候选变化、未知停止及非格式失败仍由原认证门拒绝。

分区 P1 的整轮曾因 `cancellation_pending` 归为 `unsupported` 时，正式结算全部资源后，可恢复同 operation 内已经完成独审但只因 `review_scope` 或 `review_binding` 被拒的局部候选。沿原仅续审入口核同一分区、冻结输入、P0、候选、较新生成及两份原 Native 追踪，原独审须有正式已完成只读请求见证。新独审前保留同一 Git 稿和原失败原件。尚未结算、已重新生成、结构错误或合法业务发现不取得该项续审资格。

普通 Native P1 叶按 [[sync-elaboration]] 判定为纯 `review_implementation_binding` 拒绝后，同 operation 后继尝试与同冻结的正式 retryOf 仅派新独审。核对原冻结分区计划、P0、基线、组合输入、候选摘要、原作者 Git 提交及 canonical Native 生成与完整只读审查，须有正式结算资源和原审查实际 Git 树见证。证据缺失以 `review_retry_binding` 阻止派发。保留原候选、作者、审查与失败；新结论照原结构和业务门禁。已启用 scope-v2 的父接口共用原件认证，历史父接口策略沿原冻结协议。

同一原件认证也适用于 Native P1 完整叶的纯 `review_scope` 或 `review_binding` 拒绝。普通可返修尝试和同冻结的正式 `retryOf` 都承接原 Git 候选。正式重试逐分区识别原拒绝，即使兄弟分区以不同原因终止整轮。每项报告发现都须由程序重新判定为范围或条目绑定错误。含有效业务修复的报告沿原修稿流程处理。原只读树含前次格式拒稿附件时，冷验该附件与独立审查原件的绑定，再派发当前完整只读候选。

新Native P1在首次实际派发前冻结`elaboration-draft-v1`阶段标记；已冻结或仅reserved的旧P1请求没有该标记时保持原prompt/schema/模式，不补签新协议。草稿loader与原严格accept/repairSeed loader分离：只从当前operation或正式retryOf祖先、已结算attempt、原stage/readSet/selection的对应owner读取Git草稿引用或旧认证原件的临时材料，父context导致的局部inputDigest变化不丢草稿，但不能复用旧批准。非权威材料优先保原精确partitionStage；只有完整baseline/readSet/selection原件经既有stageSelectionMatches证明同source、旧binding逐字保留且新增资源全null时，才可跨合法P1扩域继承正式草稿。无baseline的旧路径仍精确匹配，不向缺席字段补签；纯控制attempt没有正式draft时跳过，advisory不能补权。原owner/schema/path/ref/Git与写范围重验后，仅将原JSON字节overlay到当前seed，不迁旧树、旧摘要或accept。原件及Native身份、失败/候选/review字段不改写；当前fence只登记provenance。新草稿正文不成为JSON checkpoint artifact，不进入raw role；新增持久字段的上线须配套sync writer v22围栏拒绝旧v21 writer、停稳资源和完整备份，回滚恢复一致旧库及原Git/evidence/CAS字段，不靠删除marker。

resource-only入口按 [[sync-source-registration]] 使用专用raw Git登记元数据核原root/commonDir/input，允许失效continuity见证后仍清理；该raw路径不进入normal resume/admit/adopt/currentness/V4，不放宽业务物理权限或重放journal。

新agentWorkflow=native-worktree-v1操作显式给每阶段实际seed，P0=composed含受控raw，P1=composed/必要refinement候选加已审祖先并在独审叠加本轮Spec，P2builder=完整已审Spec overlay，独审=唯一实际candidate。seed由原冻结headCommit作parent的私有commit保活，不能从live WIP/index重建或闭包统一猜同一tree。模型结果/缓存绑定实际可见tree及任务prompt/schema。readPaths只保责任与currentness/业务验证，不限制代理FS读取；实际写范围、作者授权、原测试、独立会话、V1–V4、真实Docker、strictGit receipt、formal adopt/sourceSynced/canonicalSynced继续原门。code→Spec沿specOnly装配，绝不调用code_generate修验收。旧无workflow计划按旧固定协议恢复，不热升级其请求/摘要/预算。

实际目标的 code/related、代码来源和 AC.test 引用沿同一冻结对象清单展开为只读闭包；已有持久计划也在接入与执行读取时补齐该闭包，不改变 targets、writePaths、executionScope 或 policy。新增完整正文及真实 mode/OID/absence 进入新 admission 的 readSetDigest 和对应分区的 Native required 输入。只读父接口不因此扇出其它实现，程序读过不替代 Native 完整读取证明。旧 retryOf 若因完整读取闭包变化而产生不同 readSetDigest，仍由原 store 精确绑定门拒绝；不改旧 operation 或证明，不以只读为由重签摘要。新的正式操作通过新计划冻结当前闭包。

当前性与发布保护复用该原冻结目标闭包。新增 glob 成员只用当前快照的路径清单判断，不用 current/WIP 正文派生引用；比较实际原/现对象，不因旧记录的 readSetDigest 与新实现派生值不同而改写旧记录或误判 stale。commit 捕获继续排除后续 index/WIP，原树采纳的干净门保持。

成员清单覆盖原/现已捕获的 immutable、index 与 HEAD 树；字面引用的缺席也保留在闭包。旧持久计划的分区仅使用实际 readPaths 的临时只读投影，保证同一匹配器展开的完整正文进入局部分区，不修改原计划和政策。

同步 budget.mode=unlimited 的新模型请求使用 timeoutMs:null，表示不设置模型调用总时限；有限数字期限及旧记录语义保持。null 调用仍受独立会话创建、租约/心跳、显式取消/停止/关闭和可信 VERIFY/Docker 各自期限约束，不以大数模拟无限。 协调器从冻结预算唯一派生该值，unlimited 不再使用旧 callTimeoutMs 覆盖模型调用；分析、细化、生成及各自独审共同沿同一策略。

同一operation的分区多轮承接已通过的局部analysis及普通叶P1：只读较早已终结attempt的原stage，严格核原operation/input/policy、精确readSet/selection、完整plan/分区归属及当前真实局部输入的原唯一冻结摘要。analysis承接在code-behavior现有context摘要生成后、任何模型派发前进行，并核原独立dispatch身份；叶P1沿freezeElaborationInput及完整partitionBinding承接结构与独审通过且无failure的局部原件。规范implementation-review已经程序批准并完整转交P2时，复用[[sync-elaboration]]的统一批准判据，另核原生成及独立只读审查的完整Native请求、模型、摘要、会话身份与Git草稿；原repair结论、全部发现和deferred原件保持。普通repair、只读实现阻断、缺证或输入权限漂移不取得此资格；父接口与跨operation局部承接仍沿原accept门。当前fence保存原resultRef/fromAttempt provenance，review/traces及输入摘要不改写；未审、错误绑定及聚合全局结果不能成为局部成功。局部并集仍重新执行严格全图seal，实际candidate改变后P2独审及V1–V4全部照常，不提前交付。

只读候选续修来源的资格重验以原generation wrapper保存的readSet/selection恢复原冻结语境，再沿既有仅追加null资源的选择桥核当前合法性；后续已审P1新增ID不能让先前真实诊断失去资格，也不能重写旧wrapper/hash。真实原绑定改值、删除、非null扩展、source/input/policy不符继续拒绝；通用partition loader仍要求当前精确绑定。新whole候选的P2原生失败或再次语义repair都保留最新合法已审owner链，继续最终独审与V1–V4，不回退旧候选。

只读返修选择已提交的 P1 续稿时，原件必须绑定当前返修的完整局部输入摘要。普通 P1 已批准正文通过原只读基线进入返修。同一返修输入的真实失败草稿仍沿原 Git 身份认证并继续独审。已停止物理材料继续核对原请求和精确只读覆盖层，保留可证明的覆盖层变更。

新只读引用返修从原 V1 的 source 定位核实冻结源码中没有命名声明的真实文件，并在原 owner 来源检查点绑定可使用的整文件路径。已保留派发沿原检查点选择，原诊断与批准正文逐值保留。

同operation已审whole经过原composed、完整局部owner及合法null扩域证明后，普通P2失败沿原partition-plan继续，不因扩展后的readPaths重建分区身份或把局部analysis替为whole。历史只读诊断重验显式使用原wrapper的selection，默认局部loader仍核当前严格选择；接受缓存先验证传入selection自身完整摘要，不以store中的有效选择遮蔽损坏输入。旧原件、请求摘要及业务授权不改签，局部候选重新seal，后续P2与V1–V4保持。

并行分析异常等待全部在途分区结算，主错误不能遮蔽其它未知资源或不可修复错误。新P0分区检查点只保失败状态与身份，原原生故障从当前可信资源核验，原独审和草稿沿各自认证来源使用。旧已冻结运输按原合同保留原proposal、校验及review诊断。只有全部错误均属于原允许的业务/结构修复，或原生接缝已精确确认notStarted且terminal→removed的SettledSessionCreateTimeoutError时，才进入原attempt/calls/repairs及绝对deadline内的有限自动修复。普通timeout、未知/未结算资源、绑定及保存错误不因此取得自动续修权。旧已冻结运输的相同operation经明确pause→resume启动的新attempt时，仍可从该operation、同摘要的分区失败stage恢复 `behavior_analysis_invalid` / `behavior_review_failed` 原件，只按partitionId投影到对应分区；不把unsupported或其他基础设施错误作为模型诊断，不取得自动重试资格。下一attempt仅向对应失败分区重送该区历史诊断，已accept区不被兄弟诊断改变摘要；失败原件不是事实或批准。

P2 的 V1 从核验后的实际 candidate tree 重建完整业务契约及必要代码/测试的 UTF-8 普通文件正文，并把同树完整 entry 路径清单交给 [[sync-frozen-contracts]]。宿主私有路径、符号链接和非 UTF-8 对象不进入正文；模型局部读集不代替全局结构图，也不扩大 Agent 任务、ready、写范围或验证政策。错误 related/code/one-govern 及真实全局覆盖缺口在生成修复阶段拒绝，不推进 V2、V3 或 apply journal。

派发 P1 时由同一冻结 plan.writePaths 和 mandatoryTests 派生显式技术写范围与只读测试文件清单，供生成及独审正确绑定新增测试；不改变原写授权、实际 scope、只读 oracle 或预算。

P4 接入在同一真实快照上冻结完整资源基线选择及实际执行范围；读取/保护集合、生成授权和写入/验收覆盖分别保留，不能用目录授权取得整个目录的写锁。资源选择参与组合与读集合摘要，尚未建立的基线显式为 null；既有 P3 操作按原冻结成对基线恢复；没有精确资源选择时保留原writePaths目录准入范围，只有精确选择接入才默认采用plan.executionScope，显式可信重试范围仍优先。后台观察和显式入口共用这一接入动作。

精确操作的当前输入判据比较完整物理身份/分支及实际读写闭包的 working、HEAD 与 index 对象；无关文件或无关提交不会使本节点证据过期，也不会进入候选。闭包内编辑、成员增删、index 或 HEAD 对象变化仍立即过期。状态查询、重试资格与交付 V4 复用同一判据，既有 P3 冻结操作继续使用完整快照 ID。

P4 派发先由应用消费真实 protocol FIFO 头并事务确认到持久 queued，协调器只按已确认记录与 revision 领取；内部有限修复/过期原 attempt 用显式 continuation，同一预算族不重置。未确认、前序或租约冲突返回 busy，不当成永久失败或另造消息。物理暂停由安全边界和 heartbeat 停止新阶段，结算真实资源后返回暂停位置，保持单操作 control 与检查点；全局恢复不能解除用户另行设置的单操作暂停。已登记 applying 继续原短写单元完整性结算。

P1 只把实际目标正文及其已审代码/可写验收路径、业务 ID 加入执行范围；只读上下文的声明不取得覆盖或写锁。新增资源由同一 fence 事务取得精确选择及租约，再从原不可变输入重组并绑定新 readSet。阶段复用保原选择与 readSet 证据：仅追加 null 资源且原绑定不变可沿用已审义务；真实组合字节变化或引入既有非 null 基线时，在原预算内重新分析。V1–V4、验证 blob 与 apply 均绑定最终选择。目标及退役历史按各文件的实际交付头读取，不能借另一个资源的全局最新交付作为作者来源。构造分区历史上下文时，协调器用[[code-anchor]]共享路径匹配器展开旧code/related/测试/源码义务并逐entry核对全局read授权；命中旧entry但超出冻结全局readPaths时明确拒绝，不能让局部glob投影绕过授权。

生成可独立并行；结构化生成响应核验后才取得同来源发布 mutex，冻结 [[sync-publication-base]]，随后独审、真实验证和完整交付针对同一实际组合树。只读上下文保持当前冻结 source 的 bytes/mode/absence，不成为模型写权。闭包外的已结算组件只作可继承交付，不进入本轮业务覆盖；结构 V1 使用完整候选图，生成意图的 after 只投影本轮 accepted 节点与 candidate.baseTree→candidate.tree 的真实业务 Spec 差量。before 保留已批准 P1 正文，真实改删但原未读取的 Spec 仅从 baseTree 补前态，绝不由候选反向补批准。未变 peer 不冒作新增需求或自动取得 VERIFY 登记；真实新增、修改、删除仍执行原意、业务项、schema 与冻结验证政策门。发布父树及 provenance 参与 contextDigest；恢复保原冻结父树与 journal，不读取 latest 换候选。失败或安全边界释放本机 mutex，持久门禁负责跨进程的已冻结发布次序。

复用现有快照、成对 composition、受控 request overlay、P1 elaborate、scope 扩充/租约、generation、真实 V3 resource 执行与 private delivery，不另建消息队列、契约图或事实数据库。原 source/composed/candidate 分开，policy/readset 内容摘要必须绑定 operation。读集合完整保留契约及 source/code/related/AC 测试全文，不以2MiB内联限制拒绝或截断。超大阶段正文由 [[frozen-context-reader]] 在正式派发摘要前无损冻结，各独立turn核完整读取证明，仍保原input/readSet/policy和总预算。host private、越界路径、目录未授权字节拒绝。

准入和当前性复核沿 [[sync-input-snapshot]] 批读冻结目标与授权读集的对象。批读仍按原路径顺序装配正文，逐项保留原模式、缺席和对象校验。重复对象只在当次批次去重，独立测试绑定及读集摘要保持。

operation 独立本机 kernel mutex 防双 coordinator；紧凑 stage checkpoint 只保存 refs、独立结果及诊断，不复制整张契约图。当前 attempt 在独占证明下重入稳定 requestKey，派发前原子计费、持久资源意图，完整真实结果/hash/独立身份保存后重放。lease heartbeat 贯穿原生长调用，控制/总deadline触发 Abort；旧 generation 只能结算真实资源证据。历史未removed资源精确恢复，未知终态保留 recovery_required，不假释放容量。

同一运行进入下一轮时，若当前fence对应的attempt已failed、superseded或settled，必须在任何异步资源恢复或后继认领前停止其旧heartbeat。活跃attempt的续租贯穿资源检查，实际失权、外部替换或取消仍沿原Abort门禁；不以清理旧timer恢复已失效authority，不改变租约、心跳、预算或未知资源阻断规则。

P1 已审结构结果登记所有未来业务 ID，包括 GAP/partial FLOW；ready/blocked 分区只隔离业务 ID，共享 paths 留 ready。无可执行 ready AC 不生成或写半成品；V1 仅容许已审 GAP 精确解释的缺口。未读继承 GAP 必须来自本轮已通过 partitionSeal 的同义原项和精确 finding，复用原 GAP 闭包分类；GAP及完整 affected 闭包不得涉及 ready 声明或 FLOW 步骤，其全部 owner 不属于本轮 accepted，且 Spec、治理源码、AC.test 等冻结义务在已审 composed、baseTree 与 candidate 的 path/mode/OID/absence 完全一致。缺证明、新增、改变或涉及本轮依赖的 GAP 仍阻断，不扩 scope/blocked/验证登记。generation 硬门禁保护 raw/全局REQ/AC/VERIFY、实际diff与独立oracle，V2使用不同会话；V3仅执行 ready AC 和 mandatoryTests 的固定命令/镜像；V4复采完整source、当前可信plan/readset与物理身份，一致才可交付，并于 beginApply 前再核。完整V1–V4 pass才 recordVerification(pass)，范围精确ready声明/完整FLOW，不包含blocked。

同一operation的局部纯父接口已通过结构校验及独立accept时，后代失败的新attempt只可承接较早已终结attempt的该interface_seed原件。原stage读取仍严格绑定所属attempt；专用承接须核同operation/input/policy、精确readSet/基线选择、完整partitionBinding及当前局部输入的唯一freezeElaborationInput摘要全部相同，且seed无failure、phase/status正确并保有独审accept。新interface_seed checkpoint即使没有基线选择也记录真实readSetDigest；缺失该绑定的旧局部原件不能跨attempt承接。失败/未审seed、旧全局seal及其他operation不取得局部承接权；在当前fence登记原resultRef及fromAttempt provenance，原review/traces不改写。所有子区继续读取已审接口，最终strict全局seal及V1–V4仍重做；局部证据不是raw、作者事实或全局批准。

新 Native attempt 的 P1 协议一并冻结 `draftRepairDisposition`。完整叶在正式恢复已有草稿时沿 [[sync-elaboration]] 投影程序已允许的后续实现诊断。已有协议及已预留派发继续按原冻结提示恢复。

新 Native attempt 的 P1 协议在首次派发前记录 applicabilityGuidance。已有阶段和已预留派发继续按原协议重放。新阶段沿 [[sync-elaboration]] 提示根级适用性范围并报告候选实收条数。

首次保存新 Native attempt 的 P1 草稿协议时，一并冻结 `reviewItemIdGuidance: contract-item-ids-v1`，由 [[sync-elaboration]] 投影到实际独审提示。已有协议和已预留派发按原字段恢复。跨 attempt 的候选续审仍沿原只读任务、候选和原件绑定认证，新审查使用自己 attempt 的冻结说明。

新 Native spec_to_code attempt 的 P1 协议冻结 `propagateAuthoredParentScope`，由 [[sync-partition-execution]] 在实际独审完成后逐叶派生影响证明。已冻结历史请求按原协议恢复；同一候选的正式续审沿原已审 P1 的政策重建，不将新资格补签给旧候选。

首次保存新 Native `elaboration-draft-protocol` 时冻结 `parentInterfaceReview: scope-v2`。旧 `true` 或缺字段仍按原冻结请求恢复。纯父接口沿新协议续审时，只在原分区、业务输入、候选、schema、Git、Native 生成及只读独审完整身份与已结算资源逐值闭合时承接。原独审必须全部为规范实现发现且正式错误全部为父层绑定拒绝。原只读树如有拒稿附件，只能沿同候选原 Native 失败认证的精确材料复核。后续真实生成派发挡住原候选承接。完整叶、旧批准和最终门沿原件证明。

分区P1失败时，跨attempt续修从相同operation内最近已终结、repairable attempt的对应partition局部原件提取repair_budget_exhausted候选、结构/独审发现、review与traces。沿原严格stage、完整partitionBinding、当前localInput唯一摘要、精确readSet/selection及policy绑定核验。仅当最近局部生成failed且只有一个完全未产出输出、候选、发现、review或traces的空round时，才可越过该同绑定原件继续查找最近更早的业务拒绝；该失败本身不是seed。局部checkpoint缺席、绑定不符、未结算、成功、needs_input/conflict或已有候选的基础设施失败仍清seed并停止回溯。最新匹配的局部业务拒绝才成为诊断seed，原elaborate/validateRepairSeed继续校验完整候选、追踪、review与具体拒绝，不因此改变自动重试资格。每个局部P1 checkpoint即使没有selection也记录真实readSetDigest；缺绑定的旧原件拒复用。当前fence保存原resultRef/fromAttempt及candidateDigest的repair provenance，恢复重建同一来源；不从聚合全树候选或其他分区借seed，也不跨operation或使用未结算/基础设施失败/已接受结果冒充拒绝。已accept纯父仍沿既有冻结结果承接，续修不是业务批准，新的局部生成、独审及最终strict全局seal全部照常执行。

失败通过新attempt有限修复，冻结预算、deadline及政策不重置，诊断不能升格为事实；环境unsupported、真正业务 GAP/conflict、未知资源恢复停止自动重跑。候选冻结后不覆盖；applying/receipt恢复优先既定交付，真实Git commit及DB未结算不会再生成或重复提交。仅receipt结算可推进成对baseline和deliveredScope，根有blockedReason保持needs_input/conflicted。

P2对该Spec没有实际写权限的只读装配late V1 anchor-dead按真实candidate、generation原件、nodeId/path及已accept局部resultRef绑定唯一P1 owner，阻止旧whole-P1及该owner缓存早退；不伪装P2独审contract-omission。 V1有效但真实code_review要求修订的只读Spec，同样按候选内ruleLocation与affectedIds核真实契约归属，再沿原aggregate与局部ref回到唯一P1 owner；保全全部局部及跨边独审原件。只有具体repair可进入此路径，missing_fact/conflict仍停止；已有可写P2路径保持。仅受影响owner取得独立历史候选JSON和V1诊断，重新生成、独审，其他owner原冻结输入、ref/review/traces不变；重新合并严格全图seal及V1，源码/tests的path/mode/OID/absence保护保持。旧接受、失败及receipt不可改写，无owner或输入/policy/readSet/selection/candidate来源失配拒绝。generation宿主元数据p2SpecWritePaths仅从既有implementationGenerationDispatch的allowedScope/readonlyContractPaths投影，绑定原stage/input/candidate，模型不能声明；该集合内的可写Spec仍沿原P2 anchor修复。旧无字段仅code_to_spec可严格推为空，旧mixed来源不明明确停止并保留诊断，不猜权限或热重试。相同冻结input/candidate/findings且对应owner没有任何新agent派发时停止零调用热重试；真实owner已派发但未修好仍可按原无限预算继续多轮，不新增次数或时间帽。

独审明确指向实际候选target路径后的expanded spec正文注记时，可按该真实路径和非空affectedIds路由prose修订；每个ID在候选中必须唯一且全部属于同一node/path，再沿原已审局部ref绑定唯一授权owner。保留原finding完整JSON及prose定位，不伪造#ID或业务授权；普通contract:path#ID原硬门、omission与可写P2路径不变，外来/未知/歧义ID、路径不符及越权仍拒绝。

行为分析将 [[claude-structured-runtime]] 已核终态的精确 `structured_output_retries_exhausted` 及 [[zcode-structured-runtime]] 的精确 `structured_output_format_invalid` 作为可有限修复的输出失败，保留原 session/thread/turn 诊断证据；不把普通 failed、unsupported、stale_result 或错误文本广泛改类。准入与单体/分区反馈筛选复用同一精确结构码集合，准入仍要求StructuredSessionError实例；缺码或普通Error仅声称该码不取得资格，原behavior_analysis_invalid/behavior_review_failed业务修复保持。严格格式失败的完整 code/message 原样沿既有 repairDiagnostics 进入新分析及独审，诊断中的字段说明或指令仍是未批准数据，不改policy/authority；分区只接收同一固定计划下自己原失败的诊断。新 attempt 前仍先结算旧 native 资源，未 removed 保持 recovery_required；全部独立派发消耗原 attempts/calls/repairs/deadline，不复用无效输出、旧分析或旧独审。

P1 续修种子仅取完整结算的具体业务拒绝轮（repair_budget_exhausted）。模型容量或原生执行等基础设施失败不构成业务拒绝，即使保留了合法候选、语义审查 warning 或 deferredImplementation 缺测试 error；除上文同绑定局部单空round的回溯外，连续执行及 checkpoint 恢复均清空旧 seed，在原预算/deadline/冻结输入内用新 attempt 重新生成及独立审查，不批准未审候选或沿用旧 review。此前真正业务拒绝的 seed 继续沿既有严格校验修复；无具体业务拒绝的种子仍被拒绝，取消及总预算耗尽不新增派发。

freezeSyncPlanEvidence复用同一canonical JSON排序，使planBlob.sha256严格等于policyDigest；接入直接保存plan引用，queued恢复不依赖另一个索引文件。派生authorProjection仅规范化已核canonical managed文本，真实snapshot不变；受控Spec输入与代码行为分析共用冻结计划和交付链。阶段result及嵌套refs直接checkpoint保活，不能只pin wrapper。

同operation/input/policy首个P1结构及独立评审通过的细化结果作为普通实现修复的冻结义务；code/V3修复的新attempt与进程重启复用精确结果，并checkpoint原attempt/result evidence provenance。真正绑定的contract-omission可经新P1结构与独立评审批准增补已明确原意的必要边界，后续普通修复冻结该合法增补链；稳定AC/ID/政策不被弱化。P1本身未通过时沿原续修语义处理；通过后清空失败seed，未通过旧seed不能复活。

initial与spec共享P2入口。旧无planBlob operation先claim持久unsupported，不借当前plan猜恢复。终态/controlled操作只精确消费自己的stopped FIFO头；有效queued头由应用FIFO调度，中央重入不把顺序冲突误报成永久unsupported，也不跳过有效pending。

受控Spec requestBlob必须绑定真实input/path；业务decision必须携带绑定原分析、具体finding与所选规则的裁决输入。仅来源标记不构成修改原意的授权；code/combined/reconcile通过下述行为分析和独立审查决定后续义务。

交付准备后beforeApply再核V4；input/policy/readset变化先以当前fence登记精确conflict，再抛原错误供private-delivery保留，不能变成笼统environment。deadline真实耗尽保存budget_exhausted；controlled/过期旧fence不能借guard重新取得写权。

运行及恢复只查询operation所属repositoryId的真实FIFO地址；不扫描global head后按仓库过滤，也不跨仓库运行另一项目的原生后端。

默认租约120秒，heartbeat最多5秒且小于lease，总deadline与预算不因租约调整改变。持权细化/生成阶段边界先renewLease门禁再setImmediate给控制/heartbeat一次执行机会，再核控制和fence；长native调用由heartbeat续约/Abort，已过期authority绝不能恢复。该窗口覆盖实际同步Git/Tree-sitter可信读取阶段。

显式retryOf沿真实operation链读取同source/input/policy/request的持久accepted P1证据；保留原approved contract/AC及原attempt/evidence provenance，不重新细化弱化AC。完整未采纳交付的正式重验是批准复用断点；其余情况只有链上从未approved时才P1新派发；新operation重新执行generation/V1-V4，不借旧fence或receipt发布。

复用带历史拒稿诊断的已审局部结果时，原resultRef和批准保持逐字一致。旧拒稿沿原操作认证及投影，遵循 [[sync-checkpoint-evidence]]。

跨attempt批准、仅分析分区认证、P0分类返修、P1历史草稿与封口来源及最终候选独审共用紧凑检查点索引。当前轮内每份原历史完整核验一次，常驻查询只保根wrapper和拒稿SHA，选定结果按原resultRef加载。候选独审跨owner复用同一operation内较早终结attempt的视图，不缓存匹配结论；scope、readSet或selection变化后仍按当前绑定核原输入、候选、计划和Native请求。缺少本组评审stage时不再读取其评审输入或搜索接受链；有原件时完整认证保持。当前可变attempt每次重新读取，新attempt不继承前轮索引。P1草稿逐来源查找和封口按历史轮次、局部原件分段交还事件循环，让步后重核当前fence。并行owner共享同一次封口来源核验，使用结果前再重核fence。原Native身份、停止期限和正式资源结算仍按原策略核验。

P4 显式重试按原 operation 已审扩展后的 scope 及最终 selection 重组同一 readSet，复用原 impactDigest；冻结 planBlob 和 policyDigest 不被扩展结果改写。原严格接入事务仍拒绝缺失路径、改变义务或不匹配的读取/选择，不能以重试丢弃已批准的实现范围。

recoveryOnly在独占mutex后先于普通phase/claim运行：精确终止所有历史未removed资源，再仅恢复当前attempt已存在且绑定delivery的未settled journal。Docker恢复driver拒绝create/start，planned容器不存在保留未知恢复状态，不新建容器补齐。原生资源只以aborted既有请求桥取真实stop证据；无journal即使verified也不进入prepare/apply。错误返回recovery_required及诊断而不自动pause/run、扣budget或新建attempt；已有journal结算可登记真实receipt/原结论。

code/combined/reconcile及已共同验证基线上的外部代码差量、真实作者raw/规则差量、文本重叠进入 [[sync-code-behavior]] analyzing独审；不再以来源标记或Git重叠直接unsupported/conflict。分析完整binding核对后存同attempt checkpoint，派生facts/AC授权/nodeChanges作为执行上下文，不修改冻结plan/policyDigest。具有关联业务ID的真正conflict/GAP经既有dependencyClosure阻依赖，完整FLOW受阻但独立ready分支仍生成与四层验证，receipt覆盖不含blocked。

raw-only 初始化允许的空 affectedIds 不能被解释为没有阻塞。完整分析独审已通过且正式 checkpoint 持久后，若真实 blocking finding 仍未关联既有契约 ID，则在 P1/facts/生成之前按 conflict 或 missing_input 记录明确业务失败，保原 finding 完整正文及 analysis 证据引用；不把它转 allowed_change、补假业务 ID、生成 derived:undefined 或以空 closure 放行。该失败停止自动修复尝试，不增加 P1/生成/验证或 journal。无 blocking finding 的初始化仍正常交 P1；已有 ID 的发现继续使用原依赖闭包与独立 ready 分支机制。

节点移动以旧from正文为细化输入、新to为候选位置，完整规范node universe保持mintIds语义及业务ID连续。明确退役保旧新范围与负向测试义务；没有active AC时只有具体已授权退役AC仍执行固定命令及旧test ID才可推进，不靠空验收通过。retiredIds/decisionRefs仅真实receipt结算累计。

三种裁决作为新immutable operation进入分析，保旧分析/ref/具体finding历史，绑定新input/policy/readset独审。只有adopt_behavior保所选外部行为，keep_intent及new_rule按对应明确意图修实现；未选分歧不被顺便采用。分析、裁决与细化证据都进入contextDigest，V4仍核原source和当前可信政策。

原裁决分析的归属以真实analysis stage绑定定位所属attempt，取其composedInput作为同内容Git指针并核原inputId及analysis.composedDigest。合法null资源扩充可替换该指针的selection元数据但不改变完整树内容，不能把新composition证据配旧selection核验。临时传入行为分析的原读取范围由原冻结plan.readPaths及该stage原selection的path资源复原，不用当前扩充scope扩大原独审图；原计划仍须绑定旧policyDigest。不增加持久字段或把该图升格verifiedDelivery。

已接受契约为普通生成修复的冻结义务。独立code review明确contract-omission:path#existingID且通过已审路径/ID/affectedIds绑定时，保留失败candidate及已接受完整正文的refinement checkpoint，在同预算的新attempt回P1；诊断不是fact/批准。再次细化只补已确定原意下的新必要边界，既有REQ/AC/VERIFY及全部业务义务不被弱化；真正重大未知仍GAP。node生命周期与此路径独立结算，不能用修复扩大迁移授权。

行为独审完整findings决定阻断；用户选中过的历史ID不能清除新审查同ID发现。作者基准识别实际Git采纳的前次交付，明确raw/TR变更进入独立分析，交付回声不授权新业务。移动及公开删除沿旧目标/旧raw与新路径执行，生成读取旧verifiedDelivery全部AC作为退役历史，最后节点退役仍用旧固定命令及负向测试完成V1–V4。

已完整独审的rawIntegrations.expectedRaw优先进入派生P1 intent/targets，真实source/composed manifest仍作diff/readSet基准，不修改冻结plan/policy。原immutable作者patch在decision分析中按原ref重读，不能丢或冒作模型事实。真实作者新raw/明确规则驱动对应实现修复；旧代码行为不因曾符合旧原意就覆盖新用户意图，其余合法外部行为保持。

已批准 adopt_behavior/new_rule 与不可改外部 oracle 真实互斥时，独立 code_review 的 oracle-policy:decision:<stableDecisionId> missing_fact 复用现有 needs_input 停止路径。程序核当前 immutable requestRef、实际 mandatory testPath/testId/verification 定义、现有 decisionAuthorizationErrors 的所选范围，且旧/新适用 RULE/TR 确已改义。错误裁决、非登记测试、未选规则、未变规则或 keep_intent 均为 review_invalid，不能泛从 V3 nonzero 推断政策冲突。有效失败 code 为 oracle_policy_conflict，保存旧 oracle 内容摘要、精确测试/定义、裁决与规则、证据/反例，要求可信 owner 发布相容版本；旧 oracle 未通过，固定 whole command、全部守卫和原总预算仍有效。managed AC/test 演化继续原精确授权机制；不自动修改外部测试、不再造 checkpoint 或模型阶段。

普通 contract:path#id 引用不产生业务修改授权或contract-omission权限；有P2写者的代码/测试错误保持当前合法增补链的已批准完整P1正文，在原预算的新attempt修生成。无Spec写权的候选只有满足上述candidate_review真实来源绑定时才回唯一P1 owner重核，原作者契约授权门不变。live与checkpoint恢复均将每个实际 GenerationFinding 完整JSON存入现有 repairContext.diagnostics.message，保 codeLocation/evidence/counterexample，不嵌冻结全文或旧诊断递归体，不增加DB/恢复层。下一生成仍需新的独立code_review；取消/耗尽/终态重入不额外派发。

新遗漏权限在live、refinement stage及repair-input恢复复用同一精确path/existingID/affectedIds判断。旧合法contract:诊断不赋予遗漏增补权限：原批准P1保持，按对应实际generation checkpoint重新提取完整独审finding继续普通修复，不修改历史证据。新marker绑定错误、空/损坏诊断或未批准P1明确失败，JSON解析错误保原诊断，不吞错误或猜恢复。首轮生成仅将P1规范implementation-review的完整ContractFinding JSON加入既有repairContext；没有前轮代码产物时previousOutput为null，普通missing-test-*不灌入该诊断，不把P1 review升格为实现通过。

旧合法contract规则引用不要求被引用RULE本身包含于affectedIds；只读candidate_review的普通path#ID映射同样按真实唯一anchor定位owner，affectedIds须非空、无重复且每个ID在实际候选唯一存在，但不必包含anchor且可跨owner；只有contract-omission维持既有anchor成员约束。撤销旧细化权前，candidateDigest定位对应同绑定SavedGeneration，并逐项核完整finding与独审原件一致，再核既有path/ID。实际affectedIds沿已验证独审原件保留，禁止把旧marker转为新授权；外来路径/ID、来源原件不符或损坏证据仍明确失败。

冻结选择默认保首个批准P1，只按真实批准增补链前进：同attempt已有refinement的prior须完整绑定当前冻结结果，专用遗漏诊断须绑定现有path/ID/affectedIds，并由此前实际generation的完整candidate/digest及独审repair finding原件证明；增补P1自身仍须结构及独审通过。普通repair、旧contract:标记及未审/失败增补候选不升级义务。复用既有repair-input、elaboration与provenance，SQLite恢复及同绑定retryOf保实际选中增补来源；不新增持久字段或重开预算。


完整独审行为分析通过现有input/baseline/policy/readSet/composed绑定且analysis检查点已持久后，具体conflict立即由当前fence登记blockedReason=conflicted。它独立于后续P1执行结论：非法P1、执行失败或预算耗尽保原phase/failure/预算/evidence，不把候选升为合法义务，不抹去当前已审分歧的裁决资格。未批准分析或无conflict不得登记此原因。

已落地交付的成组补偿与正文编辑统一进入受控输入、精确基线、完整行为分析、P1、生成及四层验证。作者差量逐文件展开，删除不会被单 path/next 假设遗漏。补偿不直接写来源或自行产生完成状态；完整私有新提交、journal 和 receipt 仍是唯一交付结算路径。

成组受控请求发生节点迁移或删除时，明确 bytePair:null 的 Spec 路径用 immutable group.before 作为当前作者真实前置；before:null 的新增目的路径不冒充旧契约。它只补无基线时的生命周期原文，已有非 null 交付头仍保持权威，不创建虚构 BaselinePair、receipt 或已验证声明。固定旧节点全文进入 P1，当前请求中的同节点目标 raw 保持作者原意，身份及退役政策照常验证。

精确历史恢复核原receipt、节点与业务项；node tombstone沿原scope/head结算，生成及独审只检查实际业务readyIds，已审Spec节点身份另由路径和恢复授权保护。

恢复Spec自带VERIFY时，其原技术ID与node tombstone同样纳入已审scope/head覆盖并推进新receipt；generation/review的readyIds仍只业务ID。P1及当前可信verifications的argv/cwd/预算精确登记不变，restore不能批准旧验证命令覆盖新政策。

新 P0 不汇总同一操作或 retryOf 历次程序失败诊断。已认证的原 JSON 草稿仍沿原 owner、输入、政策和范围续修。当前业务拒绝引用真实独审原件，格式错误由原稿和精确 schema 核实。历史材料的来源、原请求及资源身份仍可核验，已批准结果的复用边界保持。旧已冻结运输沿原诊断读取合同恢复。

分区事实说明新增冻结符号链接提示前后的 P0 分析请求，可在原未批准草稿续修时匹配。由本轮冻结任务推导增加说明前的完整提示前缀，仅接受该前缀或当前完整前缀。任务、待审分析及原 Native、Git、schema 和 owner 认证继续使用原证据。原草稿按字节进入本轮临时文件，由实际会话续修并重新独审。

所有行为分析、细化、生成与各自独立评审使用 operation 的固定有效 model（历史缺省为 gpt-6.1-sol），遵循 [[sync-model-selection]]；恢复沿原结构化请求，模型不改变预算、业务权限或已批准 P1 继承。


新正式计划使用 sync-coordinator-v2，冻结 spec_to_code、code_to_spec 或 combined 方向及分区字节/批并行策略；旧 v1 持久计划、请求和摘要按原路径恢复，不补写新字段。[[sync-partitioning]] 在同一 operation/attempt/fence 内冻结工作分区，[[sync-partition-execution]] 复用原原子派发计费、原生容量、deadline、有限修复、checkpoint 和单交付 journal/receipt。每区稳定阶段键含 partitionId，完整原始结果持久后恢复不重复模型调用。

提交触发前态使用 plan.commitTrigger.before 的真实 InputSnapshot，after 为 operation.input；paths 是真实累计提交差量，首次全量建档 before:null。没有共同验证基线时，该前态只是旧来源，不冒充 verifiedDelivery。普通提交只分析实际路径残差，首次建档才纳入全部授权实现；直接受控 Spec 保存只把真实 Spec 差量当新意图，现存代码仍是只读实现上下文。V4 和派发前复采沿 input.captureKind 选择同一 commit 或工作区模式，提交操作不受未提交 WIP 变化误伤。

分区分析及独审只接本区完整三方来源、必要只读 raw/契约/代码/测试，不接全仓正文索引。程序核分区并集唯一覆盖实际 changedPaths，合并已审事实、授权、归属和原始证据引用，拒绝重复身份和写者冲突。P1 上层原意可在只读 context，只有局部 targets 获得写权；raw-only 根首次先细化并独审一次，再成为其他区的只读上下文。新叶按真实 codePath 唯一归区，P1 完成后另冻结新增业务依赖及最终审查覆盖，不改变原分析原件。

spec_to_code/combined 各区并行产出结构化补丁，程序核本区读取、scope、Spec目标、不可改oracle及唯一文件writer，沿原 publication-base 保护与 CAS 确定序冻结一棵候选。所有局部及跨区边独审绑定同一最终 candidateDigest，V2 明示各原始独审及覆盖集合，不合成不存在的全仓模型review。code_to_spec 不派 code_generate，只装配 P1 已审Spec；程序核最终source/tests对象与真实输入逐字/mode/absence一致，发生代码组合差异就停止，不能反向改代码或测试。代码方向 V3 失败不进入可写实现自修复循环。

启动前保存完整最少调用估计与原预算族剩余量，所需分析、P1及最终分区/跨边独审超预算时明确拒绝，不少算或免计调用。最终派发预算在真实GenerationInput构造后、任何文件规划/代码生成/最终独审派发前，与runner复用同一局部及跨边输入投影，精确列requiredKeys和planningIds；按实际readyIds和历史owner退役义务计数，不凭边端点活跃或scope中的恢复node/VERIFY技术ID增加虚构调用。两端各有独立ready分支、跨边义务全被GAP阻断时，保留真实契约边但不列未派发的边独审。已审纯父接口不列虚构的本地代码生成或实现独审，纯接口双端边仍保留在契约图及P1证据，不冒称实施审查；普通新叶、真实实施边和全部ready义务仍受原门禁。全局 V1、真实隔离 V3、V4、正常 hooks 和单 receipt 仍是完成门槛，局部结果不构成全产品完成。


code_to_spec 在 P1 即传递空实现写范围，保持所有源码与测试只读；不能将新的测试绑定延后给不运行的代码生成阶段。


首次接入没有提交前态；完整快照清单提供可读事实，不能等同每个文件均为待分析业务变更。initial 分区从授权源码及目标Spec建立发现覆盖；包配置、只读oracle与其他未变资料仍按声明作为上下文和验证输入，不凭初始清单单独创建业务writer。后续累计提交继续精确分析真实before→HEAD路径。
v2新功能的精确实现文件规划由 [[sync-partition-execution]] 使用同一runner和预算执行。全部提案经程序核原授权与唯一writer后，生成开始前沿既有expandContractScope为明确新文件取得精确租约和null bytePair，真实输入树内容不变时重绑composition/readSet，再startGeneration；恢复保持原文件计划，不重复规划或扩权。文件计划不能让尚未读的既有文件进入生成。最终V2只列真正有同candidateDigest独审原件的分区和依赖边，并引用fileWriterPlanRef；blocked或未检查区不冒充覆盖。code_to_spec仍无文件规划及代码生成。

显式unlimited预算使operation总calls/attempts/repairs与绝对期限无上限，deadlineAtMs=null；heartbeat、发布等待、V4及两处最低调用预估均只对有限预算核总cap。每attempt的P1仍沿一次生成加独审的局部机制，失败按原资格在外层继续，真实计数不省略；P1可显式无总deadline但每次Native timeout仍有限，默认120000ms或冻结callTimeoutMs。真正GAP/conflict、unsupported及未知资源仍停止，最终strict seal、Docker、完整独审及交付门禁不变。

行为分析自动缓存沿原sync-stage-v1 wrapper绑定guidanceContractVersion及resultRef。当前aggregate、历史aggregate与partition当前local均经同一stage读取门禁：原operation/attempt/input/policy/readSet/selection校验之后，旧或不同指导版本返回缺席并重新生成独审。仅当前指导下新Native已审结果或全部原绑定及同指导校验通过的拷贝可记录新marker，不能给旧analysis正文/ref补标升级。原不可变用户choice按analysisRef读取的历史来源仍用analysisStageBinding原校验，不等同自动复用；旧合法裁决、已验证applying/receipt恢复保持原链，不重新生成交付。

已核真的只读候选repair作为待处理诊断，由统一来源resolver在whole/local P1缓存前重建；同operation/input/policy、同candidate且对应owner仍为原acceptedRef时，后续原生失败、格式映射unsupported后的正式pause/resume、或无owner新P1的review accept[]均不能消除它。只有新的独立P1明确绑定该generationRef与acceptedRef并进入合法aggregate增补链后，才算处理；可经新生成与独审判定critic误读而保持正文相同。候选已改变或owner已有新的合法来源时不串用旧诊断；局部成功但兄弟未过时保持既有局部承接。其余owner读取最新合法whole的ref，不回退原诊断时的兄弟结果。取消、unknown资源、真实输入/权限/非null基线漂移继续停止，来源不成为事实或授权，不新增round/cache/DB协议。

待处理诊断的宿主readonlyBaseRef只由同operation/input/policy及合法readSet/selection的现有whole selector导出，记录当前装配基准；原source repair的priorRef/generationRef不变。新aggregate必须以该已批准base逐owner核对：待修owner明确响应原source，其他owner保该base的最新ref。未知、foreign或未审base不得接入增补链；旧记录缺此字段仍按原priorRef验证，不改旧hash。结算所需新P1两条真实派发必须属于原诊断attempt之后，不能复制早于诊断的会话/trace冒充fresh响应。

同candidate同owner有多份真实source时，只能沿现whole selector已批准的增补lineage查该source自身的fresh响应；响应B不能消除从未处理的A。若当前owner缺失或已换ref、但合法lineage中无A的明确响应，fail-closed而不回旧ref或静默清除。A曾在合法中间aggregate由新P1处理后，后续同正文B响应不会使A复活；lineage只为本次选择的原件引用，不新增持久缓存。

同候选V1已通过且全局P2未通过时，有真实normalized repair的局部原件可成为待处理诊断，即使aggregate因另一区原生失败呈failed并保留failure。资格仍要求已结算repairable attempt、真实候选/输入/policy/readSet/selection及完整独审trace/dispatch/source绑定；失败且无review的分区不制造verdict，不改成accept。其原failure与缺席review继续保留，之后完整P2重审、seal及V1–V4/交付门不变；unsupported/cancelled/needs_input/conflict不因此获得新自动派发。

P2局部/跨边accepted checkpoint跨attempt仅在同operation/input/policy/readSet/selection/partition-plan及完整candidate下承接；当前local input仅替旧requestKey后沿唯一冻结算法精确核原inputDigest，并核原normalized accept、reviewOutput、trace、dispatch及完整Native请求摘要。当前已有结果不被历史accept覆盖；保存原ref及来源provenance，并引用真实当轮局部输入原件；冷态重入精确恢复Map后仍完整重算，缺失或伪输入不具有承接资格。不补写旧hash或计假调用。混合历史accept与本轮repair时仅accept按来源重验，本轮repair仍须真实本轮独立派发。


whole P1 aggregate 的 stage wrapper 只在真实计算 strict seal 时保存当时 composedTree 与 composedContentDigest；同attempt缓存及跨attempt/retry提升都须二字段精确匹配当前真实 composed，缺字段的旧whole或异树whole不能直接成为当前封口。来源attempt可能已在扩域后先重绑新composed再记录失败，不能拿其最终composedInput替旧seal补签。原readonlyBase继续提供owner/provenance，局部输入及原件仍按既有摘要规则承接；不同全树时由原locals重建并严格封口，不强制重派未变Agent。null资源扩展桥与全局stageSelectionMatches语义不变，promotion仅复制已核原wrapper的composition绑定，不无条件写入当前值冒称旧proof。

正式retry可承接已结算且同冻结输入、计划和组合树的失败全局封口。零派发的原Native身份核验中断须有正式readonly-repair-provenance，逐项绑定原封口、受影响owner及其局部resultRef。该原件只为归属owner提供返修，其他已独审owner保持原引用，修复后再次独审并完整封口。已预留的owner只重放原请求绑定的返修来源。

正式重试可跨过多轮已正式结算的封口返修。只有原Native请求和checkpoint逐项匹配同一封口的owner、局部批准、诊断及请求摘要时，才接续原封口。较新的真实全树结果先核。已独审且输入相同的局部沿原批准复用，未批准稿按原真实生成来源继续。

原生实现分区因越权写入而正式结算、且尚未形成整体候选时，同模型、同冻结的直接正式重试可保留原 P0 和 P1。核对原计划、输入、组成树、原读集与当前授权、已审全图实际引起的空基线扩域，以及每个 owner 的正式 Native、Git 与独审。由原局部批准在当前输入上重算完整 P1 封口，必须与原全图逐值一致。候选与独审仍从实现阶段产生，越权稿继续由原分区写入门禁拒绝。

同操作在首次 P2 派发未形成候选便结算时，后续尝试可经自己的已审封口副本接回原正式父操作。副本所登记的 P0、每个 P1 owner 与全图来源必须逐项指向同一原批准，原计划、组合、读集和基线按原阶段复验。已登记的来源缺失或冲突时停止派发。额度失败按既有预算及路由处理，后续继续从 P2 进入。

在上述正式重试中，原区正常提交且通过本区写入边界的 `prepared` 稿可作为未批准实现材料进入本次候选。沿原全图封口、实现分区计划和正式已结算的原作者 Native/Git 认证，只替换当前完整构建输入的请求键，重算原任务和导入差量。匹配后保留原作者标识。本次重新核各区写入范围、全树结构、真实候选及全部独立评审，候选冷验再证明实际 Git 差量。V3、V4 及交付沿既有门禁。

同一 operation 完成原生周期进程观测故障的资源结算后，P1 按 [[sync-partition-execution]] 仅收紧下一次实际 P1 派发的并发。调度只看最近有 P1 派发的历史 attempt：其已被后续 attempt 替代且保有已结算的观测故障时串行返修，后续真实返修不再有该故障便恢复冻结计划的并发上限；新的观测故障仍可触发下一次串行。无派发或仅复用检查点的控制重启不消耗该次返修，也不重新激活更早故障。写入栅栏规则、预算、原失败及其证据保持，不新增持久调度状态。

只读 V1 引用返修可同批处理已认证的符号错误、缺失 related 路径及 [[sync-frozen-anchors]] 识别的精确不支持语言 source 诊断。诊断须属于同一实际失败候选，只给有错误的 P1 owner；其它完整性、业务、配置或解析器不可用错误沿原门禁处理。未取得全树批准的返修 attempt 可能已复制兄弟结果，后续查找沿精确同操作来源回到原批准，不以复制阶段的 readSet 或 selection 重签。

同一次只读返修的来源核验按历史 attempt 共用已认证的 stage 索引与批准依据，核对每个 owner 原件的 readSet、selection 和聚合归属。即时推导的诊断可直接进入当前阶段，冷恢复仍从旧原件重验其冻结诊断。索引不跨执行尝试，不继承写入权限。

Native 细化在原 attempt 的草稿协议阶段冻结封口诊断提示及只读 V1 引用返修的提示形态。新阶段使用封口目录入口、`actionable-v1` 历史诊断展示、本地默认导出提示和 [[sync-elaboration]] 的相同P1诊断共享投影。已有阶段按原字段、已有派发且无阶段记录按原缺席形态逐字重放。Native 请求绑定真实提示，已审结果继续按原业务输入及正式返修来源校验。

已认证 native_worktree_result_invalid 与既有精确结构输出失败共用分析修复准入和单体/分区诊断筛选；原 mode/seed/HEAD/tree/status 诊断只反馈对应分区的新分析及独审。原资源未结算不得重派，正式结算后在新 attempt/新工作树重做，不采纳或清理旧脏工作树。生成续修沿既有 attempt.failure 反馈真实 code/message；不增加权限或绕过原预算和独审。

P1的已认证精确结构输出失败沿既有已结算repairable attempt和原stage输入绑定回到对应owner；没有candidate也保存真实code/message/resultRef及末轮产物用于下一生成诊断，不伪造被拒候选或accepted缓存。局部分区还须匹配原partitionBinding、readSet与selection，诊断不串到P0或兄弟。新prompt绑定诊断正文和旧ref，业务local inputDigest保持；原预算、资源结算、只读范围、独审与最终交付门禁保持。

正式pause/resume或冷中断后expired running attempt被新claim取代所遗留的superseded且failure:null控制attempt，不清除其已持久P1 owner结果。仅当原attempt的composed/selection、partition-plan原wrapper的readSet/selection及analysisRef均与当前绑定一致，且该owner结果本身是当前认可的候选拒绝seed或无candidate结构化运行诊断时，才可直接恢复这份原件；没有P1结果的纯控制attempt仍仅在cancelled且无review/error finding时可越过，寻找最近已结算repairable来源。中间或来源的输入/分区/读取/选择变化、未结算或真实非repairable失败仍阻止继承。

单体P1同样允许越过上述纯控制中断：同operation不可变计划下，readInput由相同composed、selection及冻结读集合唯一派生上下文，真实来源whole wrapper仍精确核readSet和完整inputDigest；已有P0时须保同一analysisRef，没有P0则双方均须缺席。单体不要求不存在的partition-plan，不新增checkpoint或补写历史绑定。

已记录candidate的P1拒绝seed与无candidate诊断共享同一中断恢复判据；正式pause/resume及CAS结果写入后、attempt.failure结算前的冷中断，都不能遮住同owner原件。分区与whole都在实际派发前沿完整业务inputDigest、原stage/readSet/selection、composed及P0 ref核对来源；分区另核原plan/binding。原candidateDigest、output/原生trace、review和具体发现仍交既有validateRepairSeed重验，不能把失败候选当raw、facts或accept。新accept、业务结果、未结算或上下文改变均是继承屏障，原严格同绑定空round及capacity/lease失败行为保持；不新增缓存、持久字段或writer版本。

独立recoverSyncOperationResources只结算显式operationId/inputId对应的历史资源；当前canonicalRoot/commonDir必须与原冻结来源精确相同，物理repoId改变不因此取得业务连续性。复用原recoverResources(all=true)、精确Native/Docker receipt与CAS/lease桥，强制aborted，不执行runSyncOperation/recoveryOnly的业务或journal分支。绝不新attempt、dispatch/模型、Docker create/start、prepare/apply、receipt或journal回放；未决journal仅列出并原样保留。原operation/input、control、预算、attempt.failure、输出/候选/独审及摘要不改。资源停止未证实或计划损坏仍保未结算并明确诊断，不补新资源或假nativeStopped。

该独立入口的资源调用保持无execution-wake异步上下文，并以非持久选项让精确Native取消不主动drain队列；canonical事件、待投递历史、运行绑定与queue candidate刷新保持。普通runSyncOperation recoveryOnly及普通cancel默认wake不变。

全局partition_final_seal_failed的局部accept不构成全局通过。下一attempt只从同operation/input/policy、精确readSet/selection/composed及原partition-plan绑定的已结算repairable aggregate提取severity:error，沿真实局部resultRef及node/path/ID定位owner，并反馈其接口后代与实际引用依赖；无合法owner明确停止，不空转。受影响owner沿既有readonlySpecRepair诊断接缝重新生成及独审，保无关accept；来源全局候选摘要、aggregate/局部refs和原输出/review保持，warning不升error，不增加写权或改变原预算。相同candidate/errors且没有对应owner新派发时typed停止；真实新派发仍按原预算多轮修复。

下一attempt领取前的阶段认证失败，运行结果须返回本次捕获的精确code、message、kind及evidenceRefs，不能由上次已结算attempt.failure遮蔽；unsupported仍明确停止。没有当前可写attempt时，不新建attempt、不改签旧failure、raw或checkpoint；已有fence下的失败保存与暂停、取消、资源恢复和预算门保持。

正式pause/resume在绑定前留下的superseded/failure:null空控制attempt，仅当checkpointRefs/dispatchPlans均空、composed/candidate/verification/currentSession均null、publicationBase缺席且原selectionDigest与当前一致时可越过；它不产生授权、不补签绑定，旧真实seal仍须完整匹配当前operation/input/policy/plan/composed/readSet/selection。任何业务/会话锚、非空产物或选择冲突仍是回溯屏障，空attempt仍消耗原计数。

checkpoint扫描共用[[sync-checkpoint-evidence]]的typed证据读取接缝。新stage wrapper一次动作原子保存全部JSON材料与untrusted_final引用，raw不作为平铺JSON stage；先验证真实失败round、owner/source、原NativePlan/resource及canonical原生record，再排除raw的stage权限。历史无role raw引用逐字保留，已cancelled/removed但原格式错误和原文认证仍在的记录可恢复读取；未知损坏JSON仍显式报错，合法JSON伪stage原文也不取得权限。

P0 精确已结算的 ZCode native_turn_transport_failed 走既有本 operation 的行为分析重试。原 requestKey/inputDigest、已接受的 thread/turn、正式派发与 removed checkpoint 全相同，肯定 nativeStatus=stopped 且所有并发兄弟资源释放时，才与本轮其它可返修问题一同进入下一 attempt。已审分区保原 refs，未审区保原业务诊断并按已有草稿/ready 身份续修；无真实草稿则正常派新任务。旧 generic failed 不补分类，P1/P2 无新增自动重试。新专用码经过原 turn.failed EPIPE 证明后仍可沿既有 P0/P1 停态草稿入口观察真实材料。

P0/P1/P2 共用 typed Native RPC 已结算准入：仅当前 control/physical run、有效 fence，且原失败精确匹配本 attempt 的固定 request/dispatch/plan、局部 candidate 与 failed terminal/removed stop，才沿既有同 operation/input/预算开启下一 attempt。并发每个 typed RPC 故障均须证明；未 removed 兄弟或 unsupported/cancelled/conflict/needs_input 不能被一个已停故障掩盖。若并发来源同时含原failure.code=cancellation_pending与不可续修结果，RPC结算门先保该停止未知的原code/message及全部evidenceRefs，进入recovery_required；没有该码时仍沿原顺序选择不可续修结果，不把普通RPC超时一概提升为停止未知。unknown stop、pause、用户取消、过期 fence 和旧缺席保持 recovery/原控制语义，不重发旧 request、不解析 message 猜分类；普通格式/schema门和 initial code_to_spec 不调用 code_generate 的权限门保持。

只读 V1 返修可使用在正式重试祖先中真实生成及独审的同一已审 owner 作为原基线。先核当前已审 aggregate 的原局部 resultRef 及原阶段 readSet/selection；发生正式 null 扩域时还须核对应 scope 扩展和原计划范围。若原局部阶段所在 attempt 已完成扩域，须同时核同次已审 whole 作为扩域原件，并复用 [[sync-checkpoint-evidence]] 的同冻结树校验。沿原复用 provenance 逐跳核同一计划、完整组合输入、已结算祖先和原独审与 Git 草稿的 Native 派发。返修结论仍须本操作在原诊断之后实际生成并独审。

候选已通过V1而精确code_review结构格式失败时，包括同轮仍有合法普通 repair 或 contract-omission 的组合，先在同一冻结候选上补齐协议。续审从同operation的已结算原Native请求、合法P1批准链及validated candidate恢复原partition-plan身份，不因诊断或P1合法扩域重规划。原plan wrapper、digest及旧字段不改签；若计划冻结早于P1新增null资源，须核旧selection绑定逐字保留、新增binding全null、contractScopeExpansions的前后selection及evidenceRef精确来自同一已审P1、各owner原planDigest及composed tree/content不变。新增业务ID/Spec路径来自该已审正文，实现与测试路径只来自同P1的code/AC.test映射或原文件规划，均在原冻结权限内；非null/既有绑定、source/input/readSet/policy/scope/原意变化不获得承接。原P1局部完整输入/Git/schema缓存核验及strict全图seal仍执行，唯一候选重新经V1及全部最终门。

同候选的合法 accept 与 repair 共用完整输入、Native、schema、seed、输出及 trace 冷验；复用 repair 保留原未批准 verdict、resultRef 和所有 finding，不能伪装 accept 或授业务推进。仅格式失败组续原稿，先不改候选或派发 P1；各组协议完成后，业务路由消费全部正式 partitionEvidence，不以用于显示的首个主失败替代并集。普通只读事实与契约遗漏按精确 owner 分别沿原事实资格和受限 refinement 进入同一 owner 返修调度；未命中 owner 保留原 P1 原件。候选或完整读闭包改变后，不跨不相等身份复用旧批准。

generation 已完整保存、但收尾失租约留下 superseded 且 failure=null 时，不补签旧失败或收据。只有同 operation/input/candidate、原完整 requiredKeys 的唯一正式审查结果、原 plan/scope/P1、全部 Native 完成或格式失败原件及资源 removed 逐一成立，才可继续同候选协议或业务返修；零调用、无 generation 的中间控制 attempt 不取代该来源。缺 outcome、未知停止、未结算资源或身份漂移继续拒绝。单次恢复在已结算 attempt 内复用 stage index，不跨新的检查点、候选或控制状态缓存授信。

显式模型交接完成协议续审、进入本操作的只读 owner 返修后，若新 P1 候选的 V1 锚点未通过，先核同源原 P0 引用与当前返修来源，再按既有 V1 诊断路由接续该 owner 的新草稿。旧 P0 资格仅允许读取已认证分析；本次及父候选均不得因此取得续审资格。当前 owner 的最新批准、源码和测试保护仍按原门禁复验。

完整冷验在同一恢复内把真实格式失败组传给同 operation、同 attempt、同候选的续审选择器。已认证的组不再进行全树筛选；新独审前仍核当前完整输入和原 Native 请求。需要读取历史位置字段的原件时批读候选 Spec，每组间让出控制。旧成功原件的坏位置仍沿同一格式与原请求资格。

旧轮重复细化后，已有候选可能实际使用同一冻结输入下另一份完整已审P1。只在上述精确候选续审路径，回到生成该候选的原attempt，冷验其完整封口、原计划全分区覆盖、每个owner的Native生成与独立审查、Git草稿和原局部输入。当前完整局部输入仍须一致，重组后的全图P1必须逐值等于原候选所用原件；缺证或漂移明确拒绝，不回退另一份P1或重新派发生成。此候选继续沿原builder真实请求/Git差量、独审输入及V1–V4验证；普通实现修复的首个批准选择器及全局增补链保持，不把该来源变成任意最新P1批准。

格式诊断不加入全局repairContext；已有accept的局部或跨边独审仍逐项沿原完整输入、Native传输请求/schema/seed/模型/policy及停止原件核验。原Native请求比较复用资源桥的nativeConfiguration、内部effort与精准ZCode read policy统一冻结接缝，按原saved字段重建；新cli-config-v1省略同步内部默认high，旧请求保原字段和缺席，不向历史补默认。仅失败组取得reviewRepair原result/NativePlan/checkpoint引用；从原canonical record和failed→removed停止证明认证完整final后，在只读临时seed提供原回答及精确schema，要求Agent基于旧回答继续输出合法最终JSON。原文仍未批准，不抽取其中JSON、不补checkedIds/accept/receipt，不读thinking、不改业务候选。旧GenerationResult及raw ref缺席保持；新独审、V1–V4/Docker/Git/adopt和预算照常。

该候选续审路径对code→Spec和Spec→Code共用；后者保原已生成候选与真实builder traces、file-writer-plan，不再调用implementation_plan/code_generate。原builder与成功review共用正式Native结果冷验，按原请求键冷回放prepareOnly重核真实Git/schema/只读范围/完整局部输入及原preparedChanges，不制造当前调用；原候选Git差量供新结果记录，V1及原发布基树绑定重新验证；发布基树变化拒绝借旧候选覆盖新发布，最终V1–V4及原预算门保持。

多轮review-only续审的builder来源沿原review-plan-provenance追到真实prepared/Native所在attempt，逐级核同候选、原计划、file-writer-plan与builder traces；不把旧prepared复制成新派发。成功续修组的原输入同时沿accepted-review provenance.inputRef恢复，跨兄弟失败仍保自己的原reviewRepair/请求与Native结论。预算预检只计已认证必须重派的失败组下界，实际缓存失配和新调用仍由原reserveDispatch逐调用硬限，不重置或扩大预算。

合法scope分层证明：业务ID/Spec路径由同一已审P1的扩域原件负责，实现/测试路径可由同P1已审code/AC.test映射负责，或由原file-writer-plan及其逐owner proposal/trace/派发负责；最终完整scope必须精确等于两层实际并集，原binding逐字保留、新增binding全null，前后selection沿既有扩域记录相连。不能把代码路径伪归P1、忽略额外路径/ID或借非null漂移；已完成且精确证实的scope步骤不对同一P1 evidence重登记更宽集合。冷builder逐组沿既有renew→yieldToControl→renew让心跳/暂停处理，保持生产lease和预算。

正式 `retryOf` 遇到原已冻结完整候选、全部P0/P1/生成及最终独审已认证，而唯一V3 stage在资源登记前以 `verification_unsupported` 结束时，沿原关联操作直接续验。直接父操作必须failed并经正式retryEligibility；同parent重复request仍沿原store幂等归并；正式retryOf最新失败后继时，无candidate的中间记录仅在同input/source/request/origin/model/plan/policy/impact/readSet/selection/scope/composed逐跳一致、所有attempt已结算且零调用/派发/session/candidate/verification/publication、无delivery/journal/live资源或租约并保真实failure时，作为无批准的空后继回溯。失败码不授资格、不建错误码名册，不补candidate或旧checkpoint；最终提供完整生成及独审原件的祖先须是原V3前置unsupported来源或下述可认证的实际失败来源，全部Native/Git/P0/P1/P2/V1再冷验。未认证的中间进度或绑定漂移明确拒绝，不静默从P0重做。更早祖先仅允许正常准入沿严格retryOf链派生的superseded，原failure及输入授权保持且重新核无活租约/资源。所有来源attempt已结算，无验证结果、journal、活租约或未removed资源；原unsupported CAS须由该attempt的V3 wrapper和failure精确共同引用，原run从未登记verification资源。input/source/request、origin、requested model、policy/impact/readSet、业务selection/scope、composed和候选Git对象全部一致，ready须完整覆盖scope且无blocked范围。各P0原分析/独审Git与Native身份、P1各owner批准（复用[[sync-elaboration]]的程序批准查询；规范deferred implementation-review可保原repair与reviewPassed，不缩窄为字面accept）及完整计划覆盖、真实builder prepared/Git差量、最终各区与依赖独审原完整输入和覆盖并集均冷验；最终review集合必须由同一implementationGenerationDispatch按已认证完整P1、原全局ready/scope与计划复算，并与原认证partition-generation-budget的review键及aggregate成员精确相等；不能仅凭IDs并集或保留locals省略edge。partial、旧字段缺席或任何失配明确 `candidate_retry_binding`（已有来源认证错误保原code），不悄悄重新生成。

候选续验后继若零模型调用、零派发、唯一attempt已结算且无session/verification aggregate/交付/journal，可承载逐值相同的原候选回溯完整祖先，前提是全部实际资源由只读listResources枚举且均为当前候选、原run/attempt/generation/input精确绑定的verification removed。原export-intent/tree和真实export字节、计划载荷摘要及唯一acceptanceRuns重算的政策须一致；复用runAttemptVerification对已removed检查点的只读路径，禁止driver或checkpoint写入，逐项重解析原Node报告并核完整passed、零退出、无截断、created/terminal原件及原evidence摘要。远端v2另须原attestation、closed排空与所有effect真实settled、cleanup cleaned。缺报告、未知/未结算资源、未认证的业务失败或CAS失配明确拒绝；不按根failure文案授信，不把中间记录当新批准，也不补旧V3 stage或verification。新操作仍fresh V1/V3/V4/Git，旧失败及真实报告保持。

同模型的 `code_to_spec` 在 P0、P1、机械 V1 及最终独审已通过后，正式 V3 实际测试失败也可续验同一候选。来源和后继须保存正式 `v3:` 阶段，其完整结果须与原 created、terminal、removed 和按原政策重算的报告相符。失败引用指向唯一实际失败的命令，已运行的前序命令均有通过证据。原失败只证明失败和结算。新尝试沿原 Git 候选零模型派发，按固定命令取得新的 V3 结果。更换冻结输入、候选或模型仍沿原再验证和独审条件。缺少已执行失败原件时明确拒绝。此分支复用既有持久表示。

同模型正规 `retryOf` 通过原来源链、发布范围、候选 Git 对象及 V3 前置失败原件检查后，若原 P0 whole 与阶段 wrapper 均为过时 v8，改走当前指导的正常 P0/P1/P2 生成与独审，再以本次身份运行 V3。此资格限原候选和续验链都未进入实际 V3 执行，原操作的失败、批准、验证记录及资源不改写。旧 v8 在已有 V3 执行记录的续验链上返回 `candidate_retry_binding`，不派发新模型或 V3；显式继承预算的换模型交接仍按原资格在派发前拒绝。

续验与普通生成共用唯一V3/V4及private delivery路径。新旧publication-base各自先沿原operation/attempt/source、真实metadata父提交唯一parent/tree及原provenance完整认证，再比较实际parentTree/manifest/composed、原frontier/逐path来源与读写闭包；正常本次metadata commit因operation/attempt消息不同而变化，不替代对象或frontier证明。新attempt重新核机械V1与发布父树，创建自己的export、runId、V3/V4证据、verification和正常Git receipt；原P0/P1/V2只引用认证原件，不制造新调用、dispatch、审查或阶段wrapper，不复制旧V3通过。连续前置unsupported的正式retry链继续回到同一原冻结候选，每次仍须当前fence/lease/selection有效。新V3若出现真实行为失败，保实际失败。只读候选沿上述严格资格可再续验，需要修改候选时继续正常修复与独审。原失败、Native、CAS和Git原件保持。本路径只读取既有持久表示并产生既有四层结果与交付，不新增schema、writer版本或会话/交付系统；完整但未采纳的settled重验仍按下述原政策重新分析与独审。显式新requested model属于用户新选择，沿原正常retry重新生成与独审，不取得旧候选续验资格；同model原件失配仍拒绝。

对完整但明确未采纳 settled 交付的正式重验，当前 selection 仅保护 CAS；组合输入、真实读集、目标 before、P0/P1及阶段 wrapper 使用 retryOf 派生的原业务 selection，不将拒绝候选作为 verifiedDelivery 义务。跨此边界不复用旧 accepted P0/P1、generation/review/candidate；新分析和独审重建 owner 投影。原 Git/Native JSON 仍经原 operation/attempt/owner/schema/终态认证后作为未批准材料续修，不迁旧树或批准。

派发前owner×history、既有P0选择与失败诊断历史扫描逐项沿已有renew→setImmediate→renew边界真正交还事件循环，让原heartbeat和暂停/取消处理；让步后重读本项attempt，不跨让步复用认证快照。stage与partitionStage在同一次typed读取快照内选wrapper和result，保持原身份、guidance/readSet/selection及raw边界。不增加租约、预算、timeout或权限，也不以减少业务输入规避历史成本。

历史Native失败未存typed code或Git witness，不能向旧record、NativePlan、checkpoint或failure补签。只有当前有效run/new attempt、同operation/input/source/policy/readSet/selection/分区owner和业务任务绑定成立，且原owned edit已正式cancelled/nativeStopped、资源removed及stop原值一致，才可现在观察原工作树最新正常Git提交。原seed与当前阶段除本owner draft/schema外全部path/mode/OID/absence相同；schema/path、Git后代/clean及仅draft写范围均严格重核。原failed观察只在adapter完整认证actual missing structured_output及既有sealed history后提供新格式诊断；普通安全暂停只提供明确未批准Git材料，不赋format/final/raw。当前fence只登记新观察时间、原失败/Native引用、实际HEAD/tree/OID/正文SHA及未批准provenance，将原字节叠入新seed；旧所有原件逐字不变，不重发旧键、不继承ready/accept或重置预算。queued/notStarted、未有原生身份或尚无新提交的正常暂停没有可救稿，继续原恢复，不阻断新尝试。

已有认证draft不屏蔽更晚正式停止执行的最新Git观察。材料选择携当前draft作瞬态参数，仅当原正常Native/注入trace认证定位到该draft来源，暂停资源在既有retry来源顺序中严格更晚、原seed与当前业务树除本owner临时稿/schema外全部对象相同，且所有原材料门槛仍过时，才复制其最新正常Git正文到新seed。更老暂停、未知来源、不同起点及普通Native/material fallback不能覆盖已有draft；无更晚可救稿则保持原draft、错误与标签，不继承批准。该参数不进入业务摘要、旧请求或持久协议。

该停止Git材料接缝也覆盖ZCode：旧正式cancelled及有原failed观察的新canonical failed均须原request/dispatch/record、removed及stop全字段相等，adapter只读核原workspace/send/model/start/terminal与精确receipt，不要求成功history/final或改写旧Native。所有owner/purpose/input/path/schema、protected source/tests完整path/mode/OID/absence、正常Git后代/clean与当前run/fence/lease门保持；P0 在真实 Git 后代和 clean 认证后，HEAD 等于 seed 或完整 Git tree 等于 seed 均只跳过无进度，不授旧稿或成功；常规有真实树差量仅原精确turn.failed授approved:false的git_draft；下文P0已结算events RPC是唯一completed材料例外。仅打开exit.json遇到ENOENT时，coordinator在读取physical/Git新进度前跳过此候选并沿既有来源顺序继续，保留其他已认证draft、原errors、readyAnalysis和兄弟来源；不会因此读取缺证据候选。false仅表示存在完整exit但终态不符合失败资格，继续原物理/Git暂停政策；坏JSON、其他读取错误或存在但非法exit仍显式失败。原较新来源排序保持，不退回旧稿，也不把普通failed授为failedWorktree、格式或自动重试。writer26围栏保护该材料准入，NativePlan/structured策略版本不变。

P0 可跳过 Native 已封存但 Git 结果从未发布的 ZCode 历史候选。须认证原失败观察、完整派发与 canonical Native 身份、原 owner/seed/schema 及正式 cancelled/stopped/removed 结算。临时恢复后须重核当前 fence，再由 [[zcode-structured-runtime]] 逐字核对原完成封存。此候选不产生草稿、成功结果或 provenance，保留其他已认证材料并沿原顺序继续。缺失或不符原件仍明确拒绝。原 session、archive、错误和 checkpoint 保持原样。

P0已结算ZCode `native_rpc_timeout` 的已完成后取`session/events`超时可沿同一停止Git材料接缝续稿。仅原canonical failed的typed code与adapter保存的精确method/message同时匹配，且removed checkpoint原status/nativeState/failure及正式stop全值、原failed观察、原request/owner/seed/phase身份、原正式派发完整session/thread/turn与checkpoint一致且canonical record非空harnessSessionId与原thread一致，才由[[zcode-structured-runtime]]只读核对同turn completed/success、原idle身份与exit0/null/idle/closed/stopped。仅正常clean后代HEAD且唯一授权UTF8稿、原schema和全部source/tests/index/absence及当前fence/较新来源门成立才复制bytes为approved:false的git_draft；保原请求errors/repairDiagnostics和本次精确typed RPC诊断（重复值不追加）；不走physical observer，不从公开terminal取output/raw/ready，不附旧failedWorktree或改旧checkpoint/record。仅新分类在无terminal或精确同身份失败/取消时不读Git/physical并沿原业务重试；坏terminal或不符身份显式拒绝。其它RPC method、普通pause、未证停止及原exit缺失沿原准入，不新增持久字段或重试资格。

原failed资源观察不等于精准missing-final资格。原正式cancelled/stopped、removed及完整request/owner/input/seed/schema/path/source/tests/Git/当前fence门均通过时，实际原root的exit1/is_error:true同形错误投影可在新attempt将最新正常Git记为native-failure未批准材料；不要求错误发生前未封存的history，不判success/format，不补旧record/raw/final或退回更早稿。真正exit0/false缺字段仍沿原sealed认证，未知错误形状与foreign身份仍失败；普通pause和更晚来源才覆盖prior的规则保持。

原request/plan/init/echo/正式stop、source/schema与当前fence均认证后，实际干净HEAD仍等于原seed的无进度候选先沿既有分支跳过，再判断输出终态形状；不将无JSON的exit143旧失败误判为missing-final阻断新任务。该skip不代表成功或格式资格，foreign身份、未知停止/进程与真实新提交仍不得借此越过认证；exit143已有新稿不取得本轮明确exit1错误材料资格。

原生 `code_to_spec` 的明确运行选项 `recordUnverifiedCoverage` 只允许有原冻结 mandatory 测试的只读操作。P1 局部独审与全局封口列出未执行声明，V1 在真实候选按同一 ID 校验，V2 继续独立审查，V3 执行所有真实 AC 与全部冻结 mandatory 测试，V4 核对原授权与真实源。通过结果另外保存 `unexecutedContractIds`，这些业务声明不计入已运行测试。跨覆盖选择只可重用原已审代码分析与真实接口，完整候选续验须相同选择。
