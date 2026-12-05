import { chatWorkLessons, chatWorkRevision } from './lessons-chat-work.mjs';
import { coreLessons } from './lessons-core.mjs';
import { platformLessons, platformRecoveryRevision } from './lessons-platform.mjs';
import { deliveryLessons, deliveryRevision } from './lessons-delivery.mjs';
import { skillLessons } from './lessons-skills.mjs';
import { toolLessons } from './lessons-tools.mjs';
import { baseline, compactMenu, courseIndex, pinnedLessons, renderLessonEvidence } from '../course/views.mjs';
import { courseRevision } from '../course/content.mjs';

const originalReview = '6efa9feb0842ef1e701e610c76097f9c401f7100';
const lessons = { ...coreLessons, ...platformLessons, ...chatWorkLessons, ...deliveryLessons, ...skillLessons, ...toolLessons };
export function lessonRevision(id) {
  if (pinnedLessons.has(id)) return courseRevision;
  if (Object.hasOwn(deliveryLessons, id)) return deliveryRevision;
  if (Object.hasOwn(chatWorkLessons, id)) return chatWorkRevision;
  if (id === 'reliability' || id === 'discussion-recording') return platformRecoveryRevision;
  return originalReview;
}
const existing = {
  message: '一条消息的旅程',
  'system-prompt': 'System Prompt',
  'prompt-reference': '双语提示词图谱',
  'kv-cache': 'KV Cache',
  delivery: '从委派到交付',
  'local-apps': '开发第一个 Local App',
  'local-app-sdk': 'Local App SDK 能力手册',
  'architecture-latest': '近期架构变化',
  agents: '内置 Agent 与工具',
};
const title = id => lessons[id]?.title ?? existing[id];
const link = (id, text = title(id)) => `<a class="text-link" href="./${id}.html">${text}</a>`;
const source = (id, text = '对应源码') => `<a class="source-link" href="{{${id}}}">${text}</a>`;
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const code = value => `<pre class="example"><code>${escape(value)}</code></pre>`;
const assets = '<link rel="stylesheet" href="./assets/handbook.css">\n<script src="./assets/handbook.js" type="module"></script>';

function head(tag, heading, summary, back, reviewed = deliveryRevision) {
  return `<header class="chapter-head handbook-head">
    ${back ? link(back, back === 'modules' ? '技术模块' : '学习路径') : ''}
    <p class="eyebrow">${tag}</p><h1>${heading}</h1><p class="lede">${summary}</p>
    <p class="handbook-version">解说核验 <a href="https://github.com/xopcai/xopc/commit/${reviewed}"><code>${reviewed.slice(0, 9)}</code></a></p>
  </header>`;
}

const section = (id, heading, body) => `<section class="section handbook-section" id="${id}"><div class="section-head"><h2>${heading}</h2></div>${body}</section>`;

function diagram(id, steps) {
  const rail = `<div class="step-rail handbook-flow" aria-label="运行步骤">${steps.map(([name], i) => `<button type="button" data-switch="${i}" aria-pressed="${i === 0}" aria-controls="${id}-step-${i}"><span>${String(i + 1).padStart(2, '0')}</span>${name}</button>`).join('')}</div>`;
  return `<div class="stepper handbook-diagram" data-switcher data-deep-steps>
    ${compactMenu('查看本章步骤', rail, 'handbook-step-menu')}
    ${steps.map(([name, description, input, output, sourceId], i) => `<section class="step-panel" id="${id}-step-${i}" data-panel="${i}" tabindex="-1">
      <p class="handbook-step-position">第 ${i + 1}/${steps.length} 步</p><h3 tabindex="-1">${name}</h3><p>${description}</p>
      <dl class="step-io"><div><dt>输入</dt><dd>${input}</dd></div><div><dt>输出</dt><dd>${output}</dd></div></dl>
      ${renderLessonEvidence(id, i)}
      <!--step-source:${sourceId}-->
      <nav class="course-step-controls" aria-label="相邻步骤">${i ? `<a href="#${id}-step-${i - 1}">上一步 · ${steps[i - 1][0]}</a>` : ''}${steps[i + 1] ? `<a href="#${id}-step-${i + 1}">下一步 · ${steps[i + 1][0]}</a>` : '<a href="#example">看输入与输出</a>'}</nav>
    </section>`).join('')}
  </div>`;
}

