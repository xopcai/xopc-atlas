'use strict';

const { agents, samples, revision, date, repository, sources, toolSources } = window.atlasSnapshot;
const internal = window.atlasInternal;
const selectedVariants = new Map();
const byId = id => document.getElementById(id);

const roles = {
  ada: '常驻助理，处理日常请求、协调后台任务并回收结果。',
  main: '通用助手，处理跨领域的对话与执行。',
  conductor: '协调执行计划、专家委派、核验和交付。',
  coder: '理解代码库、实现修改、调试和验证。',
  writer: '按受众和用途起草、编辑和改写内容。',
  researcher: '收集资料、交叉核对并综合证据。',
  'data-analyst': '整理数据、分析问题和呈现结果。',
  creative: '探索创意方向、评审方案和迭代设计。',
};
const promptPhases = [
  ['stable', '稳定前缀'],
  ['boundary', '缓存边界'],
  ['dynamic', '动态后缀'],
];
const toolPhases = [
  ['first', '首轮模型可见', '这批工具的声明随首个模型请求发送。'],
  ['deferred', '按需发现', '已注册，可在运行中通过工具发现激活。'],
  ['registered', '其他已注册', '宿主已注册，首轮样本中没有对应声明。'],
];

const state = { agent: agents[0], view: 'prompt', sampleId: '', rendered: false };
const snapshot = byId('snapshot');
snapshot.href = repository + '/commit/' + revision;
snapshot.textContent = 'xopc ' + revision.slice(0, 9) + ' · ' + date;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children.flat());
  return node;
}

function sourceLink(ref, label) {
  return el('a', { class: 'source', href: ref.url, title: ref.path + (ref.line ? ':' + ref.line : '') }, label);
}

function route(agent, view, target) {
  return '#' + agent.id + '/' + view + (target ? '/' + target : '');
}

function matches(query, ...fields) {
  const haystack = fields.flat().join(' ').toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).every(term => haystack.includes(term));
}

function renderNavigation() {
  const sidebar = el('div', { class: 'agent-links' }, agents.map(agent =>
    el('a', {
      class: 'agent-link',
      href: route(agent, state.view),
      ...(agent === state.agent ? { 'aria-current': 'page' } : {}),
    }, agent.title, el('small', {}, agent.id))));
  const internalLink = el('a', {
    class: 'agent-link internal-link', href: route(internal, 'prompt'),
    ...(state.agent === internal ? { 'aria-current': 'page' } : {}),
  }, '内部提示词 · ' + internal.blocks.length, el('small', {}, '下一轮建议、实时进度等'));
  byId('agents').replaceChildren(internalLink, el('h2', {}, '内置 Agent · ' + agents.length), sidebar);
  byId('views').hidden = state.agent === internal;
  if (state.agent === internal) return;
  if (sidebar.scrollWidth > sidebar.clientWidth) {
    const selected = sidebar.querySelector('[aria-current]').getBoundingClientRect();
    const rail = sidebar.getBoundingClientRect();
    sidebar.scrollLeft += Math.max(0, selected.right - rail.right + 3);
  }

  const toolLabel = el('span', {}, '工具清单', el('small', {}, String(state.agent.tools.length)));
  byId('views').replaceChildren(...[['prompt', 'System Prompt'], ['tools', toolLabel]].map(([view, label]) =>
    el('a', { href: route(state.agent, view), ...(view === state.view ? { 'aria-current': 'page' } : {}) }, label)));
}

function renderAgent() {
  const { agent } = state;
  byId('cache').hidden = byId('copy').hidden = agent === internal;
  byId('prompt-search').placeholder = agent === internal ? '例如 下一轮、chat.live_status' : '例如 SOUL.md、语言';
  if (agent === internal) {
    byId('variant-control').hidden = true;
    byId('agent-head').replaceChildren(el('div', {},
      el('h2', {}, internal.title),
      el('p', {}, '这些提示词由各功能单独发送给模型。展开可查看调用场景、提示词和源码，复制时只包含所选样本的原文。')));
    return;
  }
  byId('agent-head').replaceChildren(
    el('div', {}, el('h2', {}, agent.title), el('p', {}, roles[agent.id] ?? agent.description)),
    sourceLink(agent.source, 'Agent 源码 ↗'),
  );
  byId('variant-control').hidden = agent.variants.length < 2;
  byId('variant').replaceChildren(...agent.variants.map(id =>
    el('option', { value: id }, id.endsWith('-en') ? '英文响应' : '标准')));
  byId('variant').value = state.sampleId;
  byId('phase').replaceChildren(el('option', { value: '' }, '全部状态'), ...toolPhases.flatMap(([id, label]) => {
    const count = agent.tools.filter(tool => tool.phase === id).length;
    return count ? [el('option', { value: id }, label + ' · ' + count)] : [];
  }));
}

