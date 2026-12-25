// ════════════════════════════════════════════════════════════════════
// 价目表 · 计费静态数据（纯数据，与计价引擎 pricing.js 分离）——调价只改这一块
//
// 2026-12-25 核对，来源、计费范围和限制见 README。内置条目只匹配已知型号和日期快照。
// 覆盖层保持 keys 子串 / exact 全字匹配。所有活动使用北京时间，结束时间不含右端点。
const janEnd = Date.parse("2027-02-01T00:00:00+08:00");
function campaign(keys, coef, start, end = janEnd) {
  return { keys, coef, exact: true, start: Date.parse(start + "T00:00:00+08:00"), end };
}

// 国务院办公厅公布的放假区间，日期按北京时间 YYYYMMDD。周末补班仍为空闲时段。
export const CN_BREAKS = [
  [20260101, 20260103], [20260215, 20260223], [20260404, 20260406], [20260501, 20260505],
  [20260619, 20260621], [20260925, 20260927], [20261001, 20261007],
  [20270101, 20270103], [20270205, 20270213], [20270403, 20270405], [20270501, 20270505],
  [20270609, 20270609], [20270915, 20270915], [20271001, 20271007]
];
export const CN_PEAK = [[9, 12], [14, 18]];

export const PRICING = {
  // Agent Plan 个人版，纯文本。基础表包含长期优惠，限时活动优先。
  plan: {
    base: [
      { keys: ["doubao-seed-2.0-mini", "seed-2.0-mini"], coef: 0.25 },
      { keys: ["doubao-seed-2.1-lite", "seed-2.1-lite", "deepseek-v4-flash", "glm-5.3-flash"], coef: 0.5 },
      { keys: ["deepseek-v4.1-flash-economy"], coef: 0.6 },
      { keys: ["kimi-k3.2-flash"], coef: 1 },
      { keys: ["deepseek-v4.1-flash", "deepseek-v4.1-flash-1214"], coef: 1.25 },
      { keys: ["doubao-seed-2.2-turbo", "seed-2.2-turbo", "coze-2.2-turbo", "doubao-seed-evolving", "seed-evolving"], coef: 2 },
      { keys: ["doubao-seed-2.1-pro", "seed-2.1-pro"], coef: 2.5 },
      { keys: ["glm-5.3", "glm-5.4"], coef: 4.5 },
      { keys: ["kimi-k2.8-preview"], coef: 4.8 },
      { keys: ["deepseek-v4-pro"], coef: 5.5 },
      { keys: ["kimi-k3.1-pro"], coef: 7 },
    ],
    promo: [
      { keys: ["auto"], exact: true, coef: 0.5, start: Date.parse("2026-06-10T18:00:00+08:00"), end: Date.parse("2027-04-01T00:00:00+08:00") },
      campaign(["glm-5.4"], 3.6, "2026-11-23"),
      campaign(["kimi-k3.1-pro"], 3.5, "2026-10-24"),
      campaign(["kimi-k3.2-flash"], 0.75, "2026-12-23", Date.parse("2027-01-06T00:00:00+08:00")),
      campaign(["deepseek-v4.1-flash-1214"], 0.75, "2026-12-15"),
      campaign(["deepseek-v4.1-flash"], 0.75, "2026-11-25"),
      campaign(["deepseek-v4.1-flash"], 0.875, "2026-11-07", Date.parse("2026-11-25T00:00:00+08:00")),
      campaign(["deepseek-v4.1-flash"], 0.25, "2026-09-15", Date.parse("2026-09-29T00:00:00+08:00")),
      campaign(["kimi-k3"], 5, "2026-10-12", Date.parse("2026-10-26T00:00:00+08:00"))
    ]
  },
  deepseek: {
    models: [
      { keys: ["deepseek-flash", "deepseek-v4-flash", "deepseek-v4-flash-vision-exp", "deepseek-v4.1-flash", "deepseek-v4.1-flash-1214", "deepseek-v4.1-flash-1017"],
        table: { offPeak: { cacheHit: 0.02, input: 1, output: 4 }, peak: { cacheHit: 0.04, input: 2, output: 8 } } },
      { keys: ["deepseek-v4-pro"], table: { offPeak: { cacheHit: 0.15, input: 4.5, output: 13.5 }, peak: { cacheHit: 0.3, input: 9, output: 27 } } }
    ],
    peakHours: CN_PEAK,
    weekendOffPeak: true
  },
  alias: {
    keys: ["ark-code-latest", "ark-latest", "auto"]
  },
  // —— 泛渠道价表：第三方渠道配了 table 或 coef 就算钱（覆盖层可整体注入）
  generic: { models: [] },
  // —— 自定义渠道映射：resolveChannel 在内置判定后、other 前查这张表
  customChannels: [],
  // ════════════════════════════════════════════════════════════════════
  // 通用 USD 渠道（OpenAI / Anthropic / Google Gemini）——标准档刊例价，美元/百万 token。
  // 快照 2026-12-25，标准（Standard）处理档；非 batch/flex/priority。以官方实时页为准，
  // 可经覆盖层 usd.<provider>.models 前置修正。未入表模型 → 不显示金额（不猜）。
  // 来源：platform.openai.com/docs/pricing · docs.anthropic.com/en/docs/about-claude/pricing
  //       · ai.google.dev/gemini-api/docs/pricing
  // 结构同 tokenplan：{ keys, exact?, tiers:[{upTo, input, output, cacheHit?}] }，
  //   tiers 按单次请求输入 token 阶梯（upTo=Infinity 不分阶梯）；cacheHit 缺省按输入价估。
  // 数组顺序 = 匹配优先级：长名/带后缀排前（避免 "gpt-5" 抢先命中 "gpt-5-mini"）。
  // ════════════════════════════════════════════════════════════════════
  usd: {
    openai: {
      models: [
        { keys: ["gpt-6.3-astra"], tiers: [{ upTo: 272000, input: 8, cacheHit: 0.4, output: 40 }, { upTo: Infinity, input: 16, cacheHit: 0.8, output: 60 }] },
        { keys: ["gpt-6.2-sol"], tiers: [{ upTo: 272000, input: 2, cacheHit: 0.1, output: 10 }, { upTo: Infinity, input: 4, cacheHit: 0.2, output: 15 }] },
        { keys: ["gpt-6.1-terra"], tiers: [{ upTo: 272000, input: 1, cacheHit: 0.05, output: 5 }, { upTo: Infinity, input: 2, cacheHit: 0.1, output: 7.5 }] },
        { keys: ["gpt-6-luna"], tiers: [{ upTo: 272000, input: 0.1, cacheHit: 0.01, output: 0.5 }, { upTo: Infinity, input: 0.2, cacheHit: 0.02, output: 0.75 }] },
        { keys: ["gpt-5.5-pro", "gpt-5.4-pro"], tiers: [{ upTo: 272000, input: 30, output: 180 }, { upTo: Infinity, input: 60, output: 270 }] },
        { keys: ["gpt-5.5"], tiers: [{ upTo: 272000, input: 5, cacheHit: 0.5, output: 30 }, { upTo: Infinity, input: 10, cacheHit: 1, output: 45 }] },
        { keys: ["gpt-5.4-mini"], tiers: [{ upTo: Infinity, input: 0.75, cacheHit: 0.075, output: 4.5 }] },
        { keys: ["gpt-5.4-nano"], tiers: [{ upTo: Infinity, input: 0.2, cacheHit: 0.02, output: 1.25 }] },
        { keys: ["gpt-5.4"], tiers: [{ upTo: 272000, input: 2.5, cacheHit: 0.25, output: 15 }, { upTo: Infinity, input: 5, cacheHit: 0.5, output: 22.5 }] },
        { keys: ["gpt-5.2-pro"], tiers: [{ upTo: Infinity, input: 21, output: 168 }] },
        { keys: ["gpt-5.2"], tiers: [{ upTo: Infinity, input: 1.75, cacheHit: 0.175, output: 14 }] },
        { keys: ["gpt-5-mini"], tiers: [{ upTo: Infinity, input: 0.25, cacheHit: 0.025, output: 2 }] },
        { keys: ["gpt-5-nano"], tiers: [{ upTo: Infinity, input: 0.05, cacheHit: 0.005, output: 0.4 }] },
        { keys: ["gpt-5-chat", "gpt-5-chat-latest"], tiers: [{ upTo: Infinity, input: 1.25, cacheHit: 0.125, output: 10 }] },
        { keys: ["gpt-5", "gpt-5.1"], tiers: [{ upTo: Infinity, input: 1.25, cacheHit: 0.125, output: 10 }] },
        { keys: ["gpt-4.1-mini"], tiers: [{ upTo: Infinity, input: 0.4, cacheHit: 0.1, output: 1.6 }] },
        { keys: ["gpt-4.1-nano"], tiers: [{ upTo: Infinity, input: 0.1, cacheHit: 0.025, output: 0.4 }] },
        { keys: ["gpt-4.1"], tiers: [{ upTo: Infinity, input: 2, cacheHit: 0.5, output: 8 }] },
        { keys: ["gpt-4o-mini"], tiers: [{ upTo: Infinity, input: 0.15, cacheHit: 0.075, output: 0.6 }] },
        { keys: ["gpt-4o"], tiers: [{ upTo: Infinity, input: 2.5, cacheHit: 1.25, output: 10 }] },
        { keys: ["o4-mini"], tiers: [{ upTo: Infinity, input: 1.1, cacheHit: 0.275, output: 4.4 }] },
        { keys: ["o3-mini"], tiers: [{ upTo: Infinity, input: 1.1, cacheHit: 0.55, output: 4.4 }] },
        { keys: ["o3"], tiers: [{ upTo: Infinity, input: 2, cacheHit: 0.5, output: 8 }] },
        { keys: ["o1-mini"], tiers: [{ upTo: Infinity, input: 1.1, cacheHit: 0.55, output: 4.4 }] },
        { keys: ["o1"], tiers: [{ upTo: Infinity, input: 15, cacheHit: 7.5, output: 60 }] }
      ]
    },
    anthropic: {
      models: [
        { keys: ["opus-5-6", "opus-5.6", "opus-5-5", "opus-5.5"], tiers: [{ upTo: Infinity, input: 4, cacheHit: 0.2, output: 20 }] },
        { keys: ["opus-4-5", "opus-4.5", "opus-4-6", "opus-4.6", "opus-4-7", "opus-4.7", "opus-4-8", "opus-4.8", "opus-5"], tiers: [{ upTo: Infinity, input: 5, cacheHit: 0.5, output: 25 }] },
        { keys: ["opus-4-1", "opus-4.1", "opus-4", "3-opus"], tiers: [{ upTo: Infinity, input: 15, cacheHit: 1.5, output: 75 }] },
        { keys: ["sonnet-5-6", "sonnet-5.6", "sonnet-5-5", "sonnet-5.5"], tiers: [{ upTo: Infinity, input: 2, cacheHit: 0.1, output: 10 }] },
        { keys: ["sonnet-5"], tiers: [{ upTo: Infinity, input: 2, cacheHit: 0.2, output: 10 }] },
        { keys: ["sonnet-4-6", "sonnet-4.6", "sonnet-4-5", "sonnet-4.5", "sonnet-4", "3-7-sonnet", "3-5-sonnet", "3-sonnet"], tiers: [{ upTo: Infinity, input: 3, cacheHit: 0.3, output: 15 }] },
        { keys: ["haiku-5-5", "haiku-5.5"], tiers: [{ upTo: 100000, input: 0.1, cacheHit: 0.01, output: 0.5 }, { upTo: Infinity, input: 0.5, cacheHit: 0.05, output: 2.5 }] },
        { keys: ["haiku-4-5", "haiku-4.5"], tiers: [{ upTo: Infinity, input: 1, cacheHit: 0.1, output: 5 }] },
        { keys: ["3-5-haiku", "haiku-3-5", "haiku-3.5"], tiers: [{ upTo: Infinity, input: 0.8, cacheHit: 0.08, output: 4 }] },
        { keys: ["3-haiku"], tiers: [{ upTo: Infinity, input: 0.25, cacheHit: 0.03, output: 1.25 }] }
      ]
    },
    google: {
      models: [
        { keys: ["gemini-4-carbon"], tiers: [{ upTo: Infinity, input: 4, cacheHit: 0.2, output: 20 }] },
        { keys: ["gemini-4-neon"], tiers: [{ upTo: Infinity, input: 3, cacheHit: 0.15, output: 15 }] },
        { keys: ["gemini-helium", "gemini-4-hydrogen"], tiers: [{ upTo: Infinity, input: 1.5, cacheHit: 0.075, output: 7.5 }] },
        { keys: ["gemini-2.5-flash-lite"], tiers: [{ upTo: Infinity, input: 0.1, cacheHit: 0.01, output: 0.4 }] },
        { keys: ["gemini-2.5-flash"], tiers: [{ upTo: Infinity, input: 0.3, cacheHit: 0.03, output: 2.5 }] },
        { keys: ["gemini-2.5-pro"], tiers: [{ upTo: 200000, input: 1.25, cacheHit: 0.125, output: 10 }, { upTo: Infinity, input: 2.5, cacheHit: 0.25, output: 15 }] },
        { keys: ["gemini-3.1-pro-preview", "gemini-3.1-pro", "gemini-3-pro-preview"], tiers: [{ upTo: 200000, input: 2, cacheHit: 0.2, output: 12 }, { upTo: Infinity, input: 4, cacheHit: 0.4, output: 18 }] }
      ]
    }
  },
  // ════════════════════════════════════════════════════════════════════
  // 阿里云百炼 Token Plan（credits）与百炼按量（dashscope，人民币）
  //
  // 官方换算（用量与额度页 qwen3.6-plus 对拍示例实证）：
  //   输入 8349 tok → 1.67 credits  ⇒ 2 credits/万tok
  //   缓存 40794 tok → 0.82 credits ⇒ 0.2 credits/万tok
  //   输出 573 tok → 0.69 credits   ⇒ 12 credits/万tok
  // 即 credits/万tok 的数值 = 刊例价 元/百万tok 的数值（1 credit = 0.01 元刊例价）。
  // 因此 tiers 里的 input/output/cacheHit 直接填百炼模型价格页（华北2北京）刊例价数字。
  //
  // night 仅用于千问。offPeak 为百炼 DeepSeek 空闲折扣，独立于 DeepSeek 直连覆盖层。
  // dashOnly 仅用于按量，不参与 Token Plan 计价。
  tokenplan: {
    models: [
      { keys: ["qwen4-max-preview", "qwen4.0-max-preview"],
        tiers: [{ upTo: Infinity, input: 10, output: 30, cacheHit: 0.5 }],
        preview: { start: Date.UTC(2026, 10, 11, 2, 0, 0), end: Date.parse("2026-11-25T10:00:00+08:00"), factor: 0.2, night: 0.4, assumedBase: true } },
      { keys: ["qwen4-35b-a3b"], tiers: [{ upTo: Infinity, input: 0.4, output: 2.4, cacheHit: 0.02 }] },
      { keys: ["qwen4-max"], tiers: [{ upTo: Infinity, input: 10, output: 30, cacheHit: 0.5 }] },
      { keys: ["qwen3.8-max"], tiers: [{ upTo: Infinity, input: 12, output: 36, cacheHit: 1.5 }], night: 0.4 },
      { keys: ["qwen3.8-max-0902"], dashOnly: true, tiers: [{ upTo: Infinity, input: 12, output: 36, cacheHit: 1.5 }] },
      { keys: ["qwen3.8-flash"], tiers: [{ upTo: Infinity, input: 0.8, output: 2.7, cacheHit: 0.1 }], night: 0.4 },
      { keys: ["qwen3.7-max"], tiers: [{ upTo: Infinity, input: 12, output: 36, cacheHit: 2.4 }] },
      { keys: ["qwen3.7-plus"], tiers: [{ upTo: 256000, input: 2, output: 8, cacheHit: 0.4 }, { upTo: Infinity, input: 6, output: 24, cacheHit: 1.2 }] },
      { keys: ["qwen3.6-plus"], tiers: [{ upTo: 256000, input: 2, output: 12, cacheHit: 0.2 }, { upTo: Infinity, input: 8, output: 48 }] },
      { keys: ["qwen3.6-flash"], tiers: [{ upTo: 256000, input: 1.2, output: 7.2 }, { upTo: Infinity, input: 4.8, output: 28.8 }] },
      { keys: ["deepseek-v4.1-flash", "deepseek-v4.1-flash-1017", "deepseek-v4.1-flash-1214"], tiers: [{ upTo: Infinity, input: 2, output: 8, cacheHit: 0.04 }], offPeak: 0.5 },
      { keys: ["deepseek-v4-pro-0813"], tiers: [{ upTo: Infinity, input: 9, output: 27, cacheHit: 0.9 }], offPeak: 0.5 },
      { keys: ["deepseek-v4-flash-0731"], tiers: [{ upTo: Infinity, input: 3, output: 9, cacheHit: 0.3 }], offPeak: 0.5 },
      { keys: ["deepseek-v4-pro"], tiers: [{ upTo: Infinity, input: 12, output: 24 }] },
      { keys: ["glm-5.3-prime", "glm-5.2-fast-preview"], dashOnly: true, tiers: [{ upTo: Infinity, input: 16, output: 56, cacheHit: 4 }] },
      { keys: ["glm-5.4", "glm-5.3", "glm-5.2"], tiers: [{ upTo: Infinity, input: 8, output: 28, cacheHit: 2 }] },
      { keys: ["glm-5.1"], dashOnly: true, tiers: [{ upTo: 32000, input: 6, output: 24, cacheHit: 1.2 }, { upTo: Infinity, input: 8, output: 28, cacheHit: 1.6 }] },
      { keys: ["glm-5"], dashOnly: true, tiers: [{ upTo: 32000, input: 4, output: 18, cacheHit: 0.8 }, { upTo: Infinity, input: 6, output: 22, cacheHit: 1.2 }] },
      { keys: ["kimi-k3.1-pro-prime"], dashOnly: true, tiers: [{ upTo: Infinity, input: 26, output: 136, cacheHit: 1.3 }] },
      { keys: ["kimi-k3.1-pro"], dashOnly: true, tiers: [{ upTo: Infinity, input: 13, output: 68, cacheHit: 1.3 }] },
      { keys: ["kimi-k3"], dashOnly: true, tiers: [{ upTo: Infinity, input: 20, output: 100, cacheHit: 2 }] },
      { keys: ["minimax/minimax-m4"], dashOnly: true, tiers: [{ upTo: Infinity, input: 5, output: 20, cacheHit: 0.3 }] },
      { keys: ["minimax/minimax-m3.1-flash"], dashOnly: true, tiers: [{ upTo: Infinity, input: 1, output: 4, cacheHit: 0.1 }] },
      { keys: ["minimax/minimax-m3"], dashOnly: true, tiers: [{ upTo: Infinity, input: 4.2, output: 16.8, cacheHit: 0.84 }] },
      { keys: ["kimi-k2.7-code"], dashOnly: true, tiers: [{ upTo: Infinity, input: 6.5, output: 27 }] },
      { keys: ["kimi-k2.6"], dashOnly: true, tiers: [{ upTo: Infinity, input: 6.5, output: 27, cacheHit: 1.1 }] },
      { keys: ["kimi-k2.5"], dashOnly: true, tiers: [{ upTo: Infinity, input: 4, output: 21 }] },
      { keys: ["minimax-m2.5", "minimax/minimax-m2.5"], dashOnly: true, tiers: [{ upTo: Infinity, input: 2.1, output: 8.4, cacheHit: 0.21 }] }
    ],
    // 官方夜间折扣窗口：北京时间 22:00–次日 08:00（用 UTC+8 换算，与用户本机时区无关）
    nightWindow: [22, 8]
  }
};
// Token Plan 个人版套餐档位（2026-12-25 复核，采用常规月费）
// 用于面板"套餐摊销"：credits × (月费/月额度) = 按订阅实际付出的人民币成本
export const TP_PLANS = [
  { id: "lite", name: "Lite", price: 39, quota: 20000 },
  { id: "essential", name: "Essential", price: 79, quota: 45000 },
  { id: "standard", name: "Standard", price: 139, quota: 80000 },
  { id: "pro", name: "Pro", price: 312, quota: 200000 }
];