function renderExample([heading, input, output, note]) {
  return `<div class="handbook-example paper"><h3>${heading}</h3><p>${note}</p>
    <div class="step-io handbook-io"><div><strong>输入</strong>${code(input)}</div><div><strong>输出与回执</strong>${code(output)}</div></div>
  </div>`;
}

function decisions(items) {
  return `<div class="three-grid">${items.map(([heading, text, ref]) => `<article class="paper handbook-decision"><h3>${heading}</h3><p>${text}</p>${source(ref, '参考实现')}</article>`).join('')}</div>`;
}

function exercise([question, answer, ref, command]) {
  return `<details class="lab handbook-exercise"><summary>${question}</summary>
    <div><p>${answer}</p>${command ? code(command) : ''}<p>${source(ref, '打开验证入口')}</p></div>
  </details>`;
}

const cover = (question) => `<aside class="case"><div><p class="eyebrow">从这个问题开始</p><p>${question}</p></div></aside>`;
const relatedLinks = ids => `<div class="handbook-related">${ids.map(id => link(id)).join('')}</div>`;
const lessonNav = `<nav class="handbook-jumps" aria-label="本页章节">
  <a href="#flow">运行过程</a><a href="#example">输入与输出</a><a href="#decisions">设计取舍</a><a href="#source-reading">源码阅读</a><a href="#exercise">动手验证</a>
</nav>`;

const labTitles = { 'model-turn': '模型历史投影实验', 'skill-loading': 'Skill 加载实验', 'tool-calling': 'Tool 调用实验' };
const labFallbacks = {
  'skill-loading': ['真实运行时目录与读取结果', `${baseline.skillLoading.catalog}\n\n${baseline.skillLoading.markdown}`],
  'tool-calling': ['真实运行时调用与下一轮回执', JSON.stringify({ call: baseline.toolCalling.call, result: baseline.toolCalling.toolResult }, null, 2)],
};

function renderLab(id) {
  if (!id) return '';
  const [title, evidence] = labFallbacks[id] ?? [];
  const fallback = title ? `<details class="lab"><summary>${title}</summary>${code(evidence)}</details>` : '<p role="status">正在加载合成样本…</p>';
  return `<div id="${id}-lab" class="paper handbook-lab" aria-label="${labTitles[id]}"><h3>${labTitles[id]}</h3>${fallback}</div>`;
}

function lessonPage(id, item) {
  return {
    title: item.title,
    description: item.summary,
    navSection: 'modules',
    extraAssets: assets,
    sourceTrail: item.flow.map(([name, , , , ref]) => [name, ref]),
    content: `
    ${head(item.tag, item.title, item.summary, 'modules', lessonRevision(id))}
    ${cover(item.question)}
    ${id === 'personal-report' ? '<!--current-report-->' : ''}
    ${lessonNav}
    ${section('flow', '运行过程', diagram(id, item.flow))}
    ${section('example', '输入与输出', renderExample(item.example) + renderLab(item.lab))}
    ${section('decisions', '设计取舍', decisions(item.decisions))}
    <!--source-reading-->
    ${section('exercise', '动手验证', exercise(item.exercise))}
    ${section('related', '继续阅读', relatedLinks(item.related))}`,
  };
}

const paths = [
  ['第一次认识 xopc', '从产品入口理解系统职责，再跟一条消息看真实运行。', ['topology', 'message', 'workspace-data', 'product-search', 'session-recovery']],
  ['理解 Ada 的一次回答', '把角色、记忆、系统指令、工具与 Provider 请求串起来。', ['agent-tools', 'tool-calling', 'skill-loading', 'memory-context', 'model-turn', 'system-prompt', 'providers', 'kv-cache']],
  ['把工作做到可交付', '跟着任务从用户委派走到可访问成果，再看什么时候需要重试。', ['delivery', 'task-artifacts', 'personal-report', 'connections', 'automations', 'calendar']],
  ['走到跨端运营和开发', '按执行端、设备、实时链路、观测和代码交付看工程边界。', ['realtime-media', 'discussion-recording', 'media-files', 'async-media', 'devices', 'reliability', 'engineering']],
  ['开发自己的应用', '从应用工坊创建阅读清单，验证预览，再选择 SDK 能力。', ['local-apps', 'local-app-sdk']],
];

