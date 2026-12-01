import { readFileSync } from 'node:fs';
import { courseRevision, repository } from './content.mjs';
import { baseline, escape, feedbackLink } from './views.mjs';
import { recomputeBenchmark } from './measure.mjs';

const questions = [
  {
    id: 'schema', title: '工具列出来了，为什么读取没有发生？', input: '某轮声明了 read_file，返回的记录如下。找出问题发生的层级，以及能独立验证这个判断的字段。',
    log: baseline.toolCalling.rejected.result.output,
    cause: ['schema', [['availability', '工具没有注册'], ['schema', '参数校验失败'], ['delivery', '结果没有写回聊天']]],
    evidence: ['missing', [['catalog', '本轮的 Skill 目录'], ['missing', '回执指出 path 缺失'], ['assign', '专家被成功分配']]],
    hint: '先看工具是否已经进入请求，再读错误回执里指出的字段。',
    answer: '请求中已有 read_file。回执明确指出必填 path 缺失，定位到调用参数校验。相同的 call_id 把错误与发起调用配对。', href: 'tool-calling.html#tool-calling-step-4',
  },
  {
    id: 'skill', title: 'Skill 已发现，为什么模型目录里找不到？', input: '项目版 Skill 已经胜出。当前会话工具集缺少 read_file，随后收到下面的回执。',
    log: `skill_view → ${baseline.skillLoading.denial}`,
    cause: ['visibility', [['discovery', 'Skill 发现阶段未找到项目目录'], ['visibility', '本轮 Skill 可见性筛选'], ['cache', 'Provider 缓存未命中']]],
    evidence: ['requires', [['requires', '项目版声明 requires_tools 包含 read_file'], ['timestamp', '项目文件修改时间最新'], ['provider', '模型名称发生变化']]],
    hint: '先区分磁盘上发现了什么，再核对本轮运行时具备什么。',
    answer: '项目版已通过来源发现和同名合并。由于当前缺少依赖工具，可见性筛选剔除了该 Skill，skill_view 返回拒绝。', href: 'skill-loading.html#skill-loading-step-2',
  },
  {
    id: 'delivery', title: '用户拿到了数字，任务为什么还在等待？', input: '这是来自交付章节的诊断变体。聊天出现了正确数字，但任务仍待验收。',
    log: '聊天结果　150 · 210 · +40%\n交付记录　已写回原聊天\n验收状态　待复核',
    cause: ['acceptance', [['read', '读取 CSV 失败'], ['publish', '聊天交付失败'], ['acceptance', '验收条件尚未满足']]],
    evidence: ['receipts', [['receipts', '同一任务的验收回执与交付回执'], ['tokens', '模型使用的 token'], ['skills', '项目目录中的 Skill 数量']]],
    hint: '分别确认内容是否已送达、宿主是否看到了满足契约的证据。',
    answer: '交付成功和验收通过各有状态。先定位任务的验收条件，再对照交付记录核对哪些证据已写入。', href: 'task-artifacts.html',
  },
];

const choices = (name, legend, options) => `<fieldset><legend>${legend}</legend>${options.map(([value, label]) => `<label><input type="radio" name="${name}" value="${value}" required> ${label}</label>`).join('')}</fieldset>`;

function questionCard(item) {
  return `<section class="paper course-quiz" id="diagnose-${item.id}"><h2>${item.title}</h2><p>${item.input}</p>
    <pre class="course-code"><code>${escape(item.log)}</code></pre>
    <form data-course-question data-cause="${item.cause[0]}" data-evidence="${item.evidence[0]}">
      ${choices('cause', '问题发生在哪一层？', item.cause[1])}${choices('evidence', '哪一条记录能支持判断？', item.evidence[1])}
      <button type="submit" class="button primary">检查判断</button><p role="status"></p>
    </form>
    <details class="course-evidence"><summary>提示</summary><p>${item.hint}</p></details>
    <details class="course-evidence"><summary>解析与证据</summary><p>${item.answer} <a href="./${item.href}">打开对应章节</a></p></details>
  </section>`;
}

