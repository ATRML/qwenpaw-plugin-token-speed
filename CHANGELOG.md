# v2.2.0 — 2026-12-25

- 只在本轮有可靠报价时显示计费卡和当前渠道的今日消耗。没有固定抵扣规则的 Auto 隐藏参考区间。
- 更新方舟个人版文本系数和活动、百炼北京模型与缓存价格、DeepSeek 峰谷规则及美元标准档价表。
- 端点优先，隔离国际站、兼容网关和不同厂商的套餐。修复相似型号串价、缓存字段漏读、历史时间错用和自定义套餐漏记。
- 同步安装包、源码与锁文件版本，保留用户的价目覆盖层和本地账本。

# v2.1.0 — 2026-11-21：通用性增强（多 provider 美元刊例价 + 货币分桶 + 文案中立化）

从"阿里计价器"重定位为"通用 LLM 计价器"。阿里 Token Plan 的证据门控路径一字未改，既有 79 个行为/生命周期断言全部保持绿色；本次为纯增量。

## 通用计价

- **内置三大 provider 美元刊例价**：`pricing-data.js` 新增 `PRICING.usd`（OpenAI / Anthropic / Google Gemini），标准档快照 2026-11-21，复用既有 `tiers` 阶梯结构。OpenAI 含 gpt-5.x/4.1/4o/o 系，Anthropic 含 opus/sonnet/haiku 系，Google 含 gemini-2.5/3.x-pro 系；长上下文按输入 token 跳档（gpt-5.4 >272K、Gemini Pro >200K、Haiku 5.5 >100K）。只收有把握的官方价，未入表模型不显示金额（不猜）。
- **渠道自动识别**：`channel.js` 在 dashscope 之后、自定义渠道之前插入 openai/anthropic/google 判定，只认 provider 名/端点证据（api.openai.com / api.anthropic.com / generativelanguage.googleapis.com）。不做模型名兜底——第三方转售 gpt 不会被误判成官方刊例价；Google Vertex（aiplatform）价不同，不套 Gemini 标准价。
- **货币维度**：新增 `usd` 计价单位。`pricing.js` 增 `usdEntryFor`/`calcUsd`/`isUsdChannel`，`costUnitFor`/`channelHasPriceTable`/`calcCost` 接入 USD 分支；`moneyFields` 通用传递无需改。账本 `ledger.js` 增 `usd` 独立分桶（含 `byModel.usd`），美元/人民币/Credits/额度互不混算。
- **UI 货币感知**：悬浮条费用 chip、详情计费卡、用量行、今日账本、燃烧率（新增 `$/min`）均按 `costUnit` 分支显示 `$`/`¥`/`◈`/`▣`；渠道标签与 hover 说明新增三 provider。USD 面板全篇无 ¥、无 credits 摊销选择。
- **覆盖层**：`usd.<provider>.models` 经 tiers 校验前置合并，可修正/补充美元价目；坏结构整份忽略不崩。

## 交互降噪：账本摊销按需开启

- **"选择套餐"下拉默认收起**：摊销公式 `credits × 月费/月额度` 预设用户真付了月费，但免费额度/试用/赠送 credits 的人并不订阅——给不付费者常驻一个付费档位下拉是无中生有。改为 opt-in：账本有 credits 时默认只显示一个不起眼的"按套餐摊销"入口，点击才展开档位选择（`localStorage["qp_token_speed_amort_on"]` 持久化），可"收起"隐藏；计费卡的摊销折算同步门控。不订阅的人永远不用看见它。纯不碰 Token Plan 的人本就看不到（早已按 `credits>0` 门控）。

## 文案中立化

- `plugin.json` / `package.json` / `README` 重定位为通用 LLM 计价器，多 provider 美元计价前置，阿里百炼降为受支持渠道之一。README 增美元计价来源（OpenAI/Anthropic/Google 官方页）与 USD 覆盖层示例。

## 测试

- 新增 8 个 USD 回归场景（渠道识别证据门控/Vertex 不误判/转售不猜、三 provider 计价 golden、长上下文阶梯、未入表不猜、端到端 + 多货币账本分桶、USD UI 语义、USD 覆盖层）。回归 66 → 73，生命周期 13 不变，合计 86 全绿。ESLint / tsc checkJs 零告警。

---

# v2.0.0 — 2026-11-21：架构级重构（真实 ESM + esbuild + 渲染总线）+ 工程工具链 + 测试重做

行为与 v1.20.0 完全一致（计价 golden 值、流式口径、UI 语义全部由回归锁定）；本次只换骨架，不换精密逻辑。

## 架构

- **真实 ESM + esbuild 打包**：取代"按序号拼接恰好 16 个片段"的字符串构建。`src/index.js` 为生产入口，esbuild 打成单文件 IIFE `dist/index.js`，自包含、零运行时依赖。模块数量不再受硬约束。
- **渲染总线（依赖倒置）**：新增 `renderer.js`，引擎（turn/metrics/stream/init）只经总线调用 UI，不直接依赖 DOM。UI 模块加载后注入真实实现；UI 缺失或失败时引擎静默降级。测试可注入 noop，无需 DOM mock。
- **数据与逻辑分离**：价目表抽成纯数据 `pricing-data.js`（PRICING / TP_PLANS / 覆盖层 IIFE），计价引擎留在 `pricing.js`。调价只改数据。
- **跨模块可变态集中**：新增 `store.js` 收纳 pageLeaving / streamEpoch / activeLlm / providerMap / states，解决 ESM 只读绑定无法跨模块重赋值的问题。
- **函数体逐字保留**：历经 P0/P1 多轮修复的流式/计价/分段逻辑原样保留，仅改 import/export 与 store/renderer 引用。`escHtml` 提升为 `utils.js` 共享导出，打破 bar↔panel 循环依赖。
- 删除 16 个旧拼接片段（`src/01-core.js … 16-init.js`），由 23 个职责清晰的 ESM 模块取代。

