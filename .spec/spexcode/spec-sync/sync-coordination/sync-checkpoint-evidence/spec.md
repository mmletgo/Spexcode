---
title: 同步检查点的 JSON 与不可信原文边界
status: active
code:
  - spec-cli/src/sync/checkpoint-evidence.ts
related:
  - spec-cli/src/sync/checkpoint-evidence.test.ts
---

## raw source

结构化输出失败的原文必须完整可查并可续修，但不能被当作可信阶段或业务结果；真正损坏的阶段证据必须显式失败。

## expanded spec

P1 只读独审在原生会话启动前失败，沿同一次派发认证冻结请求及正式结算。已有会话须有同次未启动的原失败观察、canonical Native 记录、精确未启动停止回执及原只读 Git 归档。明确被 Manager 拒绝的预约还须保留原 typed 失败和原派发绑定。尚未创建的会话须有原请求绑定的正式创建取消回执。两种来源都只取得原候选的续审资格，仍需要新的独立结论。证据缺失或身份冲突时拒绝派发。

P1 自动续审用各自失败分区的检查点取得精确 reviewer、实际路线及会话身份。额度失败和精确停止逐值核对 canonical Native 原件，随后核对同一结构候选。总体失败中用于显式重试的游标继续保留。

P1 的 Grok 只读独审若在原生回合发布前获 Manager 确认额度结算，匹配按数据库的空槽与 canonical 缺席身份核对。须有原失败观察、原 Manager 路线、原启停及控制回执、正式资源结算和与原 Git seed 完全一致的归档。仅给该候选申请同组后继，原错误与原会话事实保留。

P1 只读独审的 `cancellation_pending` 在正式停止后按原请求和身份认证。原正式资源须见到同次 `created/cancelling`，且该检查点无结果、失败签名或停止回执。已有公开回合须核对原启动和回合身份。Grok 在回合未发布时须有原调用已请求、thread/turn 始终空缺的正式记录，并沿 [[grok-structured-runtime]] 核对实际原生启动、取消及停止原件。核对后续 canonical Native 的取消终态、原中断消息、精确停止回执和原只读归档。该来源供同候选续审，原检查点和未批准状态保持。

托管线路切换的正式额度重试以唯一实际失败资源的路线和会话 ID 为游标。核对同 operation、attempt、generation、输入、请求摘要、持久派发路线、候选和原生精确停止；缺证或歧义不派发。记录了派发级路线的 attempt 还须核对协调器选定的失败引用。未记录派发级路线的历史资源仍核对原准入路线和实际额度结算。

含analysisOnlyPartitions的全局P1读取另核共同whole P0、同计划、每区精确原P0 ref/正文及两种分区证据的完整互斥并集，并用同一聚合算法重算新inputDigest。仅分析P0 ref保活为JSON证据，不作为P1 round或raw；原局部强认证继续仅沿partitionEvidence进行。

跨冻结 P1 等价证明属于精确局部结果。读取核对分区、旧作者/冻结身份、当前完整输入摘要和实际 Native seed。复用独审沿紧邻已批准局部原件核对原结论、输出、独审身份及其输入绑定，并引用当前只读请求以重算等价证明。原独审和真实草稿可属于不同冻结。全图仍按有序局部引用读取，经 [[sync-coordinator]] 核对真实旧 Git、Native 和 CAS。

新SyncCheckpointRef在一次正常store动作中登记JSON wrapper与全部typed artifacts，保留原resultRef、JSON材料及精确UTF8 raw引用，避免中间出现无认证来源的raw pin。raw即使是合法JSON或形似sync-stage-v1也不取得stage、candidate、review或证据引用可达权限。

保活收集与应用证据BFS共用精确BlobRef形状：只含合法sha256的引用及带artifacts的SyncCheckpointRef扩展建立CAS边，扩展中的真实引用继续递归收集。内联字节包（如bytes/sha256/gzip）的摘要不建立独立CAS引用；其原字节、长度和SHA继续由原运输协议核验。真正引用的缺失或损坏仍显式失败，untrusted_final仍只沿精确原文/ref专门分支和原失败身份认证。