const productGroups = [
  ['Ada、聊天与专家', '一次对话为什么可以直接回答，也可以委派、追问或等工具回执？', 'productAda', ['agents', 'message', 'agent-tools', 'model-turn']],
  ['项目、任务、笔记与文件', '对话之外有哪些持久对象？结果怎样进项目或回到聊天？', 'workObjects', ['workspace-data', 'calendar', 'product-search', 'delivery', 'task-artifacts', 'personal-report']],
  ['记忆与个性化', 'Ada 从哪些来源学习？哪些信息会影响这轮协作？', 'memoryGuide', ['memory-context', 'system-prompt']],
  ['定时与持续工作', '怎样让一次检查按计划或事件触发，结果如何记录与通知？', 'automationGuide', ['automations']],
  ['渠道、连接与扩展', '从别的应用发来请求，以及在会话里访问外部服务，分别怎样接入？', 'channelGuide', ['connections', 'agent-tools', 'skill-loading']],
  ['语音、媒体与设备', '音频、图片和设备工具怎样进入 Chat、工具循环和持久层？', 'voiceGuide', ['realtime-media', 'discussion-recording', 'media-files', 'async-media', 'devices']],
  ['部署、恢复与维护', '怎样访问自己的 Gateway？运行出错时从哪里开始查？', 'gatewayGuide', ['topology', 'session-recovery', 'reliability', 'engineering']],
];

const moduleGroups = [
  ['入口与 Gateway', ['topology', 'message', 'session-recovery'], ['src/gateway', 'src/realtime', 'src/channels', 'web', 'apps']],
  ['Agent 与推理上下文', ['agents', 'agent-tools', 'tool-calling', 'skill-loading', 'model-turn', 'system-prompt', 'prompt-reference', 'providers', 'kv-cache'], ['src/agent', 'src/agent-catalog', 'src/agent-config', 'src/providers']],
  ['会话、工作与知识数据', ['workspace-data', 'calendar', 'product-search', 'memory-context', 'delivery', 'task-artifacts', 'personal-report'], ['src/session', 'src/storage', 'src/tasks', 'src/projects', 'src/calendar', 'src/user-model', 'src/notes']],
  ['外部连接与执行能力', ['connections', 'automations', 'realtime-media', 'discussion-recording', 'media-files', 'async-media', 'devices'], ['src/connectors', 'src/mcp', 'src/extensions', 'src/voice', 'src/discussions', 'src/media', 'src/endpoint-tools', 'src/execution-environments']],
  ['Local App 与 UI SDK', ['local-apps', 'local-app-sdk'], ['src/local-apps', 'packages/extension-ui-sdk', 'catalog/apps']],
  ['稳定性与发布', ['reliability', 'engineering'], ['src/observability', 'src/usage', '.github/workflows', 'electron']],
];

const learningQuestions = [
  ['消息发送后页面断了，系统从哪里恢复？', 'session-recovery', '对照 Run 事件游标与持久会话快照。'],
  ['模型为何会调用这个工具？', 'model-turn', '检查真实工具定义、首轮输入和工具回执后的投影。'],
  ['工具为什么没出现在首轮请求里？', 'tool-calling', '检查会话策略与工具的激活时机。'],
  ['用户为什么已经拿到结果，任务还没关闭？', 'task-artifacts', '对照执行、验收、文件发布和聊天交付回执。'],
  ['修改一条 Agent 指令，应该验证什么？', 'engineering', '从产品行为定位请求构建、运行测试和平台验证。'],
];