## 工程工具链

- `package.json`（type:module）+ npm scripts：build / lint / format / typecheck / test / verify。
- ESLint 9 flat config（src 浏览器全局 + `__QP_TS_VERSION__`，scripts/test 按 ESM/CJS 分别配置），零告警。
- Prettier + EditorConfig 统一风格。
- `tsc` checkJs 类型检查（jsconfig，strict:false）：渲染总线签名以 JSDoc 声明契约，动态 DOM/fetch 访问定向标注，零类型错误。
- `build.py` 改为委托 esbuild 的兼容入口（`python build.py` 仍可用）。

## 测试重做

- **66 行为回归**（`test/regression.cjs`）：计价 golden、流式口径、稳定性、UI 语义。harness 改为直接 eval esbuild 测试 bundle（`test/entry.js` 暴露 `window.testApi`、置空渲染总线），取代旧的 marker 字符串注入。
- **13 生命周期专项**（`test/lifecycle.cjs`，新增）：用 DOM mock 覆盖旧套件盲区——双注入守卫、injectBar 幂等、init 主循环（error 帧延迟判定/静默补测）、渲染总线降级、pagehide 分类、路由切换、hideAnchor DOM 卫生与短路、ESC/外点关面板、详情面板增量实时刷新。
- **退役 v1.13 文案锁套件**（`test_legacy.cjs` / `test_all.cjs`，27 场景）：其精确文案断言是脆弱债，行为价值已由上述 79 个行为断言覆盖。旧文件保留在 git 历史。
- 测试入口单独打包（`dist/test-bundle.js` / `dist/lifecycle-bundle.js`），**生产 `dist/index.js` 不暴露任何测试钩子**。
- 新增最小无头 seam：`store.testMode` 禁用后台渠道刷新（生产永不置位），避免测试 fetch 污染宿主响应体。

## 公开仓库卫生

- 面向 GitHub 公开：README 重写（架构/开发/计价来源/隐私），新增 CONTRIBUTING 与 CI。
- 清除内部实测记录与本机路径；自定义 provider 示例名中立化；测试会话 ID 中立化。
- 统计与账本仅本机 localStorage，无任何上报。

---

# v1.20.0 — 2026-11-20：阿里云百炼 Token Plan credits 计价 + 仪表甲板前端重设计 + 稳定性加固

## 新计价体系：百炼 Token Plan（credits）与百炼按量（dashscope）

- 官方换算（用量与额度页 qwen3.6-plus 对拍示例实证）：credits/万tok 数值 = 刊例价 元/百万tok 数值（1 credit = 0.01 元刊例价）。示例：输入 8349 tok → 1.67 credits ⇒ 2 credits/万tok；缓存 40794 → 0.82 ⇒ 0.2；输出 573 → 0.69 ⇒ 12。
- 渠道判定只认证据：专属端点 token-plan.<region>.maas.aliyuncs.com 或 provider 名含 tokenplan → tokenplan；dashscope.aliyuncs.com 通用端点 / provider 名含 dashscope|bailian → dashscope（人民币刊例价）；coding.dashscope.aliyuncs.com → coding。base_url 证据优先于 provider 名（与 v1.8.0 修 DeepSeek 误判同一原则）。
- 价表覆盖 Token Plan 文本模型白名单（qwen4-max / qwen3.8-max / qwen3.8-flash / qwen3.7-max / qwen3.7-plus / qwen3.6-plus / qwen3.6-flash / deepseek-v4.1-flash / deepseek-v4-pro(-0813) / deepseek-v4-flash-0731 / glm-5.3/5.2/5.1/5 / kimi-k2.7-code/k2.6/k2.5 / MiniMax-M2.5），刊例价 2026-11-20 对拍百炼模型价格页（华北2北京）。
- 阶梯计价：plus/flash 系按单次请求输入超 256K 跳档（qwen3.7-plus 2/8→6/24，qwen3.6-plus 2/12→8/48，qwen3.6-flash 1.2/7.2→4.8/28.8）；glm-5.1/5 按 32K 分档。
- 官方夜间折扣（北京 22:00–08:00，UTC+8 换算、与本机时区无关）：qwen3.8-max/flash 4 折，deepseek-v4-pro-0813/v4-flash-0731/v4.1-flash(-1017) 5 折。对拍洞察：deepseek 系 5 折 × 忙时刊例价恰等于闲时刊例价（2×0.5=1、8×0.5=4、9×0.5=4.5…），故 base 填忙时价 + night:0.5 自洽。
- qwen4-max-preview 预览期（11/11 10:00–11/25 24:00 北京）2 折，夜间再 4 折（官方明示叠加 0.8 折）；预览版无独立刊例价，按 qwen4-max 刊例价计，面板标注"估算"（assumedBase）。
- auto 智能路由：底层模型不定 → 全表当前时刻参考区间（与别名区间同口径，不假装精确）；未入表模型（图像/视频/语音等）不显示金额。
- 缓存命中单价只填官方已公布的（qwen4-max 0.5 / qwen3.8-max 1.5 / qwen3.6-plus 0.2 / kimi-k2.6 1.1 / MiniMax-M2.5 0.21）；未公布的缓存部分按输入价估算并在面板标注。
- dashscope 按量渠道复用同一张刊例价表（单位换回人民币）：deepseek 系标 bailianPeak 按忙/闲时（忙 08–22 北京）；Token Plan 的夜间/预览折扣不适用于按量（官方明示两套体系独立）。
- 覆盖层支持 tokenplan.models 前置合并（tiers 结构校验，坏条目整份忽略不崩）。