旧无role checkpoint引用逐字保留。只沿真实wrapper及失败Saved round（含既有repairDiagnostics原件）认证untrusted_final：原operation/attempt/input、owner及完整NativePlan/dispatch、资源原failed观察、canonical record的原策略/model/请求/错误/原文和thread/turn必须精确一致，CAS正文与SHA/ref相同。后续正式cancelled/removed保原格式错误与原文，且精确nativeStopped/stopped证明成立时仍可读；不复原旧failed或改签成功。generic failed的合法raw可读性不授予格式自动续修资格。

先收集认证结果再赋予JSON材料阶段权限；历史flat材料的解析错误只在精确强失败来源证明其为raw时豁免，任何未认证SyntaxError仍抛出，role本身不能隐藏坏材料。全部协调stage扫描与应用证据BFS共用该边界；raw只返回明确untrusted_final/text/SHA投影，不解析或追踪其正文中的伪引用。旧业务输入/授权/schema/只读范围与预算、调用、停止和交付门保持。

正式重试逐字复用已审P1局部时，嵌套repairDiagnostics沿同一分区、批准resultRef及正式复用provenance回溯到原操作与原失败resultRef。每次回溯核对冻结输入、政策、读取范围和attempt归属，再用原Native资源与原owner认证旧拒稿。其原摘要与不可信角色保留；直接的rounds、其它owner、错误来源或未批准候选仍走原拒绝门禁。

整体候选形成前的正式实现重试沿 [[sync-coordinator]] 的原 P0、同 owner 局部来源和已通过的全局封口认证嵌套诊断。允许程序已确认只递延实现的原 `repair`。沿原 ingress、P1 业务扩域及实际文件规划的空路径扩域回到原读取集和选择，并逐值匹配原失败结果、组合树与已结算尝试。历史诊断链即使没有拒绝 final 的 raw 附件，也须经过该来源证明。有 raw 附件时仍按原 Native 失败、只读身份和字节强校验。

后续正式重试替换该原 writer 操作时，已固定的直接父封口来源可读取状态同步更新为 `superseded` 的原最终失败 attempt。资格仍需原 `partition_binding`、实际写者派发、完整结算、无候选、验证、交付及 journal，并保持原封口、读取范围及诊断的精确引用。P0 与嵌套诊断使用同一失败来源判据，旧业务和失败原件保持。

已审 P1 扩域后，读取前一阶段的局部批准须核对原 selection、readSet、同阶段全局聚合中的精确局部引用，以及正式 scope expansion 原件。原组合树和正文身份必须保持，新增资源只允许未初始化绑定。同一操作后续 attempt 可沿正式复用引用找到完成扩域的来源。旧拒稿仍按扩域前冻结的 scope、组合与正式复用链认证，不能将扩域后的业务权限赋给原诊断。

[[sync-coordinator]] 的正式换执行器交接可沿精确局部复用引用进入已结算的直接父操作。先核原接入回执、冻结范围与选择、预算族及父操作结算，再在该父操作内按原规则验证扩域前的批准。跨出该操作仍逐跳核对扩域前冻结输入、范围与组合，原拒稿及嵌套诊断始终由实际失败操作的 Native 原件认证。普通重试或跳过直接父操作不取得跨操作扩域资格。

普通正式重试产生的新 P1 局部审查沿本次续审 checkpoint 定位上一操作的精确失败 resultRef。核对原冻结范围、组合、基线、读集、同候选及正式结算后，拒稿按实际所属 attempt 和 Native 派发认证。后续审查或复用按每次真实来源核验，失败原件不能代替新 verdict。

早于正式扩域的历史 attempt 保持自己的原 selection 和组合身份。查询历史时以已记录的扩域起点及该 attempt 原绑定验证其局部结果，仍按精确 provenance 和原失败引用回溯。完整聚合要求适用于完成扩域的 attempt；历史局部结果不借用后续聚合的批准。

