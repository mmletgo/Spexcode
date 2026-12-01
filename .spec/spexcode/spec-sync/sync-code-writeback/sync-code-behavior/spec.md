---
title: 冻结三方行为分类与独立审查
status: active
code:
  - spec-cli/src/sync/code-behavior.ts
related:
  - spec-cli/src/sync/code-behavior-author-evidence.ts
  - spec-cli/src/sync/code-behavior.test.ts
---
## raw source

外部代码和两边同改应依据真实共同验证基线自动协调；文本重叠不是业务冲突，模型自身错误不能成为新需求或批准。

## expanded spec

正式同输入复审可沿绑定复用已经认证的跨冻结作者 Git 稿。复审诊断绑定当前分析和独审，不改原作者的操作、摘要和轨迹。

跨冻结当前常规 P0 独审的会话和线程也与原独审及影响复核隔离。当前审批和历史适用性分别以各自实际回复绑定。[[cross-freeze-approval]] 的作者规则投影只用于批准等价证明，实际分析和独审派发继续使用原冻结完整提示，当前作者草稿及证据预检按当前任务执行。

按 [[cross-freeze-approval]] 已证实差量仅涉及区外测试时，现行审查规则比较可用已核等价的组合树身份替代预检命令内的树实参。正式 Native 请求仍使用当前精确组合树和精确预检命令。

新原生 v6 P0 attempt 冻结 [[sync-code-behavior-author-evidence]] 资格，保持原业务摘要、草稿 schema 与独审请求身份。程序在校验作者稿结构之后、预约独审之前核对证据，旧稿须用同一冻结计划及源码重验。作者证据失败沿原 Git 稿返修，保留其他分区有效批准。

[[sync-p0-review-challenge]] 的非权威诊断仅绑定指定 owner 的新独审 Git context。原业务 inputDigest、待审分析及分析/独审 schema 不因诊断变化。真实独审可驳回质疑并 accept，也可依冻结原件给具体 repair。裁决与 findings 相互矛盾时仅续原候选独审。

原生 P0 的已校验分析经协调器认证可在正式重试中作为待审材料承接。分析阶段用本轮同一 schema 与程序门重校原作者 Git 稿，保留原 trace，按同一待审分析生成新的独审请求。新独审与原作者的会话及线程须独立。合法业务 repair 清除已校验资格，对同一稿件继续分析及独审。只有经过身份、覆盖、变更 ID 及裁决一致性校验后返回的业务 repair 才通知 [[sync-partition-execution]] 继续其他分区。保留原失败代码和诊断，审查绑定错误没有此调度资格。

正式 initial 的 Native P0 分区经 [[cross-freeze-binding]] 固定来源并取得 [[cross-freeze-impact-review]] 的复用结论后，可从协调器读取认证的旧 Git 作者稿。原稿以旧输入、分区、schema 和 Git 对象读取，再通过当前冻结输入的 schema、精确变化路径、事实证据、归属和业务授权校验。当前程序从原提案和当前冻结证据推导待审分析，保持旧提案、授权及作者 trace 原件。原提案不适用时，调用方可据明确类别启动当前作者。通过程序门后跳过作者派发，仍用当前输入摘要、完整范围、待审分析和独立会话派发正式 P0 独审。

当前续审每次重新认证同一跨冻结证明，独审仍绑同一待审摘要。当前 attempt 的已完成独审沿原 Native 请求和 Git 回执重放。格式、身份或覆盖拒绝沿同稿继续独审，只有已通过上述门禁的业务 repair 标记后续正式 attempt 转入当前作者返修。保留真实独审失败及原再派发规则。

P0 的唯一模型计划投影排除仅供全图封口的 contextVerifications 和 [[sync-historical-coverage]] 证明；局部分析和独审仍只接收本轮原 verifications 与 mandatoryTests，不取得历史未执行许可。完整可信计划继续参与 policyDigest，不删改 planBlob 或从实时配置补写旧缺席。

loadMaterial可返回异步材料，派发前await既有停止材料认证与正式归档checkout的临时恢复/观察/回收；恢复不启动Native。空材料按原逻辑继续，原Git/JSON字节与errors/repairDiagnostics不变，不能把关闭目录变成清空原稿的理由；原真实性、schema、保护面和批准门保持。

P0的精确ZCode `session/events` typed RPC已结算失败在原公开完成/idle/close/stop及完整正常Git单稿证据通过后，沿[[sync-coordinator]]既有git_draft材料接缝只续入原未批准bytes、原请求完整errors/repairDiagnostics和本次精确typed RPC错误；原诊断顺序保持，已有相同RPC错误不再追加；不以公开完成事件替代模型final、readyAnalysis、独审或候选批准，不进入物理草稿分支，不补写旧continuation/Native原件。原owner、阶段schema/上下文、来源排序及当前fence保护保持。

physical_draft是已认证停止owner工作树的未批准物理JSON材料，提示明确未提交、不是历史Git稿或Native final。仅其原bytes进入当前seed；沿同一来源保完整errors与repairDiagnostics（和本轮诊断逐对象合并），不覆盖较新认证Git稿，也不清除review的原ready分析。未使用此材料的已有请求诊断序列/字节保持，业务inputDigest、accepted早退及正常clean提交/JSON/schema/独审门不变。

旧contextTransport缺席的程序草稿请求，readCodeBehaviorContext只读其精确draft/schema路径与固定说明绑定的冻结诊断尾段。线性扫描JSON字符串转义及数组层级确定原errors边界，再核精确本轮修复诊断分隔符与完整JSON数组到EOF；字符串中的中文标记、括号、换行和嵌套对象不参与分段。返回原errors/repairDiagnostics完整对象，显式空数组保持为空；缺损、重复、错路径或非数组明确拒绝，不抽取模型正文或猜字段。非draft内联请求无该程序段时保持无草稿诊断语义。生成prompt、saved字节、业务inputDigest、accepted早退、Native schema/parser及writer26版本均不改；git-json-v1仍沿原Git指针认证。

既有 P0 的 contextTransport:git-json-v1 仍沿原冻结格式冷验。只有既有behavior-draft-protocol对象与code_behavior派发均缺席时才选择，旧对象字段缺席及全部saved/reserved请求按原prompt/tree/schema字节恢复，不补字段。分析与独审沿同owner/purpose的只读.context.json完整保存task、repairDiagnostics及原具体errors，独审另含完整pendingAnalysis（analysisDigest、analysis、newNodeProposals），不同拒因、旧JSON与findings均不截断或丢弃。prompt仅引用精确路径/SHA及原业务digest并保任务责任、直接相关Spec和自由仓库读取说明；临时context/schema不是业务checkedPaths。context与schema同seed只读，真实diff含其修改即拒绝。业务inputDigest/analysisDigest、原business worktree与accepted早退不含运输overlay，旧已审缓存仍沿完整原绑定承接；新prompt/seed另使Native requestDigest变化。材料冷验从完整冻结请求的真实Git tree读取显式context指针并核路径/SHA/任务身份，损坏明确拒绝，不信任宿主文件或fallback猜测。loadMaterial仍接原运输前语义，文件与旧inline只在既有材料比较接缝归一，不替历史请求改签。该运输改善不宣称已证明provider EPIPE根因或修复。