## 前端重设计：Instrument Deck（仪表甲板）

- 悬浮条仪表化：状态·模型短标·速度·输出·费用 chip（credits 金 ◈ / 人民币 ¥ / 套餐蓝 ▣）·详情；生成中顶部扫描线动画。算不出钱不显示 chip（宁可空着不猜）。
- 面板三卡 hero：速度卡（实时 sparkline + 燃烧率 credits/min 或 ¥/h，只算输出侧）/ 输出卡 / 计费卡（credits 大数字 + 刊例价折算 + 套餐档位摊销；人民币尖峰/低谷标注；套餐额度）。
- Credits 三分量分解条（输入/缓存/输出）+ 阶梯/估算/折扣口径全部标注。
- 今日消耗账本：本地滚动流水（300 条，sid+turnKey upsert，刷新恢复不重复计账），聚合回合/输出/credits/人民币/额度 + Top3 模型；有 credits 时提供 Token Plan 档位选择（Lite/Essential/Standard/Pro，官方 2026-11-16 价格），按订阅实际成本摊销今日 credits。
- 视觉：炭黑玻璃底 + 三色语义（薄荷=速度 / 金=Credits / 蓝=输出），CSS 变量化，窄窗响应式、prefers-reduced-motion；dream-skin 磨砂兼容块原样保留。
- 既有数据点与交互全保留：分段表增量同步（已有行不重建）、ESC/外点关闭、600ms 就地刷新、回放口径标注、历史用量恢复等。

## 稳定性加固

- 修 clone 流 tee 内存泄漏：monitorStream 对过期/缺失 state 也 cancel 已持有的 reader（旧版直接 return，Response.clone() 的未读分支会把整条响应累积在缓冲里，停止重发/快速切路由时泄漏）。
- SSE 单行未终止缓冲上限 4MB：病态网关输出按中断流收尾，不再无限增长拖垮页面。
- localStorage 配额溢出不再静默丢结果：丢最旧一半重试一次；lastResult 解析按 raw 字符串内存缓存（面板开着不再每 600ms 重新 parse 上百 KB）。
- 修孤儿 document 监听器：面板同一拍内被关掉时不再挂延迟外点监听。
- hideAnchor 短路：隐藏成功后不再每 3s 全量 TreeWalker 扫 body（会话切换重置 + 30s 强制复扫兜底重挂载）。
- init 子系统隔离：样式/挂载/路由/渠道任一失败不拖垮统计主循环；单拍失败不终止循环；window resize 立即重定位悬浮条。
- retro 补算签名纳入 credits 明细/折扣/auto 区间；补算后账本金额同步更新。

## 兼容性

- 历史数据零迁移：旧结果无 tp/costUnit 字段照旧渲染；plan 渠道面板仍全篇无 ¥（摊销/账本人民币只对 credits 开放）。
- 全部函数名与数字格式保留（segRowHtml/syncSegs/buildDetailChart 等），测试 harness 零改动。

验证：66/66 回归场景（新增 16：TokenPlan 计价/阶梯/夜间/预览/auto/渠道证据/按量/账本/覆盖层/稳定性/UI 语义）+ 27/27 legacy 场景通过；dist 重建语法检查通过（195KB）。

# v1.19.1 — 2026-11-15：峰值-平均不变量兜底与死代码清理

- 终态补落"峰值不可能低于平均"兜底（v1.14.1 遗留项）：存在可测生成窗口的回合，峰值低于全程平均时取平均，详情面板不再出现"平均 > 峰值"的自相矛盾。两值口径不同（平均含首包等待、峰值只计有效生成窗口），兜底为展示自洽优先并注释标明口径 trade-off；单包/无可测窗口回合保持 v1.15.0"不捏造峰值"决策不兜底。
- 实时快照 peak 补同款 Math.max 兜底，兑现注释已承诺而代码未做的行为（此处两值同为 wall-clock 口径，兜底无口径差）。
- 移除 lastGapMs 死代码（02-state 定义 + 08-turn 三处维护）：批量冲刷判定在 v1.13.1 起改由 evWin 单片窗口直接取与上一事件的间隔，该字段只写不读；peakRaw/flushSkipped 为诊断数据仍在用，保留。
- FLUSH_TIP 文案复核：当前判定 = 单片 >600 tok 且距上一事件 ≥1.2s（evWin 窗口内），与文案"出现在 >1.2s 静默之后"一致，不改。

验证：50/50 回归场景 + legacy 全部场景通过；dist 重建语法检查通过。

