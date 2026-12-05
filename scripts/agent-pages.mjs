import { agentComparePage } from './agent-compare-page.mjs';
import { escape } from './course/views.mjs';
import { icon } from './course/icons.mjs';
import { snapshotLabel } from './architecture-refresh.mjs';

const roles = {
  ada: ['常驻助理', '处理日常请求，协调后台工作，并沿原会话交付结果。'],
  main: ['通用助手', '从对话理解到执行与核验，适合跨领域通用任务。'],
  conductor: ['协调 Agent', '组织计划、委派给专家、核验结果与跟进交付。'],
  coder: ['编程专家', '理解代码库，实施变更，调试、测试和审查。'],
  writer: ['写作助手', '起草、编辑与改写，按受众组织表达。'],
  researcher: ['研究助手', '调查问题、对照来源并综合有证据的结论。'],
  'data-analyst': ['数据分析师', '清洗和分析数据，产出可复查的分析与图表。'],
  creative: ['创意助手', '给出视觉方向、设计评估与创意方案。'],
};

const phases = [
  ['first', '首轮模型可见', '合成会话的首个模型请求实际包含这些函数。'],
  ['deferred', '按需发现', '会话已注册这些工具，首轮样本中等待发现或激活。'],
  ['registered', '其他已注册', '这些工具由宿主装配，但首轮样本没有对应函数声明。'],
];

const stageNames = { stable: '稳定前缀', boundary: '缓存边界', dynamic: '动态后缀' };
const nameOf = id => roles[id]?.[0] ?? id;
const filename = id => `agent-${id}.html`;
const count = (agent, phase) => agent.tools.filter(tool => tool.phase === phase).length;
const source = (ref, label) => `<a class="source-link" href="${ref.url}">${escape(label ?? ref.path)}</a>`;
const code = value => `<pre><code>${escape(value)}</code></pre>`;
const pathLinks = (items) => `<div class="source-strip">${items.map(ref => source(ref)).join('')}</div>`;
const assets = '<link href="./assets/agents.css" rel="stylesheet"><script src="./assets/agents.js" defer></script>';
const scope = '工具数据来自默认配置的合成 Web Chat。首轮声明通过离线 OpenAI Responses 请求采集。任务会话、连接、设备、模型和策略变化会影响实际工具面。';

function counts(agent) {
  return `<dl class="agent-counts"><div><dt>首轮</dt><dd>${count(agent,'first')}</dd></div><div><dt>按需</dt><dd>${count(agent,'deferred')}</dd></div><div><dt>其他已注册</dt><dd>${count(agent,'registered')}</dd></div></dl>`;
}

