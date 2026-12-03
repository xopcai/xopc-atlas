import { readFileSync } from 'node:fs';
import { chapterPlaces, courseRevision, promptNodes, repository, scenarios, trackedChapters } from './content.mjs';
import { reviewPromptBlocks } from '../prompt-translation.mjs';
import { icon, sceneIcons } from './icons.mjs';

export const baseline = JSON.parse(readFileSync(new URL('./baseline.json', import.meta.url), 'utf8'));
export const sideEvidence = JSON.parse(readFileSync(new URL('./side-evidence.json', import.meta.url), 'utf8'));
export const courseSources = { ...baseline.sources, ...sideEvidence.sources };
reviewPromptBlocks(baseline.prompts);
export const courseAssets = '<link rel="stylesheet" href="./assets/course.css">\n<link rel="stylesheet" href="./assets/reading.css">\n<script type="module" src="./assets/course.js"></script>';
export const pinnedLessons = new Set(['skill-loading', 'tool-calling', 'session-recovery', 'automations', 'personal-report', 'connections', 'devices']);
const revisionLink = (revision) => `<a href="${repository}/commit/${revision}"><code>${revision.slice(0, 9)}</code></a>`;
export const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const snippet = value => `<pre class="course-code"><code>${escape(typeof value === 'string' ? value : JSON.stringify(value, null, 2))}</code></pre>`;
const path = (scene, step) => `./journey.html${scene === 'sales' ? '' : `?case=${scene}`}#${step}`;
const evidenceCard = (title, value, reading) => `<details class="course-evidence"><summary class="reading-disclosure">${icon('receipt')}<span>${title}</span></summary>${reading ? `<p class="course-reading-note">${reading}</p>` : ''}${snippet(value)}</details>`;
export const compactMenu = (summary, content, className = '') => `<details class="course-menu ${className}" data-compact-menu open><summary>${summary}</summary>${content}</details>`;

function displayExcerpt(excerpt) {
  const lines = excerpt.split('\n');
  const indentation = Math.min(...lines.filter(line => line.trim()).map(line => line.match(/^\s*/)[0].length));
  return lines.map(line => line.slice(indentation)).join('\n');
}

export function sourceDetails(title, source, className = 'course-evidence') {
  const filename = source.path.split('/').at(-1);
  return `<details class="${className}"><summary class="reading-disclosure">${icon('code')}<span><strong>${title}</strong><code>${escape(filename)}${source.line ? ` · L${source.line}` : ''}</code></span></summary>
    <div><p class="course-source-path"><code>${escape(source.path)}</code></p>${source.excerpt ? snippet(displayExcerpt(source.excerpt)) : ''}<a class="source-link" href="${source.url}">查看对应提交的文件</a></div></details>`;
}

const ref = (key, title = '读源码') => {
  const source = courseSources[key];
  if (!source) throw new Error(`Missing reviewed course reference ${key}`);
  return sourceDetails(title, source);
};