P0 的 git-json-v2 与 git-json-v3 共用正文格式。Git context 只承载当前任务与完整待审分析，修复诊断与具体错误正文在该运输中为空。失败检查点仅保留状态、类别及原请求身份。格式失败继续核对并修改原 JSON 草稿与精确 schema。业务拒绝以最新相关、经认证的真实独审原件为依据，任务只引用该原 Git 结果，程序不另封装提案、分析和拒因。原草稿、验收原件、写入范围、独审和正式结果身份保持。

P0 原生分析回执通过但仅返回冻结 seed 中的草稿且没有新提交时，记录缺少草稿提交的失败类别。已有稿仍经原认证接续，新请求沿用正常提交要求，正文无变化允许正常空提交。缺少新提交的分析不得交独审，旧回执不取得草稿或批准资格。

git-json-v6 在同一 operation 的运行中 attempt 重入时，沿 [[sync-coordinator]] 的原派发键复验正式完成、已移除资源与 canonical Native 请求及结果。原输入、Git seed 与结果提交、当前冻结业务树、精确 schema 及只读 context 均匹配时，重放同一回执并按正常路径捕获本次 Git 稿。已捕获稿须匹配本次结果，尚待替换的承接稿须匹配原 seed 中的对应 blob。已冻结的续修材料按既有规则验证原 seed 字节。首次完成而未保存草稿时，也按原请求重放。绑定失配时停止回放。作者稿须通过全部程序门才交独立审查。原派发、托管路线、调用计账与兄弟分区批准保持。重入重现原拒因，正式开启下一 attempt 后才将失败稿叠加为新请求的续修材料。

新冻结的 git-json-v3 只给分析请求追加草稿自检命令。命令只读当前草稿和任务，向当前会话输出未归类的必分析路径，以及没有新节点或实际重大未知/冲突的未治理源码路径。初始化覆盖全部必分析路径，包括 Git 内容与基线相同的路径。续修先检查原稿，提交前再次检查实际稿件。自检不写文件，不把诊断写入 Git、context 或检查点。正式程序校验及独审继续核真实路径、归属、证据与业务语义。旧运输的完整请求、业务输入摘要、草稿迁接与原批准身份保持。

新冻结的分区分析自检也报告 changes 中不属于 task.requiredChangedPaths 的路径，按原仓库相对路径去重，任何越界项均使自检非零退出。共享读取文件和未来实现路径不进入变化分类，必分析集合为空时提交空 changes。使用原草稿及同一冻结任务，检查只读，输出仅供当次会话修复。业务输入、schema、真实校验、独审资格及已审结果摘要继续沿原判据。旧冻结请求保留原自检字节。

git-json-v4 保留 v3 分析自检及 v2 正文，在独审请求尾段追加只读路径检查。以最初业务树及历史角色的精确 Git 树对象列出实际文件，排除仅存在于评审 seed 的协议和临时稿。只向当前会话报告评审稿中不存在的 checkedPaths，保留仓库相对路径原字节。由独审会话重新检查真实文件并正常修改原稿。命令不写文件，不填 checkedPaths，不持久化诊断；正式范围、路径语法、私密文件、必审覆盖、真实业务及独审门禁继续执行。历史请求及已批准来源保持。

新 git-json-v6 Native 独审的 `reviewCoveragePreflight` 扩展原路径自检，沿原 `task.requiredChangedPaths` 和同候选 `pendingAnalysis.analysis.changes[].id` 逐项报告必审路径遗漏及变化 ID 的遗漏、越界。空变化集合对应空 `checkedChangeIds`，需求 ID 与只读相关路径不产生行为变更。检查只读原 context 和当前 Git 草稿，诊断仅供当次会话，原正式独审门、业务摘要、草稿、历史请求和批准沿原绑定。

已冻结 `reviewDuplicatePreflight` 的 Native 独审自检还逐值报告重复的 `checkedPaths` 与 `checkedChangeIds`，每个重复值只列一次，任一列表非空时退出失败。由同一独审代理核对并修正原评审稿，继续原独审和验证。自检不改稿、不补检查证据；正式重复拒绝、已校验作者稿的续审资格及历史请求字节保持。

git-json-v5 沿用 v4 的分析覆盖与独审路径自检。分析的只读 context 另附冻结前后未变化且本区不可写的既有 REQ/RULE/TR 来源，使用正式验收更新的同一判据。分析自检逐项报告当前草稿非 user:raw 的 acceptanceChanges 命中这些来源的 AC ID、依据 ID 与所属 Spec；续修读取原 Git 草稿，在原文件核实后修正。实际草稿、context 与 schema 仍只由现有协议写入或保护。检查输出只用于当次执行，既有失败状态、业务摘要、草稿和批准的承接保持。user:raw、已改变的只读来源及所有其他授权条件继续由正式校验和独审认定。

git-json-v6 保留 v5 全部自检，在 Native task 中显式冻结原 v2 plan.direction；旧计划没有方向时保留 null，不从 origin 猜测。分析与独审共用一条当前作者意图规则：spec_to_code/combined 中由 authorChanges 的真实 beforeRaw/afterRaw、changedIds 与原 historicalRoles Git 对象证明的明确作者 raw/规则差量，就是当前用户意图；旧代码、旧测试和旧交付尚未实现新要求只表示待更新，不能独立否决该意图或再次索取同一裁决。该变化应在原写范围内作为 allowed_change 交 P1/P2，同时保留未修改义务与 VERIFY；独审若发现只把旧实现滞后当冲突，须返回 repair。混合输入里独立外部变化与当前有效政策的真实互斥仍为 conflict，重大事实未知仍为 coverage_gap，逐项举证并保留阻塞。code_to_spec 的 source/tests 仍只读，既有代码不产生作者 raw 授权，明确意图下的实现缺口仍为 readonly_implementation_gap。程序不按文字重分类、不清 findings 或 blocked，也不扩展 AC/VERIFY 授权。新 v6 以 guidance v8 和 direction 进入完整业务输入身份，程序 analysis 同时显式保存 v8 并参与独审摘要；协调 wrapper 按该实际指导标记，历史字段缺席结果保持 v7，不能按当前 writer 冒标 v8。旧运输保原 v7 context、prompt、schema、Git 和字段缺席；旧批准不冒作新指导的审查。同 v6 格式失败仍沿原 JSON 草稿与 readyAnalysis 只续失败阶段。