function directory(runtime) {
  const agents = runtime.builtinAgents ?? [];
  const common = agents[0]?.tools.filter(tool => tool.phase === 'first' && agents.every(agent =>
    agent.tools.some(candidate => candidate.name === tool.name && candidate.phase === 'first'))) ?? [];
  const starters = agents.filter(agent => agent.kind === 'starter');
  const signatures = new Set(starters.map(agent => agent.tools.map(({ name, phase }) => `${name}:${phase}`).sort().join('|')));
  const assistantsOnly = agents.find(agent => agent.kind === 'assistant')?.tools.filter(tool => starters.every(agent =>
    agent.tools.every(candidate => candidate.name !== tool.name))) ?? [];
  return `<div class="agent-doc">
    <header class="chapter-head agent-head"><p class="eyebrow">xopc Atlas · Agent 架构</p>
      <h1>内置 Agent 与工具</h1>
      <p class="lede">选一个 Agent 看它的 System Prompt、首轮模型收到的工具，以及随后可发现的能力。</p>
      <p class="course-origin">${snapshotLabel(runtime)}</p>
    </header>
    <nav class="agent-directory-jumps" aria-label="目录索引"><a class="agent-compare-link" href="./agent-compare.html">并排对比 Agent ${icon('forward')}</a><a href="#shared-tools">共享与专属工具</a><a href="#runtime-presets">看运行场景与装配</a></nav>
    ${agents.length ? `<section class="agent-catalog" aria-label="内置 Agent">${agents.map(agent => `<article class="agent-card">
      <div class="agent-card-heading">${icon('agent')}<div><h2><a href="./${filename(agent.id)}">${escape(nameOf(agent.id))}</a></h2><p class="agent-id">${escape(agent.title)} · <code>${escape(agent.id)}</code></p></div></div>
      <p>${escape(roles[agent.id]?.[1] ?? agent.description ?? '')}</p>
      ${counts(agent)}
      <div class="agent-card-actions"><a href="./${filename(agent.id)}#prompt">System Prompt</a><a href="./${filename(agent.id)}#tools">工具清单 ${icon('forward')}</a></div>
    </article>`).join('')}</section>` : '<p>当前快照没有 Agent 工具数据。</p>'}
    <section class="section paper" id="shared-tools"><h2>共享与专属工具</h2><p class="agent-scope">${scope}</p>
      ${starters.length && signatures.size === 1 ? `<aside class="agent-comparison"><strong>${starters.length} 个内置预置共用同一组默认工具</strong>
        <p>在本次合成会话里，它们的工具名称和首轮状态一致。通过各自的 <code>SOUL.md</code> 和 <code>TOOLS.md</code> 可以看出职责和工具使用指引的区别。</p>
        ${assistantsOnly.length ? `<p>常驻助理额外提供 ${assistantsOnly.map(tool => `<code>${escape(tool.name)}</code>`).join('、')}。</p>` : ''}</aside>` : ''}
      <p>所有上述 Agent 在合成会话的首轮共同收到 ${common.length} 个工具。</p>
      <details class="course-evidence"><summary>展开共享工具</summary><div class="agent-tool-names">${common.map(tool => `<code>${escape(tool.name)}</code>`).join('')}</div></details>
    </section>
    <section class="section" id="runtime-presets"><div class="section-head"><h2>运行场景与原理</h2><p>Subagent 和 Automation 的最小模式由宿主为运行场景组装。</p></div>
      <ol class="snapshot-flow" aria-label="Agent 装配顺序">
        <li>角色与档案</li><li>会话与策略</li><li>System Prompt 与工具装配</li><li>Provider 首轮声明</li>
      </ol>
      <nav class="chapter-links" aria-label="继续了解 Agent 架构"><a href="./system-prompt.html?agent=subagent#prompt-explorer">Subagent 样本</a><a href="./system-prompt.html?agent=automation#prompt-explorer">Automation 样本</a><a href="./architecture-latest.html">近期架构变化</a><a href="./tool-calling.html">工具加载与调用</a><a href="./modules.html">全部技术模块</a></nav>
    </section>
  </div>`;
}

function promptBlocks(sample) {
  return sample.blocks.map((block, index) => `<details class="agent-prompt-block" id="prompt-${sample.id}-${index + 1}">
    <summary><span>${escape(block.label)}</span><small>${escape(stageNames[block.phase] ?? block.phase)}</small></summary>
    <div class="prompt-pair agent-translation"><div><strong>中文对照</strong>${code(block.zh)}</div><div lang="en"><strong>Original</strong>${code(block.text)}</div></div>
    ${pathLinks(block.sources)}
  </details>`).join('');
}

function toolCard(tool, sources) {
  const refs = Object.entries(sources ?? {}).map(([kind, ref]) =>
    source(ref, kind === 'definition' ? '工具定义' : '装配源码'));

  return `<article class="agent-tool" id="tool-${escape(tool.name)}" data-agent-tool>
    <h4><code>${escape(tool.name)}</code></h4>
    ${tool.label !== tool.name ? `<small>${escape(tool.label)}</small>` : ''}
    ${tool.summary ? `<p class="agent-tool-description" lang="en">${escape(tool.summary)}</p>` : ''}
    ${tool.arguments?.length ? `<details><summary>参数 ${tool.arguments.length}</summary><div class="agent-tool-names">${tool.arguments.map(arg =>
      `<code>${escape(arg)}</code>${tool.required.includes(arg) ? '<small>必填</small>' : ''}`).join('')}</div></details>` : ''}
    ${refs.length ? `<div class="agent-tool-refs">${refs.join('')}</div>` : ''}
    ${tool.registered ? '' : '<small>由运行扩展加入首轮</small>'}
  </article>`;
}