校验原阶段时，阶段 wrapper 与精确 resultRef 查找均使用该阶段已认证的 readSet 和 selection。该视图只在当前认证中传递；checkpoint 扫描、原失败原件和跨 attempt 复用链始终按真实 operation 记录认证。

partitionEvidence容器中的rounds是原局部结果的副本，不能以聚合的inputDigest/failure替原owner认证。读取先核唯一partitionId与原local绑定、完整rounds按引用顺序精确拼接；全局partitioned_final重算同planDigest及各local输入摘要，早退单local容器保原binding/inputDigest。 早退容器携带的续审诊断必须与该局部原件一致；跨正式重试的原拒稿只沿局部 resultRef 认证。随后仅沿各原resultRef执行既有完整Native强认证；嵌套refinement.prior/repair-input沿同一机制，错ref、错输入、删改重排round或重复owner均显式失败。

同一原Native强认证接缝也供精确code_review格式续审的原result/plan/checkpoint引用读取复用，核原canonical record、请求/schema/prompt/模型、失败身份及停止状态；不新增raw role或平铺pin，不给旧缺席补ref，不解析原文取得stage、accept或业务权限。

Grok 的格式拒绝须另核 [[grok-structured-runtime]] 的原生终态和确切停止证明。其失败稿继续走同一不可信原文和 Git 材料边界。

Cursor 的格式拒绝沿 [[cursor-structured-runtime]] 核对原 ACP 会话和 prompt 请求身份、原响应终态及进程停止证明，再接入同一草稿返修。

Codex 的原生工作树格式拒绝沿 [[codex-native-worktree-structured]] 冷验原 thread、turn、prompt、终态及脱离进程停止证明，按原冻结 schema 重新确认拒绝。

同一store当前operation内可按commonDir与SHA复用纯JSON解码（包括语法拒绝），按原字节总量以32 MiB限制保留，超出时释放缓存后继续核验原件。每次扫描以传入的当前checkpointRefs建立独立读取快照，逐份重新读取并核CAS摘要；同次root/artifact/inspect共享已核字节与解码，下一次仍重新认证全部可达typed/失败来源、资源及canonical record。切换operation或commonDir清除纯解码作用域；返回独立对象，调用者修改不能污染后续扫描。当前refs改变、CAS损坏、role或原生状态变化仍按原门禁拒绝。

协调器在同一历史查询内可保存已核的根stage wrapper与raw SHA索引，选定阶段后按精确resultRef重读正文并检查角色。索引与完整读取走同一原件认证，完整证据接口仍可查询原文及全量JSON。

失败请求/dispatch/payload、原failed观察与canonical身份共用一个认证前缝，原文packet/SHA/CAS仍另核；Git材料不借raw权限。后续正式cancelled的原nativeStopped由真实provider回执解释，不硬编码provider的nativeStatus字符串。新Git材料分支另外要求removed checkpoint.stop与canonical cancellation的session/thread/turn/state、nativeStopped、acknowledged、nativeStatus和error原值完全一致；旧raw不因新增Git门槛被要求改签其历史checkpoint。

同一新Git材料观察接缝接受有原failed资源观察的canonical failed，或已正式cancelled的历史记录；两者均强核原完整绑定、removed及stop全字段一致。failed 不得用 allowStoppedSource 绕过原 failed 观察；cancelled允许原失败未被旧版观察，不回签旧failed。具体ZCode任务/原公开终态认证及材料选择仍由adapter/coordinator负责，该认证不授格式、raw、output、成功或自动重试。

Grok P0 分析、完整 P1 细化生成及 P1 只读独审在未公开线程或回合时逾期退出，原派发与资源中的空槽和 canonical record 中的缺席表示同一身份状态。已停止的编辑任务材料和已停止独审的继续资格均要求原 failed 观察、正式 removed、精确停止和完整身份。成功结果及不可信 final 仍各有独立认证。

Grok P1 只读独审的精确周期进程观测故障按原派发核对 `created/running`、`created/failed` 和 `removed/failed`。原回合未公布，canonical Native 启动与停止、正式资源和原失败逐值对应。前两条观察必须属于同一未发布调用，后续结算独自不能替代原运行或失败观察。