function evidenceFor(key) {
  const { skillLoading, toolCalling, cache } = baseline;
  switch (key) {
    case 'context': return ['真实运行时样本 · 独立的 Skill 与 Prompt 构建实验', [
      ['技能目录', skillLoading.catalog], ['缓存边界的指纹对照', cache],
    ]];
    case 'tool': return ['真实运行时样本 · 脚本化模型响应的工具实验', [
      ['调用与下一轮回执', { call: toolCalling.call, nextRequest: toolCalling.toolResult }],
      ['缺少 path 的分支', toolCalling.rejected.result],
    ]];
    case 'input': return ['示意 · 输入协议节选', [['会话输入示例', 'POST /api/sessions/{conversationId}/inputs\n用户消息 · 附件引用 · 客户端消息标识']]];
    case 'assignment': return ['示意 · 委派要点', [['委派时保留的信息', '显式专家　data-analyst\n目标　计算 sales.csv 的月合计与环比\n交付　回到原聊天']]];
    case 'delivery': return ['示意 · 合成案例预期', [['预期结果和核对项', '一月 150 · 二月 210 · 环比 +40%\n核对　任务验收状态与原聊天交付回执']]];
    case 'recoveryInput': return ['协议示意 · 会话输入', [['核对原输入的标识', 'POST /api/sessions/{conversationId}/inputs\n原用户消息：检查发布清单\n核对对象：原会话与客户端消息标识', '重连时先检查这次提交对应的持久记录。']]];
    case 'recoveryReplay': return ['真实运行时样本 · 实时事件缓冲区', [['游标仍有效的回放', { topic: sideEvidence.chat.topic, ...sideEvidence.chat.replay }, '客户端上次收到序号 1，重连后只补回 2、3。']]];
    case 'recoveryGap': return ['真实运行时样本 · 同一缓冲区的回放缺口', [['游标过旧的缺口回执', { topic: sideEvidence.chat.topic, ...sideEvidence.chat.gap }, 'requestedSeq 是客户端请求的位置，earliestSeq 是服务端最早还保留的位置。先按回执识别缺口，再按客户端逻辑读取会话快照。']]];
    case 'automationTrigger': return ['真实运行时样本 · 注入合成计划到期事件', [['计划到期和排队状态', sideEvidence.automation.trigger, '触发回执中的 queued 表示这次运行已经入队。']]];
    case 'automationRun': return ['真实运行时样本 · 固定 Agent 输出', [['查看同一次巡检的执行事件', sideEvidence.automation.events, '这些事件来自同一个运行记录。宿主先领取作业，最后写入完成事件。']]];
    case 'automationReport': return ['真实运行时样本 · 与上一步是同一巡检', [['本轮摘要、通知和下次计划', sideEvidence.automation.completion, 'succeeded 表示运行成功。通知为 none，所以投递记录数为 0。计划仍启用，下一次运行仍已安排。'], ['独立样本：长报告的网页附件', sideEvidence.report, 'Ada 接收长篇任务报告时，可以生成网页附件。这是另一条打包路径。']]];
    case 'reportPackaging': return ['真实运行时样本 · Ada 个人任务报告打包', [['短摘要和长报告的两种结果', sideEvidence.report, '短摘要没有附件。结构化长报告通过打包条件后获得可预览、可下载的 HTML。']]];
    case 'accountChoice': return ['真实运行时样本 · 合成账号存储', [['两个候选账号与明确选择', { ambiguous: sideEvidence.accounts.ambiguous, explicit: sideEvidence.accounts.explicit }, '两个账号都可用而没有指定时，selectedAccount 为空。明确选择 B 后，返回 B。']]];
    case 'accountCheck': return ['真实运行时样本 · 指定的账号不可用', [['缺少指定账号时的结果', sideEvidence.accounts.missing, '候选里还有账号 A、B，但当前指定账号不可用，所以结果保持为空。']]];
    case 'deviceRun': return ['源码对应的集成测试 · 模拟移动端', [['查看设备何时可以继续', '设备在后台：导入被拒绝。\n设备回到前台：提示确认后继续导入。', '这里列的是公开集成测试实际断言的两种结果。可展开下面的测试源码查看。']]];
    case 'deviceArtifact': return ['真实运行时样本 · 合成文件的上传、核验和回读', [['产物上传与回读核验', sideEvidence.artifact, '上传摘要、产物引用里的摘要、下载时的期望摘要一致。回读内容也来自这份合成文件。']]];
    default: throw new Error(`Unknown course evidence ${key}`);
  }
}

const sideLessonEvidence = {
  'session-recovery': { 2: 'recoveryReplay', 3: 'recoveryGap' },
  automations: { 1: 'automationTrigger', 2: 'automationRun', 3: 'automationReport' },
  'personal-report': { 1: 'reportPackaging' },
  connections: { 1: 'accountChoice', 2: 'accountCheck' },
  devices: { 2: 'deviceRun', 3: 'deviceArtifact' },
};