# v1.19.0 — 2026-11-14：计价泛化补完与命名中立化

- 泛渠道计价全字段开放：PRICING.generic.models 条目新增 coef 套餐模式（额度=(输入+输出)×系数/10000，与套餐渠道同口径）与 start/end 限时窗口（UTC 毫秒，过期自动跳过回退下一条）；table 按量模式不变。任意第三方渠道现在都能配"按量 + 套餐 + 限时活动"完整计价。
- 显示单位数据化：moneyFields/实时快照新增 costUnit（plan=套餐额度 / cny=人民币），详情面板按单位渲染"套餐抵扣 xx 额度"或"费用 ￥xx"；旧数据无此字段按人民币显示，零迁移。
- 命名中立化：渠道代号 afp 更名 plan，UI 展示单位 "AFP" 全部改为"套餐额度"，悬浮说明改说人话；README/CHANGELOG 历史字面同步清洗，公开仓库不再出现内部计费单位缩写。
- 兼容性：旧历史回合 channel:"afp" 读取时自动归一（查价/显示/缓存重计标注全兼容）；运行时覆盖层旧键 u.afp 与新键 u.plan 都认（前置合并）；内部数据字段名（afp/afpLo/afpHi）保持不变，localStorage 历史零迁移。
- 自定义渠道完整链路：customChannels（provider 证据→渠道名）+ generic.models（渠道名→coef/table 价目+窗口）+ 覆盖层注入，任意中转/私有网关免改源码全字段计价。

# v1.18.0 — 2026-11-14：计费开放（运行时覆盖层 + 泛渠道价表）

- 运行时覆盖层：localStorage["qp_token_speed_pricing"] 放一份 JSON 就能加模型/调价/接渠道，不用改源码重建。用户条目合并进价目表且优先命中；JSON 解析失败或结构不对整份忽略并 console.warn，内置价目原样生效，绝不崩面板。支持 afp.base/afp.promo、deepseek.models/peakHours/weekendOffPeak、alias.keys 前置合并，generic.models/customChannels 整体注入。
- 泛渠道价表 PRICING.generic.models：{ channel, keys, table }，任意渠道配了表就按量算钱，详情面板自动显示"费用"（UI 零改动）。table 的 peak/peakHours/weekendOffPeak/cacheHit 全部可选：缺 peak 恒低谷、缺 cacheHit 缓存部分按输入价计。
- 自定义渠道映射 PRICING.customChannels：{ keys:[provider_id/base_url 子串], channel }，resolveChannel 在内置判定之后、other 之前匹配。
- 清理对其他本地插件的引用文案（孪生实现警告改为中性提醒），公开仓库不再出现私有插件名。
- 兼容性：默认配置下 afp/deepseek/coding/other 全路径行为与 v1.17.0 逐位一致；"无价表"提示只在渠道确实配过价表时出现，coding 等无表渠道保持静默。

# v1.17.0 — 2026-10-18：展示层重做

- 悬浮条收敛为状态、速度、输出与耗时，费用移入详情。
- 详情用速度与本轮输出双主卡，分开呈现四类耗时、输入/输出/缓存用量及计费。
- 明确“后端用量”和“观测估算”，拆分项标明已包含在总量内；历史未观测速度留空。
- 深蓝高对比配色、统一数字排版、响应式布局、键盘开启/关闭、减少动态效果支持。
- 百万级用量使用 M，输出悬浮提示保留完整数字；原有统计及会话生命周期保持不变。

# v1.16.0 — 2026-10-18：真实重连、后台完成与工具协议重建

在唯一专用临时测试对话中完成真实模型验证，包含 890/417 条历史切换、生成中重连、后台完成、停止重发、完成后保留实测指标和无副作用工具调用。

修复增量与终态全文重复计数；使用显式 reconnect/replay_end；整轮统一校准回放/正文/工具分区；区分前端断线和模型停止；恢复后台完成的精确用量而不捏造速度；保留历史显示 ID 更换后的实测指标；网络包统一采样时间；诊断落库节流；按 call_id 关联真实工具消息，并分列工具执行与续轮模型等待；防止聚合 usage 和历史供应商证据降级。46+27 共 73 个场景通过。

# v1.15.0 — 2026-10-18：统计正确性与流生命周期修复

- delta:true 按增量计数，不再按“已见全文”误删重复文本；delta:false 的完整快照按消息、类型和索引分别取差。
- 首包没有可观测的生成时段，不再把首包 Token 摊到后续包间时间里。单包段保留总量，速度显示不可测；正文、思考与工具参数的速度口径分开。
- 每个分段独立测速窗口；工具边界不再覆写最后正文时间。静默轮询与新正文共用等待游标；并行工具等待按时间并集统计，避免重复相加。
- 缓冲冲刷的排除标记随事件保留到窗口退出，后续小片不再把同一大包重新带入峰值。
- 后端 turn_usage 通过数值与物理量检查后优先校准；精确零输出、零缓存命中也能覆盖旧值。非本轮用量仍保留累计污染防线。
- “已生成”统一为正文、思考、工具参数的输出总量；“其中工具”为子集。实时和无精确用量的估算使用 ≈ 标记。
- 分段表在 usage 校准后逐行更新；保留 DOM 节点及滚动位置，修复头部已校准、旧分段行仍显示估算的问题。
- 请求发出时占用 epoch；旧请求的迟到响应不能覆盖新回合。停止操作仅标记指定 chat_id；工具专用输出中断也属于已中断。
- SSE 按事件边界解析，支持多行 data、CRLF/LF/CR 和任意 UTF-8 分块；观察器通过 clone 读取，原响应保持一致。
- 构建前检查模块完整性，写入版本标记，通过 Node 语法检查后原子替换产物。