P1精确后置门禁可对已审refactor分类提出非权威回审：只接同operation、原输入/组合/读取及计划绑定的已结算拒绝round，finding须命中原refactor的affectedIds与其真实changedPaths治理owner。原analysisRef及原分析、P1 resultRef/candidateDigest、完整finding、匹配原beforeDigest的真实旧/新业务行与代码差量一并进入postGateReview。该语义质疑参与新的分析inputDigest，使旧accept及readyAnalysis不跨质疑承接；真实Agent重新analyze并由独立Agent审查，可改判allowed_change，也可维持refactor要求P1恢复错误改写。程序不改kind、不采纳被拒候选为事实或raw，不扩AC/VERIFY/生命周期授权。认证原Git分析稿仅按原bytes迁为本轮临时材料，明确来源且不继承已校验资格；旧只读成功Native输出须沿原完整请求、schema、seed、trace及completed资源认证后才迁为临时JSON，不能伪造历史Git稿。

新Native P0在本attempt尚无code_behavior派发时显式冻结code-behavior-draft-v1；已有reserved/read请求不补协议。分析与独审共用[[sync-stage-worktree]]的真实Git临时JSON草稿：每个owner与purpose独立路径，业务schema作为同seed只读sidecar，只有该草稿可正常提交；业务JSON只写入Git草稿，Native final只返回符合`DRAFT_RECEIPT_SCHEMA`的单一JSON对象，形如`{"summary":"..."}`，前后不附说明或Markdown代码围栏。程序先保活原blob再解析JSON及验证精确schema；syntax/schema错误和原bytes留在原Git证明中，下一attempt沿同input/readSet/selection/partition/schema/owner接线，只overlay原字节到当前真实seed，不在prompt重答正文，不将失败材料升格为raw、事实、批准或业务候选。repairDiagnostics仍绑定真实prompt/request，但不改变该协议的业务inputDigest；输入、schema、seed与原正常提交身份继续核验。

分析通过程序语义门后保留其draft OID/resultCommit及原请求ref、summary回执与真实Native trace；独审格式/schema、摘要/独立身份绑定、检查路径或change.id覆盖/重复错误时，在同业务输入重验该原分析并只续原review文件，保留原JSON/schema字节与Git身份及完整拒因，重新开启独立审查，不重做analyze。先核独审绑定与完整范围，再解释verdict/findings；范围或绑定不合格的repair仍只续审，不能据其未绑定业务结论改分析。完整合法独审的业务repair/非空findings或后置语义拒绝清除该续审资格，回原分析草稿修复并重新独审，旧review不作为新分析的草稿。独审仍须原摘要、changedPaths/change.id完整覆盖、独立session/thread与空findings accept；任何原accept均不因续修成为批准。旧Native只读格式失败仅在authenticateNativeRejectedFinal核原请求、精确schema/input/owner和已停止removed资源后，才可将认证CAS原bytes/errors作为下一seed临时输入材料；provenance保原Native plan/checkpoint，不伪造旧Git稿，新Agent正常提交后才形成新Git身份。缺少精确旧schema/input的材料不跨绑定复用，旧已审结果不被追补草稿协议。

新native-worktree操作的P0使用真实composed seed（含UI受控raw差量），以保活私有commit暴露明确的历史角色投影，代理自由读取仓库及git show角色ref。提示只含真实changedPaths、相关Spec、作者需求差量、历史角色refs、授权/不可改oracle、必要事实和诊断，不发送完整frozen树或bodyRef账本；resolutions独审以实际整合候选tree作为seed。inputDigest绑定完整逻辑输入与实际可见tree，dispatch另绑定prompt/schema；异树不得复用。readPaths是责任投影，checkedPaths可含实际存在且非host-private的自由读取文件；事实仍核真实代码、partition.factSourcePaths及原业务授权，changedPaths/所有变化与独审覆盖仍严格。新工作树不要求optional/required逐字Native消费proof；下文bodyRef、reader与完整覆盖证明规则只用于无工作流标记的旧操作/单测，原旧请求及proof不改写。

独审checkedPaths沿原仓库路径语法、host-private、legacy readPaths与真实readablePathSet判据校验，不改变允许集合。review路径校验完成整批遍历后，`invalidPaths`按输入顺序列出全部拒绝项，错误文本逐项保留原拒因和完整路径，并说明checkedPaths必须填写实际文件的仓库根相对路径、不带git/tree/commit前缀。该错误仍以`behavior_analysis_invalid`走review-only续审接缝，保留readyAnalysis与原review草稿，只重试独审；不strip、归一化或补写路径、不放宽任何路径门，普通分析的单项诊断保持原样。

分区本次分析路径由原 partition.changedPaths 联合完整不可变组合证据中、精确命中本区 source/factSourcePaths、writePaths 或 target 文件角色且可读取的真实冲突推导；shared readPaths 和宽目录授权不授予 owner，单独的可读角色、未来 writer 也不制造实际变化。proposal.changes.paths 必须逐项属于该本次冻结集合，resolution 仍须满足原精确写权限。独审前按同一集合拒绝越界内容，以 behavior_analysis_invalid 保留 partitionId、expectedChangedPaths、invalidPaths 和完整原 proposal，沿既有按区 repairDiagnostics 反馈。局部只要求自身组合冲突的整合或具体业务发现；原完整全局证据由 [[sync-partition-execution]] 在最终合并逐项闭合。guidanceContractVersion v7 同时约束生成与独审并进入唯一输入摘要，旧v6及更早/无版本accept不被新请求缓存承接；已有reserved请求、旧分析/计划/ref和全部旧CAS原字节不回填或改签，摘要不匹配沿现有固定请求门拒绝，正式新attempt才形成新请求。原输出schema、partition_binding及写权限门禁保持。

一次 P0 轮次的分区共享经完整核验的不可变树、输入快照与组合证据。每区按实际 OID 批读本区正文，仍保完整仓库自由读取及原核验门。Native worktree 不构造仅旧 frozen-reader 消费的正文运输账本；相同 path/mode/OID 投影复用相同原始 tree/seed，逻辑输入、原生请求、独审和 Git 验证绑定保持。事实来源在派发后按实际引用的冻结 OID 重验 UTF-8 字节。下一轮独立读取和核验。

Native worktree分区分析brief复用本区业务约束：每个facts.source只给一个完整text；newNodes只能来自本区unownedSourcePaths和本次schema候选，候选为空或maxItems为0时返回[]；Root/接口分区不能替兄弟源码分区提出叶。此提示不收窄Native worktree自由读取，也不要求frozen-reader或逐字消费证明。

AC提案的每个变化依据若位于本区writePaths之外，且按 [[sync-contract-evolution]] 同一业务变化、REQ raw变化及精确作者差量判据在冻结旧/当前图中没有真实变化，则P1无权使其变化；独审前以behavior_analysis_invalid携带目标AC、该来源ID/owner/path及完整proposal，沿原分区修复诊断重新分析和独审，不继续以同一不可能授权反复细化。只读但已真实变化的来源、可写的未来依据（包括旧AC来源链外的新依据）仍由原P1和独审完整核验；不机械限制旧来源闭包，不扩写权、不静默过滤已审授权。未变covers义务继续保留，但不是AC变化授权；拒绝候选仅为诊断，不是用户意图。

