import { escape } from './course/views.mjs';
import { snapshotLabel } from './architecture-refresh.mjs';

export function agentComparePage(runtime, agents, nameOf, scope) {
  const variants = new Map(runtime.variants.map(variant => [variant.id, variant]));
  const payload = {
    agents: agents.map(agent => ({
      id: agent.id,
      title: nameOf(agent.id),
      blocks: variants.get(agent.variants[0]).blocks.map(({ label, phase, text, zh, sources }) => ({ label, phase, text, zh, sources })),
      tools: agent.tools.map(({ name, phase, arguments: args, required }) => ({ name, phase, args, required })),
    })),
    sources: runtime.toolSources ?? {},
  };
  const options = agents.map(agent => `<option value="${escape(agent.id)}">${escape(nameOf(agent.id))}</option>`).join('');
  return {
    title: 'Agent 对比',
    description: '并排比较两位内置 Agent 的 System Prompt、工具和对应源码。',
    navSection: 'agents',
    extraAssets: '<link href="./assets/agents.css" rel="stylesheet"><link href="./assets/agent-compare.css" rel="stylesheet"><script defer src="./assets/agent-compare.js"></script>',
    content: `<div class="agent-doc">
      <header class="chapter-head agent-head compare-head">
        <a class="text-link" href="./agents.html">内置 Agent</a>
        <h1>Agent 对比</h1>
        <p class="lede">并排读提示词区块，对照共享与专属工具，并追到每项工具如何定义和装配。</p>
        <p class="course-origin">${snapshotLabel(runtime)}</p>
      </header>
      <p data-compare-unavailable hidden>此快照至少需要两个 Agent 才能对比。</p>
      <noscript><p>启用 JavaScript 后可以切换对比对象。单个 Agent 的提示词与工具也可以在目录中打开。</p></noscript>
      <div data-agent-comparison hidden>
        <div class="compare-controls">
          <label>左侧 Agent<select name="left">${options}</select></label>
          <button type="button" data-swap-agents>交换 <span aria-hidden="true">⇄</span></button>
          <label>右侧 Agent<select name="right">${options}</select></label>
        </div>
        <nav class="agent-jumps compare-nav" aria-label="对比章节"><a href="#prompt">System Prompt</a><a href="#tools">工具差异</a></nav>
        <section class="compare-section" id="prompt" aria-labelledby="compare-prompt-title">
          <div class="section-head">
            <h2 id="compare-prompt-title">System Prompt</h2>
            <p>按缓存阶段和区块标题对齐。状态以原文为准，中文对照保留尚未翻译的原文。</p>
          </div>
          <div class="compare-filters">
            <label><input type="checkbox" data-differences-only checked> 只看有差异的区块</label>
            <label>阅读语言<select data-compare-language><option value="zh">中文对照</option><option value="text">原文</option></select></label>
          </div>
          <p data-prompt-count class="compare-status" role="status"></p>
          <div data-prompt-rows></div>
        </section>
        <section class="compare-section" id="tools" aria-labelledby="compare-tools-title">
          <div class="section-head">
            <h2 id="compare-tools-title">工具差异</h2>
            <p>${escape(scope)}</p>
          </div>
          <label class="agent-filter">按工具名称筛选 <input type="search" placeholder="例如 read_file 或 inbox" data-compare-tool-search></label>
          <p data-tool-count class="compare-status" role="status"></p>
          <div data-tool-rows></div>
        </section>
      </div>
      <script type="application/json" id="compare-data">${JSON.stringify(payload).replace(/</g, '\\u003c')}</script>
    </div>`,
  };
}