export function renderLessonEvidence(lesson, step) {
  const sample = sideLessonEvidence[lesson]?.[step];
  if (!sample) return '';
  const [origin, entries] = evidenceFor(sample);
  return `<div class="course-evidence-stack"><p class="course-origin">${origin}</p>${entries.map(([title, payload, reading]) => evidenceCard(title, payload, reading)).join('')}</div>`;
}

export function feedbackLink(page, node, label = '对此步骤提交问题', sample = node, revision = courseRevision) {
  const body = `章节：${page}\n节点：${node}\nxopc 提交：${revision}\n样本：${sample}\n\n### 预期\n\n### 实际\n\n### 证据或复现步骤\n\n请使用合成样本。`;
  const href = `https://github.com/xopcai/xopc-atlas/issues/new?${new URLSearchParams({ title: `Atlas 图解 · ${page} / ${node}`, body })}`;
  return `<a class="text-link" href="${escape(href)}">${label}</a>`;
}

export function courseContext(page, title, revision) {
  const place = chapterPlaces[page];
  if (!place) return '';
  return scenarios.flatMap(scene => scene.steps.flatMap(selected => {
    const primary = scene.id === place.scenario && selected.id === place.stepId;
    if (!primary && !selected.links.some(([, href]) => href.split('.html')[0] === page)) return [];
    const position = scene.steps.indexOf(selected) + 1;
    return `<aside class="course-context" data-course-location="${scene.id}/${selected.id}"${primary ? ' data-default-location' : ' hidden'} aria-label="在运行链路中的位置">
    <div class="course-context-head"><strong>${escape(title)}</strong><a href="${path(scene.id, selected.id)}" aria-label="回到${selected.title}">${icon('back')}返回链路</a></div>
    <details class="course-context-menu"><summary>链路 ${position}/${scene.steps.length} · ${selected.title}</summary>
      <p>${scene.title}</p>
      <ol>${scene.steps.map(item => `<li><a href="${path(scene.id, item.id)}"${item === selected ? ' aria-current="step"' : ''}>${item.title}</a></li>`).join('')}</ol>
      <div class="course-context-foot">${feedbackLink(page, selected.id, '提交本章问题', page, revision)}</div>
    </details>
  </aside>`;
  })).join('');
}

export function courseIndex() {
  return `<div class="course-catalog reading-catalog">${scenarios.map(scene => `<article><a href="${path(scene.id, scene.steps[0].id)}">
    <span class="reading-catalog-icon">${icon(sceneIcons[scene.id])}</span><div><h3>${scene.title}</h3><p>${scene.description}</p></div>${icon('forward')}</a></article>`).join('')}</div>`;
}

function chapterPath(value, scene, step) {
  const [file, hash] = value.split('#');
  const place = chapterPlaces[file.split('.html')[0]];
  const query = place && (place.scenario !== scene || place.stepId !== step) ? `?from=${scene}&amp;step=${step}` : '';
  return `./${file}${query}${hash ? `#${hash}` : ''}`;
}