// 运行时覆盖层：localStorage["qp_token_speed_pricing"] 放一份 JSON 即可加模型/调价/接渠道。
// 用户条目合并进对应表并排在最前（优先命中）；JSON 解析失败则忽略整份，结构错误则跳过对应表，
// 内置表原样生效，绝不因此崩面板。旧键名 afp.* 仍兼容。
(function applyPricingOverlay() {
  var raw = null;
  try { raw = localStorage.getItem("qp_token_speed_pricing"); } catch (e) { return; }
  if (!raw) return;
  var u = null;
  try { u = JSON.parse(raw); } catch (e) { console.warn("[token-speed] pricing 覆盖层不是合法 JSON，已忽略"); return; }
  if (!u || typeof u !== "object") return;
  function keysValid(keys) {
    return Array.isArray(keys) && keys.length > 0 && keys.every(k => typeof k === "string" && k.trim());
  }
  function entryArr(a) {
    if (Object.prototype.toString.call(a) !== "[object Array]") return false;
    for (var i = 0; i < a.length; i++) {
      if (!a[i] || typeof a[i] !== "object" || !keysValid(a[i].keys)) return false;
    }
    return true;
  }
  function rate(n) { return Number.isFinite(n) && n >= 0; }
  function hoursValid(a) {
    return Array.isArray(a) && a.every(h => Array.isArray(h) && rate(h[0]) && rate(h[1]) && h[0] < h[1] && h[1] <= 24);
  }
  function tableValid(t) {
    function price(v) { return v && rate(v.input) && rate(v.output) && (v.cacheHit == null || rate(v.cacheHit)); }
    return t && price(t.offPeak) && (!t.peak || price(t.peak)) && (!t.peakHours || hoursValid(t.peakHours));
  }
  function genericValid(e) {
    return typeof e.channel === "string" && e.channel.trim() &&
      (e.start == null || rate(e.start)) && (e.end == null || rate(e.end)) &&
      (e.coef == null ? tableValid(e.table) : rate(e.coef) && !e.table);
  }
  function promoArr(a) {
    if (!entryArr(a)) return false;
    for (var i = 0; i < a.length; i++) {
      if (!rate(a[i].start) || !rate(a[i].end) || a[i].start >= a[i].end || !rate(a[i].coef)) return false;
    }
    return true;
  }
  // tokenplan 条目必须带 tiers 数组且每档 input/output 为数字（防坏覆盖层把计价算崩）
  function tpArr(a) {
    if (!entryArr(a)) return false;
    for (var i = 0; i < a.length; i++) {
      var e = a[i], ts = e.tiers;
      if ((e.night != null && !rate(e.night)) || (e.offPeak != null && !rate(e.offPeak))) return false;
      if (e.preview && (!rate(e.preview.start) || !rate(e.preview.end) || !rate(e.preview.factor) || (e.preview.night != null && !rate(e.preview.night)))) return false;
      if (Object.prototype.toString.call(ts) !== "[object Array]" || !ts.length) return false;
      for (var j = 0; j < ts.length; j++) {
        var tier = ts[j];
        if (!tier || !rate(tier.input) || !rate(tier.output) || (tier.cacheHit != null && !rate(tier.cacheHit))) return false;
        if (tier.upTo == null ? j < ts.length - 1 : !rate(tier.upTo) || tier.upTo <= (j ? ts[j-1].upTo : 0)) return false;
      }
    }
    return true;
  }
  // 只有用户自定义条目才允许宽松的子串匹配，以兼容旧配置。
  function custom(a) { return a.map(entry => ({ ...entry, custom: true })); }
  try {
    if (u.plan && entryArr(u.plan.base) && u.plan.base.every(e => rate(e.coef))) PRICING.plan.base = custom(u.plan.base).concat(PRICING.plan.base);
    if (u.plan && promoArr(u.plan.promo)) PRICING.plan.promo = custom(u.plan.promo).concat(PRICING.plan.promo);
    if (u.afp && entryArr(u.afp.base) && u.afp.base.every(e => rate(e.coef))) PRICING.plan.base = custom(u.afp.base).concat(PRICING.plan.base);
    if (u.afp && promoArr(u.afp.promo)) PRICING.plan.promo = custom(u.afp.promo).concat(PRICING.plan.promo);
    if (u.deepseek && entryArr(u.deepseek.models) && u.deepseek.models.every(e => tableValid(e.table))) PRICING.deepseek.models = custom(u.deepseek.models).concat(PRICING.deepseek.models);
    if (u.deepseek && hoursValid(u.deepseek.peakHours)) PRICING.deepseek.peakHours = u.deepseek.peakHours;
    if (u.deepseek && typeof u.deepseek.weekendOffPeak === "boolean") PRICING.deepseek.weekendOffPeak = u.deepseek.weekendOffPeak;
    if (u.alias && keysValid(u.alias.keys)) PRICING.alias.keys = u.alias.keys.concat(PRICING.alias.keys);
    if (u.generic && entryArr(u.generic.models) && u.generic.models.every(genericValid)) PRICING.generic.models = u.generic.models;
    if (entryArr(u.customChannels)) PRICING.customChannels = u.customChannels;
    if (u.tokenplan && tpArr(u.tokenplan.models)) PRICING.tokenplan.models = custom(u.tokenplan.models).concat(PRICING.tokenplan.models);
    if (u.usd && typeof u.usd === "object") {
      ["openai", "anthropic", "google"].forEach(function (prov) {
        if (u.usd[prov] && tpArr(u.usd[prov].models)) PRICING.usd[prov].models = custom(u.usd[prov].models).concat(PRICING.usd[prov].models);
      });
    }
  } catch (e) { console.warn("[token-speed] pricing 覆盖层应用失败，使用内置价目", e); }
})();