const coachText = `请当我的 xopc Atlas 助教。我正在学习 https://xopcai.github.io/xopc-atlas/practice.html ，对应公开 xopc 核验提交 ${courseRevision}。\n\n请先问我想练 Tool 参数校验、Skill 可见性还是任务验收。每次只给一个下一步提示，要求我从请求、事件、回执或源码找证据。章节来源不清楚时，请向我索取样本和链接。我完成判断后，再用中文讲解。`;

export const practicePage = {
  title: '动手诊断与贡献', navSection: 'journey', description: '用 xopc 的真实请求、工具输出和回执学习定位问题。',
  content: `<header class="course-head"><p class="eyebrow">xopc 图解课程</p><h1>动手诊断与贡献</h1><p class="lede">为每个现象找到一条能验证的证据。先做判断，卡住时再展开提示。</p></header>
    <p class="course-origin">核验版本 <a href="${repository}/commit/${courseRevision}"><code>${courseRevision.slice(0, 9)}</code></a> · <a href="./journey.html#execute">回到案例</a></p>
    <div class="section">${questions.map(questionCard).join('')}</div>
    <section class="section paper course-study" id="contribution"><h2>把一个发现变成课程改进</h2><ol>
      <li>选择图里的节点，记下课程版本、样本编号与预期。</li><li>用合成输入复现，附最小请求、事件或回执。</li><li>先核对对应 xopc 测试；提交问题时带上复现结果，便于评审转成解说或回归测试。</li></ol>
      <pre class="course-code"><code>pnpm exec vitest run src/agent/embedded/__tests__/tool-search-extension.test.ts src/agent/skills/__tests__/skill-tool-gating.test.ts</code></pre>
      <p>${feedbackLink('practice', 'contribution', '打开已填入版本的问题表单', 'atlas-diagnostics')} · <a href="./benchmark.html">查看 Ada A/B 教学案例</a></p></section>
    <section class="section paper course-study" id="ada-coach"><h2>在自己的 Ada 里继续学习</h2><p>把下面的课题复制到你的 Ada 对话，按当前核验版本继续追问。这里的自动校验和提示可以直接在浏览器使用。</p>
      <label for="coach-brief">助教课题</label><textarea id="coach-brief" readonly>${escape(coachText)}</textarea>
      <div><button type="button" class="button secondary" data-copy-study="coach-brief" hidden>复制 Ada 助教课题</button><p role="status"></p></div></section>`,
};

const ab = JSON.parse(readFileSync(new URL('../../site/data/ada-ab-summary.json', import.meta.url), 'utf8'));
const measured = recomputeBenchmark(ab.samples);
const fmt = num => num.toLocaleString('zh-CN');
const yesNo = truthy => truthy ? '通过' : '未通过';
const abMetrics = [
  ['严格工具行为', 'strictToolBehavior', x => `${x}/${ab.pairs}`], ['专家选择（委派组）', 'correctExpert', x => `${x}/${ab.arms.A.expertTotal}`],
  ['语言遵循', 'language', x => `${x}/${ab.pairs}`], ['固定英文（定向用例）', 'fixedEnglish', x => `${x}/2`],
  ['模型路由调用次数', 'routerCalls', fmt], ['前台耗时 p50', 'foregroundP50Ms', x => `${fmt(x)} ms`],
  ['前台输入 token（含缓存读）', 'foregroundInput', fmt], ['整组 token（含路由）', 'overallTokens', fmt],
];

function metricWeight(key, title, unit) {
  const values = [measured.arms.A[key], measured.arms.B[key]];
  const max = Math.max(...values);
  return `<section><h3>${title}</h3>${values.map((value, i) => `<div class="course-measure-row"><span>${i ? '候选' : '基线'}</span><div role="presentation"><span style="width:${value / max * 100}%"></span></div><strong>${fmt(value)} ${unit}</strong></div>`).join('')}</section>`;
}