function scenePanel(scene) {
  const steps = `<nav class="course-track-nav" aria-label="${scene.title}的步骤"><ol>${scene.steps.map(({ id, title, actor }, i) => `<li><a href="#${id}" data-step-link="${id}"><span class="reading-step-number" aria-hidden="true">${i + 1}</span><span><strong>${title}</strong><small>${actor}</small></span></a></li>`).join('')}</ol></nav>`;
  return `<section class="course-scene" data-scene="${scene.id}" data-scene-title="${scene.shortTitle}">
    <header class="course-scene-heading"><div><h2>${scene.title}</h2><p>${scene.description}</p></div></header>
    <details class="course-request" open data-compact-menu><summary>查看本例的用户请求</summary><blockquote>${scene.request}</blockquote></details>
    <div class="course-track" data-course-track>
      ${compactMenu('查看步骤', steps, 'course-track-menu')}
      <div class="course-panels">${scene.steps.map((item, i) => {
        const [origin, entries] = evidenceFor(item.evidence);
        return `<article class="course-panel" id="${item.id}" data-step-panel tabindex="-1">
          <div class="course-panel-title"><p>第 ${i + 1}/${scene.steps.length} 步 · ${item.actor}</p><h3 tabindex="-1">${item.title}</h3></div>
          <p>${item.summary}</p>
          <dl class="course-io"><div><dt>输入</dt><dd>${item.input}</dd></div><div><dt>输出</dt><dd>${item.output}</dd></div></dl>
          <nav class="course-step-controls" aria-label="本步操作">
            ${scene.steps[i + 1] ? `<a class="button primary" href="#${scene.steps[i + 1].id}" data-next-step>下一步 · ${scene.steps[i + 1].title}${icon('forward')}</a>` : `<a class="button primary" href="./practice.html">做综合诊断题${icon('forward')}</a>`}
            <a class="reading-action" href="#receipt-${item.id}" data-read-evidence>${icon('receipt')}看本步回执</a>
            ${i ? `<a class="reading-action" href="#${scene.steps[i - 1].id}" data-next-step aria-label="上一步 · ${scene.steps[i - 1].title}">${icon('back')}上一步</a>` : ''}
          </nav>
          <section class="course-evidence-stack" id="receipt-${item.id}" aria-labelledby="receipt-title-${item.id}"><h4 id="receipt-title-${item.id}">本步回执</h4><p class="course-origin">${origin}</p>${entries.map(([title, payload, reading]) => evidenceCard(title, payload, reading)).join('')}</section>
          <section class="course-next-reading"><h4>深入实现</h4><div class="course-links">${item.links.map(([name, href]) => `<a href="${chapterPath(href, scene.id, item.id)}">${name}${icon('forward')}</a>`).join('')}</div></section>
          <section class="course-source-stack"><h4>对应源码</h4>${item.sources.map(key => ref(key, '查看源码片段')).join('')}</section>
          <div class="course-panel-footer">${feedbackLink('journey', item.id, '对此步骤提交问题', `${scene.id}/${item.evidence}`)}</div>
        </article>`;
      }).join('')}</div>
    </div>
    <p class="course-origin reading-scene-revision">解说核验 ${revisionLink(courseRevision)}</p>
  </section>`;
}

export const journeyPage = {
  title: '跟一条运行链路', description: '用交互时序从一次销售分析追到 xopc 的模型请求、工具和交付。',
  content: `<header class="course-head course-journey-head"><h1>跟一条运行链路</h1><p class="lede">沿图看每一步做了什么，再读对应证据和源码。</p></header>
    <nav class="course-tabs reading-scenes" aria-label="运行场景">${scenarios.map(scene => `<a href="${path(scene.id, scene.steps[0].id)}" data-scene-link="${scene.id}">${icon(sceneIcons[scene.id])}${scene.shortTitle}</a>`).join('')}</nav>
    ${scenarios.map(scenePanel).join('')}`,
};