function renderCache() {
  const sample = samples[state.sampleId];
  const cacheLinks = [
    [sources.composition, '提示词构建'],
    [sources.cacheBoundary, '边界标记'],
    [sources.cachePayload, 'Provider 请求转换'],
    [sources.cacheMetrics, '缓存计量'],
  ];
  byId('cache').replaceChildren(
    el('h3', {}, 'KV Cache 边界'),
    el('nav', { class: 'cache-track', 'aria-label': '跳到缓存分段' }, promptPhases.map(([phase, label]) => {
      const count = sample.blocks.filter(block => block.phase === phase).length;
      return el('a', { class: phase, href: route(state.agent, 'prompt', phase) },
        phase === 'boundary' ? label : label + ' · ' + count);
    })),
    el('details', {}, el('summary', {}, '缓存分界如何影响模型请求'),
      el('p', {}, '样本按提示词构建顺序展示。缓存标记之前是稳定前缀，之后是随会话变化的动态后缀。宿主按 Provider 策略转换请求，实际命中以 Provider 返回的缓存计量为准。'),
      el('div', { class: 'source-list' }, cacheLinks.map(([ref, label]) => sourceLink(ref, label)))),
  );
}

function promptContent(block, language) {
  if (block.lang === 'zh-CN') return el('pre', { lang: block.lang }, block.text);
  const original = el('pre', { lang: 'en' }, block.text);
  const translated = el('pre', { lang: 'zh-CN' }, block.zh);
  if (language === 'en') return original;
  if (language === 'zh') return translated;
  return el('div', { class: 'paired' },
    el('figure', {}, el('figcaption', {}, '简体中文'), translated),
    el('figure', {}, el('figcaption', {}, '原文'), original));
}

function internalContent(block, language, query) {
  const options = block.variants ?? [block];
  const current = selectedVariants.get(block.id) ?? options[0];
  const match = option => matches(query, block.label, block.operation, block.description,
    block.sources.map(ref => ref.path), option.label, option.text, option.zh);
  let active = match(current) ? current : options.find(match);
  if (!active) return null;

  const content = el('div', {}, promptContent(active, language));
  const controls = el('div', { class: 'controls' });
  const status = el('div', { class: 'copy-status', role: 'status' });
  if (block.variants) {
    const select = el('select', { 'aria-label': block.label + '请求样本' },
      options.map(option => el('option', {}, option.label)));
    select.selectedIndex = options.indexOf(active);
    select.addEventListener('change', () => {
      active = options[select.selectedIndex];
      selectedVariants.set(block.id, active);
      content.replaceChildren(promptContent(active, language));
      status.replaceChildren();
    });
    controls.append(select);
  }
  const copy = el('button', { type: 'button' }, '复制原文');
  copy.addEventListener('click', () => copyPrompt(active.text, status));
  controls.append(copy);
  return el('div', { class: 'internal-content' },
    el('p', {}, block.description), controls, status, content);
}

function updateExpandLabel() {
  const rows = [...byId('blocks').querySelectorAll('details')];
  byId('expand').disabled = rows.length === 0;
  byId('expand').textContent = rows.length && rows.every(row => row.open) ? '收起全部' : '展开全部';
}

function renderPrompt({ preserveOpen = false } = {}) {
  const isInternal = state.agent === internal;
  const sample = isInternal ? internal : samples[state.sampleId];
  const language = byId('language').value;
  const query = byId('prompt-search').value.trim();
  const container = byId('blocks');
  const previous = preserveOpen
    ? new Set([...container.querySelectorAll('details[open]')].map(node => node.id))
    : null;
  const visible = isInternal
    ? sample.blocks.map(block => ({ ...block, content: internalContent(block, language, query) })).filter(block => block.content)
    : sample.blocks.map((block, index) => ({ ...block, id: 'block-' + (index + 1) }))
      .filter(block => matches(query, block.label, block.text, block.zh, block.sources.map(ref => ref.path)));
  const groups = (isInternal ? internal.phases : promptPhases).map(([phase, label]) => {
    const blocks = visible.filter(block => block.phase === phase);
    if (!blocks.length) return null;
    const rows = blocks.map(block => {
      const open = query || (previous ? previous.has(block.id) : block === visible[0] || phase === 'boundary');
      const refs = el('div', { class: 'source-list' }, block.sources.map(ref =>
        sourceLink(ref, ref.path + (ref.line ? ':' + ref.line : '') + ' ↗')));
      return el('details', { id: block.id, class: 'block ' + phase, ...(open ? { open: '' } : {}) },
        el('summary', {}, block.label, isInternal ? el('code', { class: 'operation' }, block.operation) : []),
        el('div', { class: 'block-body' }, isInternal ? block.content : promptContent(block, language), refs));
    });
    return el('section', { class: 'block-group' }, el('h3', { class: 'group-title', id: phase }, label), rows);
  }).filter(Boolean);

  container.replaceChildren(...(groups.length ? groups : [el('p', { class: 'empty' }, '没有匹配的提示词区块。')]));
  byId('toc').replaceChildren(el('h3', {}, '区块目录'), ...visible.map(block =>
    el('a', { class: 'toc-link', href: route(state.agent, 'prompt', block.id) }, block.label)));
  byId('toc').hidden = !visible.length;
  const translationNote = language !== 'en' && visible.some(block => block.untranslated)
    ? ' · 译文保留部分英文' : '';
  byId('prompt-status').textContent = (query ? visible.length + ' / ' : '') + sample.blocks.length
    + (isInternal ? ' 条内部提示词 · 源码 ' + internal.revision.slice(0, 9) : ' 个区块 · 公开运行时样本' + translationNote);
  updateExpandLabel();
}