模型调用期限沿 [[structured-session-runtime]] 原样传递，明确 null 不装调用计时器；生成与独审、完整读取及各自业务门禁保持。

分区投影保留尚未初始化的意图资源：精确选择中的 contract/flow 若 before、delivery、source 三个 owner 均为 null，原 residual 元数据及 null 语义仍进入分析和独审，不猜测路径或丢弃资源；存在真实 owner 时仍按本区 readPaths 投影。无 owner 元数据不成为契约正文、既有稳定业务义务、读取证明或写入授权，原 selection、scope 及其摘要不被改写。

分区协调可在既有完整冻结context生成唯一inputDigest后、任何Native派发前消费严格匹配的已审analysis checkpoint；此接缝不另算业务摘要，不改变原检查范围、checkedPaths/checkedChangeIds、独立session/thread或完整输入验证。原分析/ref/traces保持，来源与当前fence的承接证明由协调器保存；失败或未审原件不返回为已审结果，修复诊断仍只作当前失败分区的数据。

[[sync-code-writeback]] 的行为分析复用独立受限native会话及既有budget/checkpoint。完整旧source、已验证delivery/newsource、共同coveredScope和冻结raw/规则/调用/测试字节进入分析，原意与真实外部差量分别保留；未读取上下文或超预算拒绝，不截断断言。构建与审查session/thread独立，输出及完整readSet/policy/composed/input绑定；审查重新检查每个变化和实际影响路径。

分类为refactor、allowed_change、coverage_gap或conflict。重构不授权业务正文漂移；合法变化保外部行为、沿明确原意补齐必要状态边界及验收。过窄测试不能把允许行为反改成旧代码。每项发现含原意、原/新及双方行为、影响路径与ID、实际证据、具体反例和所需裁决，程序形成稳定ID。

原始作者raw/规则差量是已有用户授权，不重复提问；authorChanges由程序从冻结字节求语义差量并进入独审。AC更新proposal仅在合法已审REQ/RULE/TR变化与完整来源链成立时派生，不删验收或改VERIFY。独审proposal先冻结，程序再绑定真实analysisRef形成授权；模型不能自填作者证据或可信批准。

相容重叠必须提供完整整合正文并独审，不丢前次交付或合法外部行为。无治理新增代码自动定位真实上层raw、生成唯一治理叶；目标未知提出具体GAP，不跳过该文件。节点移动保业务ID及旧新路径证据，节点退役仍需逐项用户原意/裁决授权。裁决新操作重读原具体分析和不可变choice，在当前policy/readset下重新独审；未选冲突保持，仅选择采用行为保对应外部行为，保留原意/新规则按明确目标修代码。

交付内容被来源接受时属于三方回声，不能将详细表再次升为用户新授权；仅不同于旧来源与已交付业务含义的真实raw/REQ/RULE/TR作者差量形成authorChanges。裁决范围由不可变request及原独审所选finding程序派生结构化authority；既有ID只取旧图依赖闭包，新图闭包仅接新ID，候选不能靠新连边扩权。新的裁决独审全部findings保持有效，即使ID恰与已选择历史finding相同也阻其依赖。

没有成对已验证基线且精确selection的bytePair/intentPair全部为null时，当前精确绑定request/analysis/finding的authority可用原完整独审实际读取的composed契约图求旧范围。该图必须绑定原inputId及原analysis.composedDigest，并受原冻结readPaths和当前读取授权共同限定；受控正文的原composed可不同于source快照，不能改取source或当前图。历史authority、oldFrozen及verifiedDelivery语义不变，不制造已验证基线；当前新连边仍不能扩大旧ID范围。

公开作者删除：已采纳交付的准确作者基准中旧节点存在、新source真正缺失，独审allowed_change和对应Spec null整合方案成立时，程序从旧图生成全部旧身份逐项退役授权。当前裁决退役还须非keep选择、所选原finding精确含节点及全部旧身份范围；普通局部规则裁决不能删除整节点。无需调用者预注入plan退役权限，不能凭模型任意列表删验收。

受审Spec raw整合保sourceRaw真实来源及原immutable作者patch、deliveryRaw历史交付，resolvedRaw为完整相容整合，expectedRaw仅由真实原choice程序追加说明。proof在同analysis独审hash内；作者afterRaw/changedIds保持真实差量。真实raw-only作者种子只能经具体已独审AC提案、明确派生RULE/TR集合及目标旧来源关系授权；独立B裁决不阻作者A，也不赋未列无关规则改义权限。raw整合先按真实作者基准、source和delivery的Unicode细粒度编辑合成：无冲突部分逐字保留，只有双方真正交叠的不同局部编辑可由独审自动相容重述。裁决本身不豁免该边界；keep恢复被删Spec仅能恢复精确所选历史原raw，随后程序追加choice说明。产品源码排除.spec内治理/插件资源；未治理但已commit产品源码亦必须完整分析及独审治理，不依赖未提交diff才发现。

changedPaths从已采纳交付的逐路径作者基准与当前source真实差量，再联合delivery到composed差量形成；旧source完整上下文仍保留，已ff接受的生成Spec/tests不再次当本轮改动。精确selection的path binding为pairId:null时，base/delivery:null表示没有验证配对，不表示HEAD中该路径缺席；两段实际树差量保留既有比较条目（无共同基线时为HEAD），已commit且未改的只读上下文不造新增，真实修改、新增和删除仍须受审，已commit未治理业务源码仍经原newNodes/GAP归属门。无pair路径的旧source同样保留该真实旧来源全文，使删除文件仍在readablePaths内可完整受审；verifiedDelivery继续缺席，不把HEAD冒充共同已验证基线。真实pair中的base/delivery:null仍按对象缺席删除对应比较条目及旧source/verifiedDelivery视图。模型resolutions不得提前写未来治理叶或未改路径，普通合法变化交后续细化/生成；事实复用须source/text逐字相同，affectedIds只用契约图稳定身份，错误明确路径及非法ID便于自动修复。

AC提案的非作者raw来源必须精确引用本次已校验facts；单独的规则标识不是已绑定事实。独审checkedPaths只声明实际冻结读取且位于授权readPaths内的具体文件，元数据清单、目录名和符号链接不能冒充完整读取。独审路径校验失败时仍携带同次完整审查结果供下一轮诊断，保留业务遗漏和反例；该失败不产生分析批准或新授权。

行为分析Native schema在派发前将`acceptanceChanges.items.id`限制为`oldFrozen`与`current`冻结图中既有AC身份的并集；并集为空时设置`acceptanceChanges.maxItems: 0`，不生成空enum。Native派发与本地`outputErrors`使用同一动态schema。该身份enum不替代目标AC必须对应合法已审规则变化、affectedIds和真实来源链的运行时授权门禁。