export function promptDiagram() {
  const steps = `<nav class="course-track-nav" aria-label="System Prompt 装配"><ol>${promptNodes.map(item => `<li><a href="#prompt-${item.id}" data-step-link="prompt-${item.id}">${item.title}</a></li>`).join('')}</ol></nav>`;
  return `<section class="section course-prompt" id="prompt-assembly"><div class="section-head"><h2>模型指令的四个观察点</h2><p>点开区块，再切换 Ada 与 Data Analyst 查看实际生成的中英内容。</p><p class="course-origin">真实构建器样本 · 解说核验 ${revisionLink(courseRevision)}</p></div>
    <div class="course-track" data-course-track>
      ${compactMenu('查看指令区块', steps, 'course-track-menu')}
      <div class="course-panels">${promptNodes.map(item => `<article class="course-panel" id="prompt-${item.id}" data-step-panel tabindex="-1">
        <h3 tabindex="-1">${item.title}</h3><p>${item.summary}</p><dl class="course-io"><div><dt>输入</dt><dd>${item.input}</dd></div><div><dt>输出</dt><dd>${item.output}</dd></div></dl>
        <div class="course-agent-samples" data-agent-samples><div class="course-agent-switch" data-agent-switch hidden></div>
          ${baseline.prompts.map(agent => `<section data-agent-sample="${agent.id}" data-agent-label="${escape(agent.title)}"><h4>${escape(agent.title)}</h4>
          ${agent.blocks.filter(block => item.labels.includes(block.label)).map(block => `<details class="course-evidence"><summary>${escape(block.label)}</summary>
            <div class="prompt-pair"><div><h4>中文对照</h4>${snippet(block.zh)}</div><div lang="en"><h4>Original</h4>${snippet(block.text)}</div></div>
            <div class="source-strip">${block.sources.map(source => `<a class="source-link" href="${source.url}">${escape(source.path)}</a>`).join('')}</div></details>`).join('')}
            <p class="course-prompt-archive"><a class="text-link" href="./prompt-reference.html?courseStep=prompt-${item.id}&amp;courseAgent=${agent.id}#${escape(item.archive[agent.id])}">在双语归档查看 ${escape(agent.title)} 的对应区块</a></p>
          </section>`).join('')}
        </div>
        <div class="course-source-stack">${ref(item.source, '查看组装源码')}</div>
        <div class="course-panel-footer">${feedbackLink('system-prompt', `prompt-${item.id}`, '对此区块提交问题', 'prompt-assembly')}</div>
      </article>`).join('')}</div>
    </div></section>`;
}

export function courseUpdates(runtime) {
  const impact = runtime.courseImpact ?? { status: runtime.revision === courseRevision ? 'current' : 'unavailable', chapters: {} };
  const rows = Object.entries(impact.chapters);
  const empty = impact.status === 'unavailable' ? '依赖差异待完整刷新生成。' : '本次检查未发现需复核的章节。';
  return `<section class="section paper course-update" id="course-revisions"><h2>课程核验与变更影响</h2>
    <p>课程核验 ${revisionLink(courseRevision)} · 最新运行快照 ${runtime.localPreview ? `<code>${runtime.revision.slice(0, 9)}</code>` : revisionLink(runtime.revision)}</p>
    ${rows.length ? `<ul>${rows.map(([id, result]) => `<li><a href="./${id}.html">${escape(impactLabel(id))}</a> · 待复核${result.fixtureChanged ? '，样本行为有变化' : ''}${result.paths.length ? `<ul>${result.paths.map(file => `<li><code>${escape(file)}</code></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>` : `<p>${empty}</p>`}
    <p>课程证据保留原核验版本。复核通过后，解说、图与样本一起升级。</p></section>`;
}

function impactLabel(id) {
  const names = { 'system-prompt': 'System Prompt', 'skill-loading': 'Skill 加载', 'tool-calling': 'Tool 调用', message: '消息进入', delivery: '任务交付', 'session-recovery': '会话恢复', 'memory-context': '上下文与记忆', 'kv-cache': 'KV Cache', automations: '自动化', connections: '外部连接', devices: '跨端设备' };
  return names[id] ?? id;
}

export function verifyCourseReferences(pages) {
  if (sideEvidence.revision !== courseRevision) throw new Error('Branch evidence must match the reviewed course revision.');
  const sceneIds = new Set();
  const stepIds = new Set();
  for (const scene of scenarios) {
    if (sceneIds.has(scene.id)) throw new Error(`Duplicate course scene ${scene.id}`);
    sceneIds.add(scene.id);
    for (const item of scene.steps) {
      if (stepIds.has(item.id)) throw new Error(`Duplicate course step ${item.id}`);
      stepIds.add(item.id);
      for (const key of item.sources) ref(key);
      for (const [, href] of item.links) if (!Object.hasOwn(pages, href.split('.html')[0])) throw new Error(`Missing course page for ${href}`);
    }
  }
  for (const [id, place] of Object.entries(chapterPlaces)) {
    if (!Object.hasOwn(pages, id) || !scenarios.find(scene => scene.id === place.scenario)?.steps.some(step => step.id === place.stepId)) {
      throw new Error(`Invalid course location for ${id}`);
    }
  }
  for (const key of Object.values(trackedChapters).flat()) ref(key);
}