const learn = {
  title: '学习路径',
  description: '按任务、对话、跨端运行和工程维护理解 xopc，从产品到代码。',
  extraAssets: assets,
  content: `${head('学习路径', '从使用 xopc 到理解实现', '选择你关注的场景，依次读图、看输入输出、找代码，再做一次能验证理解的练习。')}
    ${section('cases', '从运行场景出发', courseIndex())}
    ${section('routes', '选择一条学习路径', `<div class="handbook-paths">${paths.map(([name, summary, ids]) => `<article class="paper handbook-path"><h3>${name}</h3><p>${summary}</p><ol>${ids.map(id => `<li>${link(id)}</li>`).join('')}</ol></article>`).join('')}</div>`)}
    ${section('questions', '从一个问题查起', `<div class="handbook-paths">${learningQuestions.map(([question, id, answer]) => `<article class="paper"><h3>${link(id, question)}</h3><p>${answer}</p></article>`).join('')}</div>`)}
    <div class="handbook-related">${link('modules', '查看产品与技术模块地图')}${link('practice', '诊断练习与贡献')}${link('benchmark', 'Ada A/B 教学案例')}${source('productGuide', 'xopc 产品使用手册')}</div>`,
};

const modules = {
  title: '技术模块',
  description: '从产品功能找到对应模块，从运行时模块追到领域数据、接口、源码和验证。',
  extraAssets: assets,
  content: `${head('产品与实现', '从功能找到技术模块', '先按用户能做的事定位，再沿架构模块读到实现、设计理由和验证。')}
  <nav class="handbook-jumps" aria-label="地图索引"><a href="#product-map">产品地图</a><a href="#module-map">运行时模块</a><a href="#glossary">常见概念</a>${link('architecture-latest')}${link('learn', '学习路径')}</nav>
  ${section('product-map', '产品地图', `<div class="handbook-paths">${productGroups.map(([heading, summary, ref, ids]) => `<article class="paper handbook-product"><h3>${heading}</h3><p>${summary}</p>${relatedLinks(ids)}${source(ref, '产品说明')}</article>`).join('')}</div>`)}
  ${section('module-map', '运行时模块', `<div class="course-search" data-course-search hidden><label for="course-module-search">查找技术模块</label> <input type="search" id="course-module-search" placeholder="例如 Tool、SQLite、Gateway"> <span role="status"></span></div><div class="paper handbook-module-list">${moduleGroups.map(([heading, ids, paths]) => `<article data-module-entry="${ids.join(' ')}"><div><h3>${heading}</h3><p>${paths.map(path => `<code>${path}</code>`).join(' ')}</p></div>${relatedLinks(ids)}</article>`).join('')}</div>`)}
  ${section('glossary', '容易混淆的概念', `<div class="handbook-paths">
    <article class="paper"><h3>Conversation 与 Transcript</h3><p>Conversation 表示持续存在的聊天身份，Transcript 是其中一段会话记录。重置可切换记录，同一会话仍保留身份。</p>${link('workspace-data')}</article>
    <article class="paper"><h3>Task 与 Run</h3><p>Task 保存目标、要求与状态。Run 表示一次实际执行。验收和交付以各自的回执核对。</p>${link('task-artifacts')}</article>
    <article class="paper"><h3>Tool 与 Skill</h3><p>Tool 定义可调用动作、参数和返回。Skill 提供面向具体工作的操作指引。</p>${link('tool-calling')} · ${link('skill-loading')}</article>
    <article class="paper"><h3>历史投影与 KV Cache</h3><p>历史投影决定本轮送给模型的会话内容。KV Cache 复用符合条件的输入前缀计算。</p>${link('model-turn')} · ${link('kv-cache')}</article>
  </div>`)}
  <div class="handbook-related">${link('topology', '先看系统拓扑')}${source('runtimeMap', '上游架构与代码归属')}</div>`,
};

export const handbookPages = {
  learn,
  modules,
  ...Object.fromEntries(Object.entries(lessons).map(([id, lesson]) => [id, lessonPage(id, lesson)])),
};
export const lessonIds = Object.keys(lessons);