Native worktree新派发schema将changes[].affectedIds限制为old/current冻结图graph.items的并集，覆盖所有真实item类型；changes[].ruleIds与acceptanceChanges[].ruleIds仅包含按既有kind门识别的REQ/RULE/TR。空候选用maxItems:0表达，不生成空enum；无合法规则时acceptanceChanges也禁止提案。该schema只约束新Native派发，后置ID、规则kind、AC来源和变更授权门不变；已接受的同摘要v6缓存仍可复用，raw-only空图下GAP/conflict可保留空身份数组。

分析与独审输入前置 requiredChangedPaths、unownedSourcePaths/unownedSourcePathCount 和具体 readablePaths；未治理源码子集与后置归属门复用同一判据，首次纳管的已存在/已提交实现及空初始化文件均按原角色纳入，不以 allowed_change 分组或旧文件身份替代真实 newNodes/GAP/conflict。显式 sourcePaths 的 v2 code_to_spec 即使源码只读，也按本区实际changed/read/owner集合发现和审核未治理代码；新叶源码候选与Spec叶写入授权分离。newNodes 必须引用原全局授权targets中的非空raw父Spec，且该父全文在本区冻结readPaths中可读；该叶只可创建在原全局writePaths授权覆盖的父Spec目录下。分区可从本区target或contextNodeIds/readPaths投影该精确父Spec资格，不把全局writePaths回填为局部源码/测试写权。newNodes 只绑定已有上层raw的对应职责，不产生新业务政策。readablePaths 从 oldSource/newSource/verifiedDelivery/composedFiles 的完整文本求出并逐路径标明所在快照；目录前缀授权覆盖新未跟踪源码，删除文件仍核旧全文，元数据或链接不是全文。虚拟冻结快照是唯一输入权威，cwd 的旧 HEAD 不替代冻结字节。必读集合保持真实changedPaths；不得自动补checkedPaths冒充模型已读。前置清单及完整原上下文、repairDiagnostics全部保留，超过2MiB由 [[frozen-context-reader]] 在同一受限执行器无损读取；分析和独审各自核完整原生读取证明。总预算仍约束，缺失或不完整读取拒绝，不截断正文或诊断。

分析和独审共同收到从冻结正文解析的 contractItems.previous/current 完整项，作为既有稳定身份及义务的索引；精确 selection 的资源名不替代契约定义，未通过 P1 结构检查或独审的候选不成为既有义务；已接受 P1 仍由后续冻结复用和生成保护，不成为 raw 或新的作者授权。raw-only 初始化尚无稳定业务 ID 时，按真实 raw、源码及完整测试分析，允许空 affectedIds/ruleIds，无阻塞发现时随后由 P1 建立详细契约并独审；不能虚构既有 ID 或仅因尚未展开提出 GAP，也不能借此跳过完整业务分析、独审、P1、生成或验证门禁。

raw-only 空关联例外由程序从冻结输入判定：没有成对已验证基线，精确 selection 也没有任何非 null bytePair/intentPair，且旧/当前契约图均无稳定业务 ID。该情形真实 conflict/coverage_gap 同样允许空 affectedIds/ruleIds，保原分类、路径、证据、反例及程序生成的 finding 身份进入独审；批准分析不等于批准业务完成，由 [[sync-coordinator]] 显式阻塞尚无契约关联的已审发现。存在任一已验证基线或任一图有稳定 ID 时仍要求非空 affectedIds；未知 ID、非法 ruleId、路径和完整独审门禁保持。

rawlessSpecPaths仅列出本轮changedPaths中的既有Spec节点：作者基准、当前source与composed必须逐字相同；有已验证基线时，verifiedDelivery也必须存在且逐字相同；无基线时delivery角色可以缺席。这些角色均不得含该节点raw，且不得存在当前裁决或生命周期写授权。对这些路径，分析只用facts/changes完整覆盖业务行为并交 [[sync-elaboration]] 初始化，必须保留原Spec字节且不产生任何resolution（包括content:null）；根/上游raw只作为只读上下文，不能填成该叶raw。真实作者/交付正文或raw差异、缺失的基准字节及显式裁决/生命周期授权不进入该列表，继续沿原相容整合、raw保真和逐项删除门禁处理。

冻结 plan.sourcePaths 存在时，它是业务源码角色的唯一依据；同一角色判据约束未治理文件发现、新业务 newNodes 及后置业务归属门，文件扩展名不缩减该冻结角色范围。实际 UTF-8 源码对象均进入同一归属判据，包括已提交且本轮字节未变的实现。可读/可写的纯测试正文不因 Python 文件名或 helper 形式变成业务源码；实际测试改动仍由 actualTreeDiff 纳入完整分析和独审，读取与写入授权及既有 JS 测试过滤不变。历史计划缺角色字段时保持原发现和归属语义，不从当前配置推断或修改其历史权限。

源码角色完整归属使用 code-behavior-guidance-v9，沿现有 git-json-v6 运输与指导身份接缝冻结。版本与完整归属上下文进入同一 inputDigest，新请求重新分析并独审。此前 v8 及更早请求的 schema、context、原稿、finding 和批准原件保留其原指导身份及字节，当前指导的批准复用仍须匹配当前版本和完整摘要。

显式源码角色的既有归属复用 [[sync-governance-owners]] 的冻结匹配口径，包含合法标量、目录、glob 和契约中的真实归属引用。未治理发现与重复叶拒绝使用同一判据，related 仍只提供读取关系。匹配只读取当前冻结的业务 Spec 与契约图。

拒绝诊断以 approved:false 的 JSON 保存当次完整 proposal、尚未批准的 analysis 和 review（在各阶段实际产生时），分列 missingPaths/missingChangeIds/unknownChangeIds、身份摘要或会话不一致、verdict 和 findings；路径错误仍保同次业务证据及反例。AC复合门禁给出目标类型、同一 allowed_change 中缺失的 affectedId、不支撑的 ruleIds、非法规则类型及 source 是否绑定。AC ruleIds 只列本次变化依据，其他未改 covers 义务保持；不得拼接多个 allowed_change 的并集授权。无治理代码归属验证按原判据一次收集全部缺失 disposition 的路径，在同一拒绝的 details.missingCodePaths 与 missingCodePathCount 中返回完整列表及数量；首项仍可作为摘要，任何一项遗漏仍拒绝，空初始化文件、newNodes 和真实 GAP 的门禁不变。既有 failure.message 进入下一轮 repairDiagnostics 供逐项修复，不重复嵌入整个冻结上下文；前轮提案、未通过的 accept 或伪造批准仅是数据，不能产生基线、授权或替代新独审。