function detail(runtime, agent) {
  const [main, ...other] = agent.variants.map(id => runtime.variants.find(v => v.id === id));
  const entryPoints = main.blocks.flatMap((block, index) =>
    /个人助理|SOUL\.md|TOOLS\.md|个人会话动态快照|缓存分界/.test(block.label) ? [[block.label, index + 1]] : []);
  const sourceLinks = [
    source(agent.source, agent.kind === 'assistant' ? '常驻助理规则' : '内置预置与档案'),
    source(runtime.sources.composition, '提示词构建器'),
    source(runtime.sources.toolAssembly, '工具工厂'),
    source(runtime.sources.toolActivation, '首轮工具与按需激活'),
    source(runtime.sources.executionPolicy, '会话工具策略'),
  ];
  return `<div class="agent-doc">
    <header class="chapter-head agent-head">
      <a class="text-link" href="./agents.html">内置 Agent</a>
      <h1>${escape(agent.title)}</h1>
      <p class="lede">${escape(roles[agent.id]?.[1] ?? agent.description ?? '')}</p>
      <p class="course-origin"><code>${escape(agent.id)}</code> · ${snapshotLabel(runtime)}</p>
    </header>
    <nav class="agent-jumps" aria-label="本页章节"><a href="#prompt">System Prompt</a><a href="#tools">工具清单</a><a href="#sources">源码</a><a href="./agent-compare.html?left=${escape(agent.id)}">对比此 Agent</a></nav>
    <div class="agent-detail-layout">
      <section id="prompt" aria-labelledby="agent-prompt-title">
        <div class="section-head"><h2 id="agent-prompt-title">System Prompt</h2>
        <p>${main.blocks.length} 个区块 · ${main.chars.toLocaleString('zh-CN')} 字符。展开区块查看中英对照和源码。缺少译文的行保留原文。</p></div>
        <nav class="agent-prompt-jumps" aria-label="提示词阅读入口">${entryPoints.map(([label, index]) =>
          `<a href="#prompt-${main.id}-${index}">${escape(label)}</a>`).join('')}</nav>
        <div class="agent-prompt-list">${promptBlocks(main)}</div>
        <details class="agent-whole"><summary>展开完整原文</summary>${code(main.prompt)}</details>
        ${other.map(sample => `<details class="agent-whole"><summary>${escape(sample.title)} · ${sample.blocks.length} 个区块</summary>
          <div class="agent-prompt-list">${promptBlocks(sample)}</div></details>`).join('')}
      </section>
      <section id="tools" aria-labelledby="agent-tools-title" data-agent-toolset>
        <div class="section-head"><h2 id="agent-tools-title">工具清单</h2><p>${scope}</p></div>
        ${counts(agent)}
        ${agent.allowlist ? `<details class="agent-whole"><summary>预置白名单</summary><div class="agent-tool-names">${agent.allowlist.map(name => `<code>${escape(name)}</code>`).join('')}</div></details>` : ''}
        <label class="agent-filter" hidden data-agent-filter>筛选工具 <input type="search" placeholder="例如 read_file 或 search"><span role="status"></span></label>
        ${phases.map(([phase, title, description]) => {
          const items = agent.tools.filter(tool => tool.phase === phase).sort((a, b) => a.name.localeCompare(b.name));
          return items.length ? `<details class="agent-tool-group" data-agent-tool-group${phase === 'first' ? ' open' : ''}>
            <summary><strong>${title}</strong><small>${items.length} 个</small></summary><p>${description}</p>
            <div class="agent-tools">${items.map(tool => toolCard(tool, runtime.toolSources?.[tool.name])).join('')}</div></details>` : '';
        }).join('')}
      </section>
    </div>
    <section class="section paper" id="sources"><h2>构建与装配源码</h2><div class="source-strip">${sourceLinks.join('')}</div></section>
    <nav class="chapter-links" aria-label="查看其他内置 Agent"><a href="./agents.html">返回 Agent 全景</a>${runtime.builtinAgents.filter(item => item.id !== agent.id).map(item =>
      `<a href="./${filename(item.id)}">${escape(nameOf(item.id))}</a>`).join('')}</nav>
  </div>`;
}

export function agentPages(runtime) {
  const agents = runtime.builtinAgents ?? [];
  return {
    agents: { title: '内置 Agent 与工具', description: '逐个查看 xopc 内置 Agent 的系统指令和工具清单。', extraAssets: assets, content: directory(runtime) },
    'agent-compare': agentComparePage(runtime, agents, nameOf, scope),
    ...Object.fromEntries(agents.map(agent => [`agent-${agent.id}`, {
      title: `${agent.title} · System Prompt 与工具`, description: '查看该 Agent 的提示词、首轮工具与装配源码。',
      navSection: 'agents', extraAssets: assets, content: detail(runtime, agent),
    }])),
  };
}