验证：新增 30 个确定性回归场景；原有 27 场景、168 个断言通过。
测试口径更新：旧 AA 的 100ms 间隔与已安装 v1.14.1 的“静默至少 1.2s”规则矛盾，原版自身也失败；改为 1.4s，并用新场景单独验证连续大片不误判冲刷。
旧 A 的图表速度断言改为与新图表相同的包间增长口径，保留“峰值覆盖最高段速”要求。
浏览器另以本机合成 SSE 核对完整计量与 DOM，不调用模型、不消耗 API 额度。

# Token 实时速度 · 版本史

> v1.14.0 起源码在 src/（16 个模块），改动后运行 python build.py 重新生成 dist/index.js。

## v1.17.0（当前）：悬浮条与详情面板交互重设计

- 视觉与交互重设计：毛玻璃质感、悬停态、分区线
- 构建验证 + 全场景手工回归通过（含桌面端冷加载场景）

## v1.15.0 – v1.16.x：诊断与交互细节迭代（中间版本记录从略）

## v1.14.0：源码工程化——单文件拆分为 src/ 下 16 个模块，新增 build.py 拼接构建（行为不变）


## v1.14.1（2026-10-11）：修「平均比峰值高」

- 现象（用户截图，生成中）：`平均 560.8 tok/s` 高于 `峰值 464.5 tok/s`——数学上不可能，属统计自相矛盾。
- 根因：`tick()` 的「批量冲刷剔除」（v1.13.1 引入）只看「单片 >600 tok 且贡献窗口增长过半」，
  而高分片模型（deepseek-v4.1-flash 等）正常流式本身就按大片推送 → 真实爆发被当成补发尾巴
  反复剔除，峰值被压到全程平均之下。
- 修法：
  1. 冲刷剔除收紧为「必须出现在 >1.2s 静默之后」——那才是补发尾巴/网关缓冲刷出的签名
     （间隔由 `addDelta` 与参数帧写入 `st.lastGapMs`）；连续大片推送不再剔除。
  2. 新增 `peakRaw`（不做任何剔除的原始峰值）与 `flushSkipped`（疑似冲刷但按连续流保留的次数），
     两者一并进 `qp_token_speed_diag` 诊断，下次再出怪数字可直接对证。
  3. 不变量：`峰值 = max(峰值, 平均)`——`endTurn` 与实时快照两处都兜底，杜绝面板再自相矛盾。
- 面板「平均」chip 补了 hover 口径说明（平均含首字与工具等待，天然低于峰值）。
- 改动文件：`src/02-state.js`、`src/05-channel.js`、`src/08-turn.js`、`src/09-metrics.js`、`src/14-ui-panel.js`；
  `python build.py` 重建 dist，`node --check` 通过。纯前端改动，**F5 刷新即生效**。



- 单文件 `dist/index.js`（2388 行）拆为 `src/01~16` 共 16 个模块，`build.py` 按序拼接出
  `dist/index.js`（仍是单文件 IIFE，无打包器依赖；插件加载方式不变）。
- 原文件头 170 行版本史移至本文件，头部只留摘要。
- 去重（语义逐分支核对一致）：5 处内联的「2s 滑动窗口推入+裁剪」统一为 `pushWin()`；
  `closeSegForTool` 与 endTurn / 停顿补测内联的「收段」代码统一为 `closeCurrentSeg()`。
- 校验：剥离注释后与 v1.13.2 逐行 diff 零差异；helper 有等价性单测；`node --check` 通过。

---

## 历史版本（v1.0.x ~ v1.13.2，摘自原 dist/index.js 文件头）