Spec resolution沿原path/write/change/mode与完整读取门后，若同path任一真实冻结作者基准/source/composed/delivery可由parseParts解析分节，而nonnull提案完全不可解析，则在逐项语义义务校验前以behavior_analysis_invalid给出分节格式诊断及path、真实换行/字面反斜线n计数，完整原proposal保持。计数不参与拒绝，不反转义、规范化、删除或代写resolution；不要求两节、非空raw或AC数量来判格式。rawless原门优先，null删除、普通单行代码、合法Spec正文内字面反斜线n及真实三方/裁决/生命周期继续原规则。真正未消费交付义务失配时，原sameContractBusinessMeaning谓词不变，details.unconsumedObligation保path/id及contractBusinessMeaning的expected/proposed（缺项null），不把格式破坏误归某个业务ID。修复提示只在无真实整合必要时建议空resolutions/交P1；需要整合仍须保未消费义务，不凭无Git冲突泛禁resolution。

独审 Native 请求的 schema 用本轮单值字符串枚举冻结 inputDigest 与 analysisDigest，并在说明中给出精确值，不能让模型从其他上下文摘要猜测。findings 只承载需要修正的问题，accept 必须为空数组，不把肯定说明当问题提交；最终身份、完整覆盖、verdict 与问题数组门禁保持，不由程序删改模型 findings 或补写批准。

[[sync-p0-review-challenge]] 的 v2 只读证据路径与原变化路径共同派生本轮必审集合，供精确 review schema、只读自检和正式验证使用。证据路径不进入分析的 changedPaths、inputDigest 或待审业务摘要，也不扩展原作者写权、事实归属或受影响范围。缺覆盖属于独审协议拒绝，保持原分析与实际独审 JSON；随后使用同一覆盖规则检查该稿。历史 v1 与普通独审沿已冻结 schema 和提示原件。

所选裁决scope复用 [[sync-contract-evolution]]：旧FLOW/STEP仅取所选规则旧闭包与原所选finding affectedIds交集；共享上游REQ只在当前精确不可变请求/旧分析/所选finding绑定下加入REQ本身，不扩其消费者或借新图边授权其他旧目标。分析阶段只判断有限eligible来源范围；最终REQ改义仍须同一已审allowed_change及所选旧规则的实际政策定义变化，并接受原P1独审。AC仍绑定同一具体allowed_change、实际来源事实和精确提案，不能凭REQ扩大整个AC集合。

P4精确selection存在时，分析/独审输入与输出摘要绑定 baselineSelectionDigest；path字节基准和每ID真实intent基准分别展示，不以最新文件pair来源冒充全部作者语义已消费。authorChanges从各真实owner对象求未消费残差，即使path三方source未变也强制进入changedPaths、requiredChangedPaths与native完整上下文。raw/shared prose/归属变化保真实完整作者对象；无法证明共同raw基准明确blocked。完整整合正文由程序核对每个未改ID的交付语义及VERIFY政策，AC不能局部删除；不能凭模型accept丢未选policy/验收义务。

受控正文请求即使source snapshot尚未保存，也以原immutable request的真实before/next对象求作者patch，精确逐ID投影保留该patch，不因结果与旧pair或delivery语义相同丢授权。原真实patch的raw基准仍供细粒度raw整合校验，裁决继承原requestRef保持同义。VERIFY独立按旧真实交付政策保护，不需要消费业务ID；真实ff接受后文件mode已被另一次交付改变，不凭旧ID pair的mode制造作者意图变化。

raw/shared prose 的 broad affected closure只保证完整路径进入分析，不冒充每条RULE/TR发生了作者改义。authorChanges.changedIds只列真实逐ID语义变化与同owner的REQ raw种子；不能靠普通raw文案修改自批未选B政策。原真实作者残差与受控patch并存时，raw整合仍以真正未消费的完整作者基准保此前残差，不能用request.before掩盖它。

代码作者残差与Spec作者授权分开：code-only残差不升格user:raw，仍进入requiredChangedPaths与独审。逐真实intent pair的code/test全文按实际path/mode/OID去重进入intentArtifactFiles；旧source字节视图仍保真实byte pair，不拼造跨pair的全局作者文件。完整源码整合逐三方核确定编辑及mode；真实Git重叠行允许独审解决，但其外固定代码行和未选B确定编辑须逐字保留。Unicode重复代码锚点不能误拒真实Git行重叠，也不能用于删除Bpolicy、弱化权限或回退已交付mode。

成组历史请求的真实 Spec、代码与测试差量作为明确作者输入展开；多个真实 before/next 不互相覆盖作者基准。用户明确请求撤销后，可信应用仅从固定成组树实际删除的身份派生既有 user:raw 退役授权；模型不能扩大该集合。当前独审仍检查未选义务、后续编辑及业务冲突；原可信执行命令和独立测试保持门禁，不能借撤销自免验证。

原可信计划已逐项授权同来源节点退役时，分析仍核实际删除、全部旧义务及独审，但不再派生同 ID 的重复退役授权；避免同一次成组用户请求因重复授权被误拒。

行为分析只能派生本次受审变化对应的验收或退役授权，不能产生恢复退役身份的授权。恢复同一历史对象须由正式撤销入口、固定不可变历史请求及原已结算 receipt 逐项证明；普通作者 raw 或模型声明不能替代该来源链。

成组补偿的新 source 已应用删除或移动时，controlledBeforeFiles 独立保留 immutable group.before 的真实完整文本并纳入独审 readablePaths；该当前作者前置不叫 verifiedDelivery。缺少旧交付基线时，旧 authority 仍能从这一真实 preimage 检查节点迁移及原业务 ID，不能因组后文件消失丢掉必读全文或退役义务。

冻结文本视图直接消费 [[sync-input-snapshot]] 同次批量读取中已核对 OID 的完整原字节，不在摘要读取后为每个 blob 再启动 Git。输出路径顺序、全文和摘要保持与逐对象读取一致；readPaths、symlink mode、host-private 和 UTF-8/二进制过滤保持原判据，不截断、不跨调用缓存，也不改变后续作者差量或独审语义。单次 `analyzeCodeBehavior` 的冻结输入准备阶段按同一 `commonDir` 与完整 tree OID 复用已通过 `readTree/onObject` 校验的全量entries和授权 `FrozenFile`；不同 tree 不混用，每个快照角色保持独立Map及必要对象副本，selection/受控替换只改变对应角色。复用仅覆盖本次冻结装配及其作者/交付差量树读取，不扩展 `readPaths`；路径顺序、mode、全文、UTF-8/BOM/CRLF、binary与symlink编码保持逐角色旧语义。函数本地缓存最后一次装配后立即清空，且在首个Native派发前释放；所有 `verifySnapshot`、OID校验、授权、后置归属和独审门保持原样，下一次调用仍重新验证Git对象并拒绝缺失或损坏的对象。

Native worktree 的事实来源集合仍覆盖完整不可变 source tree 中非 host-private 的 UTF-8 普通文件，不按 readPaths 收窄；直接使用该次 readTree/onObject 已核对 OID 的原字节判定，不在全树批读后再逐 blob 启动 Git。symlink、非 UTF-8 与私密路径排除、分区 factSourcePaths 及后续事实授权门保持。 新派发的分区分析提示用已核对的冻结 Git 模式列出 factSourcePaths 中的符号链接。代理继续分析这些路径，可在 change.evidence 引用，并修正已有草稿中由链接产生的新增 facts。原候选路径集合仍参与冻结输入身份，提示单独绑定实际派发请求。