function renderTools() {
  const all = state.agent.tools;
  const query = byId('tool-search').value;
  const phase = byId('phase').value;
  const tools = all.filter(tool => (!phase || tool.phase === phase)
    && matches(query, tool.name, tool.label, tool.summary, tool.arguments));
  const groups = toolPhases.map(([id, label, description]) => {
    const items = tools.filter(tool => tool.phase === id);
    if (!items.length) return null;
    return el('section', { class: 'tool-group' },
      el('h3', { class: 'group-title', title: description }, label + ' · ' + items.length),
      el('div', { class: 'tool-grid' }, items.map(tool => {
        const refs = toolSources[tool.name] ?? {};
        const args = (tool.arguments ?? []).map(name => {
          const required = tool.required?.includes(name);
          return el('code', {}, name + (required ? '（必填）' : ''));
        });
        return el('details', { class: 'tool' },
          el('summary', {}, el('code', {}, tool.name), el('span', { class: 'tool-label', lang: 'en' }, tool.label)),
          el('div', { class: 'tool-body' },
            el('p', { lang: 'en' }, tool.summary || tool.label),
            ...(args.length ? [el('p', { class: 'argument-label' }, '参数'), el('div', { class: 'chips' }, args)] : []),
            el('div', { class: 'source-list' },
              refs.definition ? sourceLink(refs.definition, '工具定义 ↗') : [],
              sourceLink(refs.assembly ?? sources.toolAssembly, '工具装配 ↗'))));
      })));
  }).filter(Boolean);
  byId('tools').replaceChildren(...(groups.length ? groups : [el('p', { class: 'empty' }, '没有匹配的工具。')]));
  byId('tool-status').textContent = tools.length + ' / ' + all.length + ' 项工具';
}

function reveal(target) {
  if (!target || state.view !== 'prompt') return;
  let node = byId(target);
  if (!node && byId('prompt-search').value) {
    byId('prompt-search').value = '';
    renderPrompt();
    node = byId(target);
  }
  if (!node || !byId('blocks').contains(node)) return;
  const details = node.matches('details') ? node : node.parentElement.querySelector('details');
  if (details) {
    details.open = true;
    details.querySelector('summary').focus({ preventScroll: true });
  }
  node.scrollIntoView({ block: 'start' });
}

function updateRoute() {
  const [agentId, rawView, target] = location.hash.slice(1).split('/');
  const agent = agentId === internal.id ? internal : agents.find(item => item.id === agentId) ?? agents[0];
  const view = agent !== internal && rawView === 'tools' ? 'tools' : 'prompt';
  const changedAgent = agent !== state.agent || !state.rendered;
  if (changedAgent) {
    state.agent = agent;
    state.sampleId = agent.variants?.[0];
    byId('prompt-search').value = '';
    byId('tool-search').value = '';
    renderAgent();
    if (agent !== internal) {
      renderCache();
      renderTools();
    }
    renderPrompt();
  }
  if (changedAgent || view !== state.view) {
    const focusNav = document.activeElement?.closest('#agents, #views')?.id;
    state.view = view;
    renderNavigation();
    byId('prompt-panel').hidden = view !== 'prompt';
    byId('tools-panel').hidden = view !== 'tools';
    if (focusNav) byId(focusNav).querySelector('[aria-current]')?.focus({ preventScroll: true });
    if (focusNav === 'agents' && !target && byId('main').getBoundingClientRect().top < 0) {
      byId('main').scrollIntoView({ block: 'start' });
    }
  }
  state.rendered = true;
  reveal(target);
}

byId('variant').addEventListener('change', event => {
  state.sampleId = event.target.value;
  renderCache();
  renderPrompt();
});
byId('language').addEventListener('change', () => renderPrompt({ preserveOpen: true }));
byId('prompt-search').addEventListener('input', () => renderPrompt());
byId('phase').addEventListener('change', renderTools);
byId('tool-search').addEventListener('input', renderTools);
byId('blocks').addEventListener('toggle', updateExpandLabel, true);
byId('expand').addEventListener('click', () => {
  const rows = [...byId('blocks').querySelectorAll('details')];
  const open = rows.some(row => !row.open);
  for (const row of rows) row.open = open;
  updateExpandLabel();
});
async function copyPrompt(text, status) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = '已复制完整提示词原文。';
  } catch {
    const field = el('textarea', { 'aria-label': '完整提示词原文', rows: '8' }, text);
    status.replaceChildren('请复制下面已选中的完整原文。', field);
    field.focus();
    field.select();
  }
}
byId('copy').addEventListener('click', () => {
  copyPrompt(samples[state.sampleId].blocks.map(block => block.text).join('\n'), byId('prompt-status'));
});
document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (link?.hash === location.hash && link.hash.includes('/prompt/')) reveal(link.hash.split('/')[2]);
});
window.addEventListener('hashchange', updateRoute);
updateRoute();