- v1.0.x：初版；v1.0.9 加方舟 套餐抵扣显示（官方计费规格文档）
- v1.1.0（2026-09-13）：多会话/极端场景重构
1. bar 改 position:fixed 挂 body 直下 + pointer-events:none——旧版把 bar 插进
消息列表/输入框内部（React 管理区），React 重渲染与插件每秒重插打架，导致
bar 位置漂移、思考折叠面板被 remount 重置（"一点开瞬间又折回去"的根因）
2. 全部统计函数显式传 st（会话 state），消灭全局 workingState 串台
3. endTurn 结果按流所属会话 sid 存取（旧版按"当前 URL 会话"存导致数据错位）
4. startTurn 重置 finalUsage；SSE 结束处理缓冲区残留行（防丢 turn_usage）
5. 防重复注入 window.__qpTokenSpeedLoaded；fetch 正则兼容 query string
6. 切回"正在生成中"的会话立即恢复实时态
7. states LRU（>12）+ localStorage 治理（>80）+ 结果带时间戳
8. completion 防虚高（agentic 累计值判定）；ratio 自校准钳制 0.2~5
9. 纯生成速度改用分段时长求和；停顿补测段收尾用最后 delta 时刻
10. running 态渲染节流 250ms；DeepSeek reasoning 计入总量（兼容 text/content 两形态）
- v1.2.0（2026-09-13）：合并 套餐额度 计费功能进重构版
calc套餐额度=(输入tok×系数+输出tok×系数)/10000（2026-09-01 起入=出系数）；
方舟套餐内模型显示套餐额度 且不计人民币，DeepSeek 官方 API 才计人民币
- v1.3.0（2026-09-13）：详情面板 + 修复
11. 修复"· 20709天前"：v1.0.x 时代存的 lastResult 无 ts 字段，Date.now()-0
算出 5 万年。ts 缺失时不再显示年龄标注
12. 分段速度折线图从 bar 上的 90×18 迷你 SVG 升级为独立详情面板：点击 bar 展开，
含大号折线图（Y 轴刻度/悬浮提示）、分段明细表、完整汇总（峰值/平均/缓存/套餐额度）；
bar 本身不再放图。bar pointer-events 改 auto 以支持点击（悬浮位置在输入框
上方空隙，不遮挡任何交互元素）
13. 防虚高规则优化：纯对话特征（无工具等待且分段≤2）直接信精确 usage；
agentic 回合（有工具等待/多段）才用保守判定 _gen>估算×2.5+30 保留估算。
旧规则在估算偏差大的短回复上会保留明显偏低的估算值
14. lastResult.segments 存全量（上限 200 段）供详情面板绘制
- v1.4.0（2026-09-13）：口径统一（用户拍板"思考算入速度"）+ 防御性兜底
15. 思考（reasoning）完全并入速度统计：建段、计入纯生成时间与峰值——
"生成速度"=(思考+正文)/(思考时间+正文时间)，物理真实的生产速度。
同时修正 v1.3.0 口径错乱 bug：旧实现思考计入总量（分子）但不建段
（分母），思考占比大时 genSpeed 虚高
16. 纯对话路径信 usage 前加物理量级兜底：completion/耗时 > 2万 tok/s 判为
非物理值（脏 usage），token 与计费均回退估算口径（修 50万tok/0.1s 脏数据路径）
17. 标签"工具等待"→"等待"（>2s 停顿可能是模型慢/网络卡，不一定是工具）
18. "总计"→"消耗"消歧义（它是输入+输出的消耗口径，不是本轮生成量）
19. endTurn 时 model 为空则重试读 DOM（修历史数据 model:"" 导致 套餐额度/费用不显示）
- v1.5.0（2026-09-16）：真实长任务暴露的三处口径 bug（870k 消耗回合复盘）
20. 修"峰值"只算最后 2 秒：旧实现 endTurn 从滑动窗口（已被裁到尾部 2s）算
峰值，长回合早期爆发段全被丢（实测：面板峰值 655.7，第 1 段实际 3725）。
现在 tick() 里实时维护 peakMax，全程追踪
21. 分段口径统一：usage 被采信时，分段 token/峰值按 tokenCount/segSum 比例
换算到精确口径（钳制 0.2~5）——否则详情面板 chips=精确值、分段表/折线图
=估算值两套数字打架（实测：分段和 22.8k vs 已生成 12.3k，每段 120+ 而纯
生成只有 82）
22. ratio 自校准改按模型分表（qp_token_speed_ratio_map）：glm-5.3 强制思考
的真实压缩比（completion/估算 ≈0.5）与 glm-5.3-flash（≈0.9）差一倍，
全局单一 ratio 互相污染；未知模型回退旧标量 ratio
- v1.6.0（2026-09-16）：中途接入回放识别（修"切换会话后显示 2258 tok/s"）
23. 新增回放识别：切换/中途打开"正在生成中"的对话时，QwenPaw 会把本轮已生成
内容经同一 SSE 补发（实测 2222 tok/s 持续 24s，而 flash 解码上限 ~150 tok/s），
照单全收就算出"纯生成 2258 tok/s"这种非物理值。判定：单事件 >600 tok，或
3s 后 2s 窗速率仍 >800 tok/s，或累计 >20000 tok；已判回放后，静默 >1.5s 或
速率回落到 <500 tok/s 视为补发结束。真实爆发只持续 1s 量级，不会误判
24. 回放 token 只进 replayTokens，不进 tokenCount/分段/速度/峰值；但计入总量与
费用（它确实是真扣费的生成量）。判定成立时探测期已计入的数据整体作废
25. 判定必须早于分段/计时：否则回放窗口被并进第一个 live 分段，接入后的真实
速度会被稀释成"慢速"（回放→live 切换时重置 currentSeg 与 live 起点）
26. 展示：回放期悬浮条显示"中途接入·回放中 N tok"（不再显示 0 或虚高速度），
完成后显示"已回放 N tok"；详情面板加中途接入说明与"回放剔除"chip；平均
速度分母改用接入后时长；回放不参与 ratio 校准（防污染）
27. usage 校准走 attached 独立通道：中途接入时 usage 的 completion 含回放，
与 live 流式估算口径本就不同，不走"累计污染/物理兜底"判定；计费用 usage
真值、显示用 live 口径
- v1.7.0（2026-09-16）：详情面板实时刷新 + 中途接入文案瘦身
28. 面板实时刷新：旧版面板内容是"点开那一刻"的快照，生成中要看得关掉再点开。
现在面板打开期间 600ms 轮询，数据变了就地重绘（保留元素与滚动位置，不重建
DOM），回合结束、会话切换自动跟上；数据没变不重绘（省重排）
29. 修生成中面板状态显示"出错"：statusText 只认 done/abort，running 落到 else 分支
30. 中途接入文案瘦身：面板长句压成一行「⚡ 中途接入 · 回放 N tok 不计速」（口径细节
收进 hover title）；状态行不再追加"·中途接入"，去掉"回放剔除" chip，悬浮条改成
「回放中 N tok」/「已接入 · 回放 N tok」
31. bar 三处"生成中"渲染统一走 runningView()（口径不再各写一份），面板新增"速度"
chip（活 state 的 2s 窗实时速率）
32. 兼容后端显式 replay_end 帧：已判中途接入时见到即结束回放态（不再只靠 1.5s
静默超时兜底）；未判接入时不关探测（保留"探测期整体作废"的回溯能力）
33. 新增事件类型普查（localStorage: qp_token_speed_event_census）：整页会话每种
SSE 类型记一次"键名外壳 + 出现次数"，用来实证 replay_end / tool_call /
tool_result 到底发不发、外壳长什么样（下一步语义分段的先决证据）；只记键名与
长度，不落正文
- v1.8.0（2026-09-16）：计费渠道按 provider 判定（修"明明用 DeepSeek 却显示套餐额度"）
34. 病根：同一个模型名（deepseek-v4-flash）在火山方舟 Agent Plan 套餐和 DeepSeek
官方按量都在卖，插件旧逻辑只看模型名（且把 deepseek-v4-flash 列在 套餐系数表里），
必然把官方按量的回合算成套餐抵扣。现在金额归属由 provider 决定：
provider_id 含 agentplan / base_url 含 /api/plan/ → 方舟套餐（套餐抵扣）；
provider deepseek 或 base_url 含 deepseek.com → DeepSeek 官方（人民币）；
其余渠道 → 不显示金额（宁可不显示，也不猜一个错数）
35. 三级证据链：本回合 SSE usage.provider_id（最准）→ GET /api/models/active 的
active_llm（同源免鉴权，20s 缓存，可带 X-Agent-Id）→ 会话记忆/模型名兜底。
model 字段同样按 usage.model_name → active_llm.model 取值（model_name 常为空，
旧逻辑会退回 DOM 里的默认模型，导致模型与渠道都对不上）
36. usage.provider_id 为空（后端估算型 usage）时不算金额，留空等下一级证据补齐；
补齐后（异步返回）就地重算当前会话最后一条结果并重绘，不让用户看到错数
37. 状态不再乱报"出错"：流异常结束但已有输出 → "已中断"（原因收进 hover），
只有"零输出"才算"出错"；流内 error 帧改延迟判定（1.6s 内还有新事件就忽略），
修"生成中被瞬时 error 帧判死"；识别 POST /console/chat/stop（用户点停止）→ 已中断
38. 结果里记录 endCause（stream_end / error_frame / read_error / user_stop）与
errMsg，hover 可见（这正是过去"莫名其妙出错"取证要看的东西）
39. 面板新增"渠道"chip（方舟套餐 / DeepSeek 官方 / 渠道未识别），金额 chip 改名
"套餐抵扣"（原 套餐额度）与"费用"（¥）—— 黑话退场，"为什么是 套餐额度"一眼可查
- v1.9.0（2026-09-16）：分段明细增量追加 + 页面刷新中止分类
40. 分段表不再整块重绘：生成中开看板，每拍只把"新出现的段"append 到表尾，已有行
不动、滚动位置不丢（用户反馈：每次弹新分段整块刷新，下面的分段看不了）；
最后一行是"进行中段"时只更新该行自身数字；数据回退（会话切换/换结果）才整体重建
41. 页面刷新/关闭导致的中止单独分类：pagehide/beforeunload 已触发且零产出 →
"已中断（页面刷新）"（endCause=page_refresh），且不落库、不覆盖该会话上一条
结果——修"刷新时看到'一个 token 都没产出来就失败了'"（那是导航掐死流，不是真失败）
- v1.10.0（2026-09-16）：按官方核对文档更新计费口径
42. 限时活动系数（北京时间，到期自动回退基础表）：deepseek-v4.1-flash
2026-09-15～09-28 五折 0.25（基础 0.5，基础档补入系数表）；Auto 模式
2026-06-10～11-08 系数 0.5（exact 匹配，活动后官方系数未定 → 届时显示"系数未知"不猜）
43. 新增 Coding Plan 渠道识别：base_url 含 /api/coding → 渠道 coding，面板显示
"Coding Plan · 按请求次数计（不报金额）"。它与 Agent Plan(/api/plan/v3, 套餐抵扣) 是
两套计费，绝不能套 套餐系数或人民币价表（官方手册 2026-09-16 明确）
- v1.11.0（2026-09-16）：路由别名 ark-code-latest = Auto，不再"系数未知"/不给宽区间
44. ark-code-latest 是控制台选模的路由别名（手册方式 B：控制台"开通管理"页选目标，
切换后 3–5 分钟生效；Auto 只能这样用，Model Name 不能直接写 Auto），SSE/配置里
只带别名、QwenPaw 本地无接口可查实际路由（/api/models/active 与 /api/models 均已
核实只有别名）。用户确认该别名即走 Auto → 按官方明示的 Auto 计费：
活动期（2026-06-10～11-08）固定系数 0.5，不随底层路由（kimi-k3 等）变化 → 精确算；
活动结束后官方系数未定 → 回退给 0.25~10 参考区间并在 hover 标注，绝不假装精确。
模型名后加"（Auto）"角标，hover 说明规则与如何改成精确的具体模型名
- v1.12.0（2026-09-16）：工具调用参数计入 token（普查实证外壳后实现）
45. 依据真实事件普查（localStorage qp_token_speed_event_census）确认工具帧：
type:"data" + delta:true + data.{call_id,name,arguments}（与 text 帧同构的
流式分片），plugin_call / plugin_call_output 为工具起止边界（各 1500+ 次实测）。
参数分片累计为 st.toolTokens，**单列**：不进正文 tokenCount/分段/速度/峰值
（口径 B，用户拍板倾向），但计入实时金额（completion_tokens 本就含它，实测约
占输出 30%）。悬浮条生成中/结束态与详情面板新增"工具 N tok"项。
46. usage 校准拆分精确 completion：采信 turn_usage 时按"正文估算:工具估算"比例
把 completion_tokens 拆成 tokenCount 与 toolTokens（两者之和=精确值）——
否则重工具回合会因 completion 远大于正文估算被误判"会话累计值"，且正文速度
被工具 JSON 字符量污染。累计污染判定改用 正文+工具 估算合计。
47. 回放（中途接入补发）期的 data 参数帧与正文一样剔除，不污染实时工具 token。
plugin_call/output 帧本轮只作"流还活着"的心跳；语义分段（用边界帧替换 >2s
静默启发式）留待下一版。
- v1.13.0（2026-09-16）：语义分段 + 评审报告正确性修复（一次卫生批）
48. 语义分段：plugin_call=工具开始、plugin_call_output=工具结束，是天然的段边界。
正文在工具开始时即收尾成段（旧版靠 >2s 静默猜，62.5% 的工具循环静默<2s 看不见）；
工具运行期不计正文段，工具结束后下一片正文开新段。纯对话仍保留 >2s 静默兜底。
49. 双流竞态（评审 P0-1）：每次 /console/chat 分配单调 epoch，旧流迟到的事件/中断/
收尾若 epoch 已过期一律丢弃——修"停止→立即重发，旧流的 abort 把新回合判死"。
50. retro 证据击穿（评审 P1-5）：force 补算只允许从 other/空渠道升级，usage 实证过
的 plan/deepseek/coding 历史结果谁也不能改（防切渠道后旧会话金额被重算）。
51. sid 正则大小写（评审 P1-3）：/chat/<id> 改大小写不敏感，兼容未来非小写 ID。
52. 模型缓存时差（评审 P0-2）：新回合开始强制刷新一次 /api/models/active（20s 缓存
仍用于周期轮询），消除"刚切模型 20s 内发消息按旧模型系数计费"的窗口。
53. hideAnchor 收窄（评审 P0-3）：隐藏"懂你所需/伴你左右"标语时排除聊天气泡与本
插件元素，防误伤用户消息（标语通常是 <30 字的独立小节点）。
54. 面板支持 ESC 关闭（评审 P2-3）；非 SSE 响应（content-type 不含 event-stream）
不进入流监听，避免 200 JSON 错误体被当空回合判"完成"。
- v1.13.1（2026-09-17）：治"莫名其妙的峰值"（用户实测真身：中途接入回合 live 1086 tok/s、
峰值 12335.8 tok/s、3 段全在 1000+ tok/s，而真正已生成只有 80.0k）
55. 回放期的"静默"判据改用上一次**任意**事件（含工具帧/参数帧）：补发的 agentic 历史里
本来就有工具执行的间隔，旧版只看正文 delta → 一遇这种间隔就误判"补发结束"，把后面
还在冲刷的补发内容当 live 计（速度、分段、峰值一起失真）。
56. 静默后回来的第一坨若单事件 >600 tok → 仍按补发处理（真恢复生成的第一片正文不会一次
600+ tok）：直接堵住"补发尾巴砸进来被当成 live"这个峰值来源。
57. 速率转 live 的判据从"2s 窗跨 >0.5s 且 <500 tok/s"收紧到 >1.2s，防补发途中的慢段误判。
58. 峰值兜底"批量冲刷"：单片 >600 tok 且它占了 2s 窗增长的一半以上 → 这一窗口衡量的是
"一大坨一次性砸进来"（补发尾巴/网关缓冲刷出）而非解码速度；剔掉那一片后重算，峰值与
实时速度都不再被它带飞（判据用"占比"而不是固定速率阈值：正常批量流式的每片都小于半
个窗口，不会误伤）。结果标 flushPeak，面板"峰值"悬浮提示会说明。
59. 诊断钩子 localStorage['qp_token_speed_diag']：记录本轮最大单片（token/字符/时刻/阶段）、
回放结束原因、静默后又来大坨的次数、各段事件数与最大单片——下次再出怪峰值一看便知。
- v1.13.2（2026-09-17）：纯结构重构，零行为变化——价目表/系数表/活动窗口/高峰时段/
别名文案全部摘出进统一的 PRICING 静态数据区（{ keys:[模型名子串], ... } 形态）：
以后调价只改 PRICING 一块，新增模型 = 加一条 { keys, coef/table }，逻辑代码不用碰；
高峰时段规则也进了数据区。