冻结上下文中的 nonTextFiles 保留授权路径的完整非文本 Git 对象，按 path/mode/OID 去重并列出真实所属快照及 digest、kind、encoding、content；binary 以完整 base64 表示，symlink 仅保存链接 blob 的目标字节（有效 UTF-8 否则 base64），永不跟随宿主目标。精确 selection 的真实pair中base/delivery null同步表示对象缺席，不借当前HEAD伪造已验证旧全文；无pair时仅oldSource保留真实旧来源对象，verifiedDelivery仍缺席。受控 before/source 及 intent artifact 同样按真实对象投影。readablePaths 的 nonTextFiles.快照名只指向这些完整 payload，元数据和链接目标路径本身仍不能冒充目标正文；真实非文本变化、删除和 requiredChangedPaths/changes/checkedPaths 覆盖保持，不通过过滤非文本消除缺口。所有字节先经原 Git OID 核验，readPaths 与 host-private 边界保持；原文本视图只含真实 UTF-8 普通文件。完整字节可读不等于已理解图片或 wheel 业务含义，raw 真实依赖而不可解释的语义仍须具体 GAP，不自动改成 allowed_change 或产生业务批准。

冻结输入显式给出真实 snapshotTree，并保留 composed.tree 身份。相同 Git 树只证明对应路径的对象字节及 mode 相同，不证明语义相容或业务通过。分析不得编造输入/工具未提供的 hash、AST 或执行校验证据，不把手工重抄、转义或反转义片段的推算冒称冻结原对象校验；真正不可解释且原意依赖的语义继续保留具体 GAP，完整独审与后续门禁不变。

行为分析与独立评审使用协调器传入的固定操作 model，历史缺省 sol；不把 model 加入业务语义上下文或改写旧证明，实际结构化请求仍绑定模型，遵循 [[sync-model-selection]]。

发送给 Native 分析/独审前的最后 JSON 使用 `textEncoding: "sha256-body-entry-v3"` 与 `bodyIndex`。六个文本视图保留路径顺序、各对象角色与来源；intentArtifactFiles/authorByteProjections保留path/mode/oid/digest，只把text改为bodyRef；nonTextFiles同样只把content改为bodyRef，原kind/encoding与全部元数据不变。bodyRef是原content字符串的SHA-256；每个唯一optional content用一个UTF8 entry（json-string-v1）；所有角色升级结束后，required content按bodyRef排序合成一个json-object-v1对象entry，值直接使用完整字符串的JSON编码，避免逐小文件Native往返。所有U+FEFF写为JSON转义，避免任一对齐分段开头被旧reader去掉；读取全文后JSON解析一次，required再按bodyRef取值还原原字符串，保留BOM、中文、CRLF及完整base64。bodyIndex自述entryId、kind、encoding、运输字节sha256/byteLength、原字符串contentByteLength和required（required locator共用完整对象entry的运输身份）；原Git对象digest继续绑定实际原字节。同一正文任一角色必读即必读，去重不丢来源、路径或mode。正文不嵌入必读元数据，另附纯JSON frozenEntries，由prepareFrozenPrompt在真实attempt/policy与派发摘要前冻结；持久计划只保留最终ref。required来自changedPaths的全部实际版本（含删除前）、全部冻结业务规格全文及frontmatter code/related实际引用（raw-only也适用，复用既有精确路径、目录、glob、#symbol语法）、AC.test、mandatoryTests、code事实来源、当前作者before/after、controlled与intent artifacts。无关未改且未引用的文本、二进制或链接本体均可optional，仍完整存在同一私有清单、授权与inputDigest中，链接不跟随宿主。inputDigest绑定完整逻辑元数据、全部正文SHA和角色；不递归提取任意元数据字符串。分析实际引用的facts/changes/newNodes/resolutions路径必须在分析精确turn完整覆盖；独审除了自己的checkedPaths，还须独立覆盖所批准分析的全部这些引用路径，不能借分析证明。缺证明、部分覆盖、目录或只有bodyRef均不算全文；证明只来自可信runner。其余ownership、checkedPaths、序列化前业务对象及后续完整独审、生成与验收门禁不变。旧已持久请求和证明原样恢复，不就地改写旧wire或响应。

明确的语义元数据也复用同一bodyRef/CAS：contractItems的完整item、compositionEvidence中各before/delivery/source状态及其entry/item/rawSource/businessProse、路径/冲突/artifact的TreeEntry、controlledAuthorPatch/Group的before/next/changes，以及baselinePair和每个baselineSelection binding的完整pair。字符串仍按原UTF8字节引用；对象先JSON序列化为正文，引用标记json:true，取回正文后JSON.parse并递归解开其中明确bodyRef。所有此类语义引用均为required，与文件正文合入原required json-object运输entry，不建立另一套证明或放宽原覆盖门。原before/source/delivery角色、path/mode/OID/digest、semanticDigest、item全部字段、授权集合、residual resource/pairId/adopted/changed/broadChange、controlled原request与集合成员/顺序、每个baseline binding、null及缺席语义全部保留。仅内容字节相同才共享，不按业务ID猜测相同；同ID不同内容保持不同ref，权威selection的矛盾仍由原组合验证拒绝。投影在原readCompositionEvidence及selection核验之后，只改变发给模型的表示，不改持久业务对象/摘要或扩大本区读取闭包。新guidanceContractVersion为code-behavior-guidance-v2，使旧指导已审cache不得自动沿用；旧请求/失败Native仍保持原件。

当 `composed.authorProjectionBlob` 直接指向 `canonical-author-projection-v1`，或指向 `selected-author-projection-v1` 且沿其 `priorProjection` 引用链解析到该版本时，冻结上下文额外提供受 `plan.readPaths` 限定且排除 host-private 路径的 `authorByteProjections`，保留每项 snapshotId/path 与原 before/after mode/OID/digest，并读取Git对象中的完整 UTF-8 正文。两端正文使用同一 body table。各文本视图保留其实际来源/派生树字节；compositionEvidence 的 source 可来自 author-clean 投影，需按 `authorByteProjections` 核对对应 snapshotId/path 的投影前后对象，不把此角色差异当数据损坏或新业务政策。非 canonical 语义投影元数据保持原样。


v2 分区执行携带显式 partition.id/changedPaths；分析及独审仅对本区真实差量负责，不把其它未治理文件重新并入普通事件。原 v1 没有该字段时保留历史发现语义。plan.commitTrigger.before 可在没有共同验证基线时提供真实旧来源，verifiedDelivery 仍为空，不冒充已验证交付。前态必须同物理来源且完整snapshot验证通过。分区 native 输入按本区读取闭包投影来源、正文索引、语义残差、裁决及路径元数据；程序仍用原完整不可变对象核授权。聚合仅保独立原件引用与唯一变更并集，不伪造一次全局模型独审。