export const benchmarkPage = {
  title: 'Ada A/B 与端到端验证', navSection: 'journey', description: '用历史真实模型对照理解如何衡量提示词与工具路由优化。',
  content: `<header class="course-head"><p class="eyebrow">真实模型测量 · ${ab.measuredOn}</p><h1>Ada A/B 与端到端验证</h1><p class="lede">同一批输入分别测工具选择、专家路由和语言遵循，再看前台延迟与 token。</p></header>
    <p class="course-origin">${ab.model} · ${ab.pairs} 对（12 个请求，各 2 次） · 历史对照</p>
    <section class="section paper"><h2>同组前台与路由结果</h2>
      <div class="course-measures">${metricWeight('foregroundP50Ms', '前台耗时 p50', 'ms')}${metricWeight('overallTokens', '整组用量（含路由）', 'token')}</div>
      <div class="table-wrap"><table><thead><tr><th>指标</th><th>基线</th><th>候选</th></tr></thead><tbody>
      ${abMetrics.map(([label, key, display]) => `<tr><th scope="row">${label}</th><td>${display(ab.arms.A[key])}</td><td>${display(ab.arms.B[key])}</td></tr>`).join('')}</tbody></table></div>
      <p>前台 p50 略慢。逐对计算的前台耗时差中位数为 ${fmt(measured.pairedForegroundMsDeltaMedian)} ms。路由调用减少，候选整组 token 更低。两种延迟统计口径各自保留。</p>
      <details class="course-evidence"><summary>看测试分组与定义</summary><p>按相同请求与重复序号配对，分组覆盖自动和明确点名的专家、结果读取、普通聊天和语言遵循。按模型、缓存和工具配置固定样本，单独记录路由开销。</p><pre class="course-code"><code>${escape(ab.fixtureCases.join('\n'))}</code></pre></details>
      <p><a href="./data/ada-ab-summary.json" download>下载公开教学数据 JSON</a> · 含 48 条成对测量记录与汇总</p></section>
    <section class="section paper"><h2>端到端要单独验收</h2><p>两个隔离 Gateway 使用相同的合成 CSV、模型和回退设置。以下两轮为可纳入质量判断的复测。真实模型经测试传输适配，覆盖一个明确点名的专家和纯文本交付。</p><div class="table-wrap"><table><thead><tr><th>复测</th><th>版本</th><th>首提契约</th><th>数字交付</th><th>宿主验收</th></tr></thead><tbody>
    ${ab.delivery.flatMap((row, i) => row.arms.map(item => `<tr><th scope="row">第 ${i + 1} 轮</th><td>${item.arm === 'baseline' ? '基线' : '压缩版'}</td><td>${yesNo(item.strictFirstSubmit)}</td><td>${yesNo(item.deliveredCorrectValues)}</td><td>${yesNo(item.hostVerificationPassed)}</td></tr>`)).join('')}
    </tbody></table></div><p>复测支持保留前台提示词压缩。完整链路要等首提契约和宿主验收稳定通过再切换。端到端测试使用 <a href="${repository}/commit/${ab.sourceCommit}"><code>${ab.sourceCommit.slice(0, 9)}</code></a> 的实现。</p></section>
    <section class="section paper"><h2>如何复验</h2><ol><li>从<a href="./delivery.html#delivery-0">销售分析案例</a>取同一请求和输入，在独立状态目录分别跑基线与候选。</li><li>固定模型、工具与缓存设置；记录工具调用和返回语言，分开统计聊天、路由和 Worker。</li><li>用成对记录比较指标，再用交付回执和宿主验收判定完整链路。</li></ol>
      <pre class="course-code"><code>pnpm run eval:personal:p2</code></pre><p>此命令复验确定性交付规则。上面的历史模型指标可用已公开的汇总数据核算。</p><a href="./practice.html#contribution">继续练习证据与回归</a></section>`,
};