无验证基线的v2提交前态可证明真实作者删除：作者差量对照真实oldSource，不把不存在的delivery当作已经消费了删除。冻结verifiedDelivery角色仍为空，不能冒称验证交付；退役逐项授权和独审继续要求真实before→source删除、原义务ID及null resolution。


分区裁决仍向生成和独审保留原previousComposed不可变引用及previousReadPaths元数据，证明原完整独审契约图的真实身份与范围；只投影previous.analysis的本区事实及变更，不能丢失原组合身份。原范围元数据不是本区未提供正文的已读证明，也不扩充本区写权限或伪造verifiedDelivery角色。

分区行为输入仅在partition存在时冻结其id、changedPaths和factSourcePaths；若plan显式声明sourcePaths，factSourcePaths取本区sourcePaths角色路径中非Spec项，sourcePaths缺失的旧计划仍沿用本区writePaths排除.spec的发现语义。factSourcePaths不等同于源码实现写权限。新增code事实必须引用本区factSourcePaths中的真实冻结文件和非空anchor，同一source只能有一个完整text；共享只读测试或依赖可在change.evidence中举证，但不能成为本区新增事实来源。与plan.facts的source和text逐字一致时继续沿用既有可信事实检查，不受本区owner路径限制。

分区任务的六个文本视图、readablePaths、contractItems及plan均是本区读取闭包的局部投影，局部缺席不证明全树不存在；其它分区的既有叶不在本区重新创建。snapshotTree及composed.tree仍是真实冻结全树身份，不把其身份当额外读取授权，也不补造全仓inventory或扩大正文。显式sourcePaths的v2 code_to_spec分析schema逐请求克隆，将本区changedPaths/readablePaths中按sourcePaths和未治理判据得到的真实业务源码作为精确newNodes.codePath候选，即使本区writePaths不含只读源码也可提出治理叶。新Spec叶的写入另须从原全局writePaths中证明父Spec目录已授权；分区仅投影本区targets或contextNodeIds中、且在本区readPaths内可读的原global target父Spec，不把全局目录复制进本区writePaths。候选非空使用精确enum和数量上限，空候选或没有授权父Spec时用maxItems:0且不产生空enum。Spec、测试或已治理路径不能从局部缺席推成新业务源码；原上层raw、读取、父Spec写授权、事实归属、后置newNodes及全局并集门禁继续核验，schema限域不成为新授权。

读取完整性由真实工具和程序记录，业务evidence引用真实路径、符号或测试断言，不手工复述task/body entry的hash、长度或读取区间；原完整读取证明、独审核对及禁止编造工具未提供hash的门禁保持，不能以减少业务证据元数据复述豁免实际读取。

只读 v2 `code_to_spec` 的新治理父身份必须可消歧：程序从最终授权父路径投影当前冻结契约图中具有非空 raw 的节点，以 `{nodeId, path}` 同时提供真实身份和定位信息，并将同一列表冻结给分析与独审。仅该分支的 `newNodes.parentNodeId` schema 使用此列表里的精确 nodeId enum；提示要求填写 nodeId，path 只用于定位。所有有效父节点都可选且不设默认。没有有效父节点或没有本区源码候选时 `maxItems` 为 0，不生成空 enum。模型返回的 `parentNodeId` 仍按当前节点 ID 查找，父目录授权、源码归属及完整读取门禁继续有效；路径值不得自动转换为 ID。v1 和非 `code_to_spec` 方向保持原 schema 与校验语义。

行为分析提案的 `newNodes` 在Native阶段保持schema定义的 `{codePath, parentNodeId, basis}`；通过身份、摘要和schema校验后，程序解析为持久 `analysis.newNodes` 的 `{nodeId, path, codePath, rawSource}`，不改变持久格式或 `analysisDigest`。独审请求同时携带本次原 `newNodeProposals` 与该解析结果。独审按codePath一一核父ID、basis、授权且真实读取的父raw、叶path目录和raw引用，并继续独立核代码与业务职责；不要求解析结果复现parentNodeId/basis，也不因程序解析而跳过语义审查。`repairDiagnostics`保留为历史失败数据，不能替代或补写本次提案，也不成为当前政策。

首次纳管或changedPaths/requiredChangedPaths纳入仅表示覆盖任务，不意味着Spec作者原意已变或必须返回全文。逐路径核作者基准、oldSource/newSource/composed及真实verifiedDelivery；当Spec正文同字节、交付缺席或同字节、authorChanges无该路径且没有未消费语义残差、overlap.conflict或明确受控裁决/生命周期授权时，分析返回空resolutions，不重抄、格式化或转义Spec，也不在分析阶段扩规格。详细契约交P1，renderer复制冻结raw。独审同样不把该空输出判为遗漏；真实差量、相容重叠、逐ID语义残差及明确裁决仍要求精确完整整合并按原raw字节来源、独审与权限门禁验证。

[[sync-partition-execution]] 的原生 P0 批准预检使用与执行共用的冻结输入准备，在读取续稿或取得派发资格前返回唯一 inputDigest、分析 schema 摘要与实际 changedPaths。预检本身不派发，也不改变指导合同、schema 或审批判据。

行为指导合同以guidanceContractVersion显式进入同一冻结context及唯一inputDigest；指导职责变化使旧无该版本的已审analysis不匹配，必须重新分析与独审，不改source input/policy或旧ref/findings。Native worktree分析和独审共用短业务语义：raw、冻结源码与完整测试可核实行为、但缺少治理叶/稳定ID/FLOW/AC/覆盖映射时，以facts与newNodes交P1，不将治理缺席单独报coverage_gap；真正coverage_gap须指出仍未决的重大业务事实/政策及可观察后果，conflict仅用于原意与真实外部行为不可同时成立。未违背既有REQ的表示形式、错误名、参数类型、序列化及语义等价顺序可沿合法code事实与REQ沿用；明确原意下的实现/测试缺陷不是业务GAP，只能在原写权允许时交P2修复，readonly code_to_spec缺口保留readonly_implementation_gap。独审遇到只由待生成治理工作造成的GAP必须repair；真实业务未知仍保留。此指导不以字符串匹配自动重分类，不收窄Native自由读取或改变既有ID、权限、AC及unbound门。

已有认证draft不屏蔽更晚正式停止执行的最新Git观察。材料选择携当前draft作瞬态参数，仅当原正常Native/注入trace认证定位到该draft来源，暂停资源在既有retry来源顺序中严格更晚、原seed与当前业务树除本owner临时稿/schema外全部对象相同，且所有原材料门槛仍过时，才复制其最新正常Git正文到新seed。更老暂停、未知来源、不同起点及普通Native/material fallback不能覆盖已有draft；无更晚可救稿则保持原draft、错误与标签，不继承批准。该参数不进入业务摘要、旧请求或持久协议。
