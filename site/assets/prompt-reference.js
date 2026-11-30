const reader = document.querySelector('#reference-reader');
const panel = document.querySelector('#reference-panel');
const rail = document.querySelector('#reference-nav');
const dialog = document.querySelector('#source-dialog');
const tabs = [...document.querySelectorAll('[data-tab]')];
const languages = [['zh', '中文'], ['source', '原文'], ['both', '中英对照']];
const state = { view: 'agents', agent: 'personal', mode: 'full', language: 'zh', section: '', query: '', raw: false };
let archive;
let agents;
let toastTimer;

function el(tag, attributes = {}, children = []) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value != null) element.setAttribute(name, String(value));
  }
  for (const child of [children].flat()) {
    if (child != null) element.append(child);
  }
  return element;
}

function button(text, onClick, attributes = {}) {
  const item = el('button', { type: 'button', ...attributes }, text);
  item.addEventListener('click', onClick);
  return item;
}

function pill(text) {
  return el('span', { class: 'reference-pill' }, text);
}

function hash(values = state) {
  const params = new URLSearchParams({ view: values.view });
  if (values.view === 'agents') {
    params.set('agent', values.agent);
    if (values.mode !== 'full') params.set('mode', values.mode);
    if (values.language !== 'zh') params.set('lang', values.language);
  }
  if (values.section) params.set('section', values.section);
  return '#' + params;
}

function shareLink(section) {
  const url = new URL(location.href);
  url.hash = hash({ ...state, section });
  return url.href;
}

function update(patch) {
  Object.assign(state, patch);
  history.replaceState(null, '', hash());
}

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const agent = agents.find(item => item.key === params.get('agent')) ?? agents[0];
  const mode = agent.modes.find(item => item.id === params.get('mode')) ?? agent.modes[0];
  Object.assign(state, {
    view: tabs.some(tab => tab.dataset.tab === params.get('view')) ? params.get('view') : 'agents',
    agent: agent.key,
    mode: mode.id,
    language: languages.some(([id]) => id === params.get('lang')) ? params.get('lang') : 'zh',
    section: params.get('section') ?? '',
    query: '',
    raw: false,
  });
}

function current() {
  const agent = agents.find(item => item.key === state.agent);
  const mode = agent.modes.find(item => item.id === state.mode) ?? agent.modes[0];
  return { agent, mode, sample: mode.standard };
}

const entries = () => archive[state.view];
const searchMatches = (query, fields) => query.toLowerCase().trim().split(/\s+/).every(word =>
  fields.some(text => String(text ?? '').toLowerCase().includes(word)));

function indicate(message) {
  const status = document.querySelector(dialog.open ? '#source-status' : '#reference-toast');
  status.textContent = message;
  if (!dialog.open) {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { status.textContent = ''; }, 2500);
  }
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    indicate('已复制');
  } catch {
    indicate('复制失败，请手动选择文本。');
  }
}

function openSources(title, refs) {
  document.querySelector('#source-title').textContent = title + ' · 源码';
  document.querySelector('#source-status').textContent = '';
  const content = document.querySelector('#source-content');
  const nav = document.querySelector('#source-nav');
  const sources = [...new Set(refs)].map(ref => archive.sources[ref]).filter(Boolean);

  const sections = sources.map(source => {
    const location = source.locator ?? `${source.path}:${source.start}`;
    const range = source.start === source.end ? `L${source.start}` : `L${source.start}–${source.end}`;
    const label = source.path.split('/').at(-1) + ' · ' + range;
    const listing = el('code', { class: 'reference-listing' }, source.lines.map((line, index) =>
      el('span', { class: 'reference-code-line' }, [
        el('span', { class: 'reference-line-number', 'aria-hidden': true }, String(source.start + index)),
        el('span', {}, line),
      ])));
    const section = el('section', { class: 'reference-source' }, [
      el('div', { class: 'reference-source-head' }, [
        el('div', {}, [
          source.title && el('strong', {}, source.title),
          el('p', { class: 'reference-path' }, source.path + ' · ' + range),
        ].filter(Boolean)),
        el('div', { class: 'reference-actions' }, [
          source.github ? el('a', { class: 'text-link', href: source.github, target: '_blank', rel: 'noopener' },
            source.githubBaseline || source.changed ? 'GitHub 基线' : 'GitHub 提交') : null,
          button('复制定位', () => copy(location), { class: 'plain', 'aria-label': '复制 ' + location }),
        ]),
      ]),
      listing,
    ]);
    return { label, section };
  });
  content.replaceChildren(...sections.map(({ section }) => section));
  nav.replaceChildren(...sections.map(({ label, section }) =>
    button(label, () => section.scrollIntoView({ block: 'start' }), { class: 'plain' })));
  nav.hidden = sections.length < 2;
  dialog.showModal();
  content.scrollTop = 0;
  nav.scrollLeft = 0;
}

function jump(section) {
  if (state.raw || state.query) {
    update({ raw: false, query: '', section });
    render();
  } else {
    update({ section });
  }
  const row = document.getElementById('row-' + section);
  const disclosure = row?.querySelector('details');
  if (disclosure) {
    disclosure.open = true;
    disclosure.querySelector('summary')?.focus({ preventScroll: true });
  }
  row?.scrollIntoView({ block: 'start' });
}

function jumpLink(id, label) {
  const anchor = el('a', { href: hash({ ...state, section: id }) }, label);
  anchor.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    jump(id);
  });
  return anchor;
}

function field(label, input, extraClass = '') {
  return el('label', { class: ('field ' + extraClass).trim() }, [el('span', {}, label), input]);
}

function pickAgent(key) {
  update({ agent: key, mode: 'full', section: '', query: '', raw: false });
  render();
}

function selectField(label, options, value, onChange, extraClass = '') {
  const select = el('select', {}, options.map(({ id, title, group }) =>
    group ? el('optgroup', { label: title }, group.map(item => el('option', { value: item.id }, item.title)))
      : el('option', { value: id }, title)));
  select.value = value;
  select.addEventListener('change', () => onChange(select.value));
  return field(label, select, extraClass);
}

function drawRail() {
  if (state.view === 'agents') {
    const groups = [['Agent 档案', archive.agents], ['其他运行方式', archive.special]];
    const desktop = el('div', { class: 'reference-choices' }, groups.map(([title, group]) =>
      el('div', { class: 'reference-choice-group' }, [
        el('h2', {}, title),
        ...group.map(agent => button(agent.title, () => {
          pickAgent(agent.key);
          rail.querySelector('[aria-current="true"]')?.focus({ preventScroll: true });
        }, { class: 'reference-choice', 'aria-current': state.agent === agent.key ? 'true' : null })),
      ])));
    rail.replaceChildren(desktop, selectField('Agent 与场景', groups.map(([title, group]) => ({
      title, group: group.map(({ key, title }) => ({ id: key, title })),
    })), state.agent, key => {
      pickAgent(key);
      rail.querySelector('select')?.focus({ preventScroll: true });
    }, 'reference-mobile'));
    return;
  }
  const items = entries();
  rail.replaceChildren(
    el('div', { class: 'reference-choices reference-choice-group' }, [
      el('h2', {}, '条目目录'),
      ...items.map(item => jumpLink(item.id, item.title)),
    ]),
    selectField('跳至条目', [{ id: '', title: '选择条目' }, ...items], state.section, id => { if (id) jump(id); }, 'reference-mobile'),
  );
}

function segments(label, options, selected, onClick) {
  return el('div', { class: 'segment', role: 'group', 'aria-label': label }, options.map(([id, title]) =>
    button(title, () => onClick(id), { 'aria-pressed': selected === id, 'data-control': id })));
}

function keepControlFocus(id) {
  reader.querySelector(`[data-control="${id}"]`)?.focus({ preventScroll: true });
}

function searchField() {
  const isAgents = state.view === 'agents';
  const hint = isAgents ? '搜索提示词或译文' : '搜索名称或源码';
  const input = el('input', { type: 'search', value: state.query, placeholder: isAgents ? '例如 personal_task 或缓存边界' : '例如缓存边界', 'aria-label': hint });
  input.addEventListener('input', () => {
    if (state.raw) {
      update({ raw: false, section: '', query: input.value });
      render();
      const field = reader.querySelector('input[type=search]');
      field.focus({ preventScroll: true });
    } else {
      update({ query: input.value, section: '' });
      renderResults();
    }
  });
  return field(hint, input, 'reference-search');
}

function promptPanes(text, zh) {
  const code = (value, lang) => el('pre', { class: 'prompt-text reference-prompt-code', lang, tabindex: 0 }, value);
  if (state.language === 'zh') return code(zh, 'zh-CN');
  if (state.language === 'source') return code(text, 'en');
  return el('div', { class: 'prompt-pair' }, [
    el('figure', {}, [el('figcaption', {}, '原文'), code(text, 'en')]),
    el('figure', {}, [el('figcaption', {}, '简体中文译文'), code(zh, 'zh-CN')]),
  ]);
}

function drawAgent({ agent, mode, sample }) {
  const modeField = agent.modes.length > 1 ? selectField('提示词模式', agent.modes.map(option => ({
    id: option.id, title: option.label,
  })), mode.id, id => {
    update({ mode: id, section: '', raw: false, query: '' });
    render();
    reader.querySelector('select')?.focus({ preventScroll: true });
  }) : null;
  const langControls = segments('提示词语言', languages, state.language, id => {
    const expanded = [...reader.querySelectorAll('.reference-block:has(details[open])')].map(row => row.id);
    update({ language: id });
    render();
    for (const row of reader.querySelectorAll('.reference-block')) row.querySelector('details').open = expanded.includes(row.id);
    keepControlFocus(id);
  });
  const viewControls = segments('提示词显示方式', [['blocks', '按区块'], ['raw', '完整提示词']], state.raw ? 'raw' : 'blocks', id => {
    update({ raw: id === 'raw', query: '', section: '' });
    render();
    keepControlFocus(id);
  });
  const toggleAll = button('展开全部', () => {
    const rows = [...reader.querySelectorAll('.reference-block details')];
    const expand = rows.some(row => !row.open);
    for (const row of rows) row.open = expand;
    toggleAll.textContent = expand ? '收起全部' : '展开全部';
  }, { class: 'plain' });

  reader.replaceChildren(
    el('header', { class: 'reference-intro' }, [
      el('div', { class: 'reference-tags' }, [pill(agent.kind), pill(sample.wire)]),
      el('h2', {}, agent.title),
      el('p', {}, agent.description),
      el('p', { class: 'reference-note' }, sample.description ?? '由仓库构建器生成的标准样例，模型、工作区及工具使用示例条件。'),
      agent.key === 'personal' ? el('p', { class: 'reference-note' }, 'Ada 的自定义指令已包含默认 SOUL.md 的共通人格。编辑后的 SOUL.md 仍可作为档案上下文注入。') : null,
    ]),
    el('div', { class: 'reference-tools' }, [
      modeField, searchField(), state.raw ? null : el('div', { id: 'reference-jump-control' }),
    ]),
    el('div', { class: 'reference-tools reference-command-bar' }, [
      langControls, viewControls,
      el('div', { class: 'reference-actions' }, [
        state.raw ? null : toggleAll,
        state.language === 'source' ? null : button('复制中文', () => copy(sample.rawZh), { class: 'plain' }),
        button('复制原文', () => copy(sample.raw), { class: 'plain' }),
      ]),
    ]),
    el('div', { id: 'reference-results', class: 'reference-results' }),
  );
}

function drawIndex() {
  const isFlow = state.view === 'flow';
  reader.replaceChildren(
    el('header', { class: 'reference-intro' }, [
      el('h2', {}, isFlow ? '组装与注入' : '独立模型调用'),
      el('p', {}, isFlow ? '从会话选定 Agent，到注入档案和运行数据，再到发送给 Provider。' : '查看后台、辅助和设备场景的模型指令及其实际输入路径。'),
    ]),
    el('div', { class: 'reference-tools' }, searchField()),
    el('div', { id: 'reference-results', class: 'reference-results' }),
  );
}

function openButton(title, refs) {
  return refs.length ? button('查看源码', () => openSources(title, refs), {
    class: 'plain reference-source-button', 'aria-label': '查看 ' + title + ' 的源码',
  }) : null;
}

function drawBlocks(target, sample) {
  if (state.raw) {
    target.append(promptPanes(sample.raw, sample.rawZh));
    return;
  }
  const visible = sample.blocks.filter(block => {
    const meta = archive.meta[block.id];
    const paths = [...block.refs, ...meta.refs].map(ref => archive.sources[ref]?.path);
    return searchMatches(state.query, [meta.title, meta.note, block.text, block.zh, ...paths]);
  });
  const jumpControl = reader.querySelector('#reference-jump-control');
  jumpControl.replaceChildren();
  if (visible.length) {
    jumpControl.append(selectField('跳至区块', [{ id: '', title: '选择区块' }, ...visible.map(block => ({
      id: block.id, title: archive.meta[block.id].title,
    }))], visible.some(block => block.id === state.section) ? state.section : '', id => { if (id) jump(id); }));
  }
  let lastStage;
  for (const block of visible) {
    if (block.stage !== lastStage) {
      target.append(el('h3', { class: 'reference-stage', 'data-stage': block.stage }, block.stage));
      lastStage = block.stage;
    }
    const meta = archive.meta[block.id];
    const details = el('details', {}, [
      el('summary', {}, meta.title),
      el('div', { class: 'reference-block-body' }, [
        el('p', {}, meta.note),
        promptPanes(block.text, block.zh),
        button('复制区块链接', () => copy(shareLink(block.id)), { class: 'plain' }),
      ]),
    ]);
    details.open = state.section === block.id || (!state.section && ['router-contract', 'subagent', 'omni'].includes(block.id));
    target.append(el('article', { class: 'reference-block', id: 'row-' + block.id }, [
      details, openButton(meta.title, [...block.refs, ...meta.refs]),
    ]));
  }
  showCount(target, visible.length);
}

function drawIndexResults(target) {
  const visible = entries().filter(item => {
    const sources = item.refs.map(ref => archive.sources[ref]).filter(Boolean);
    return searchMatches(state.query, [item.title, item.note, item.stage, ...sources.flatMap(source => [source.path, ...source.lines])]);
  });
  for (const item of visible) {
    target.append(el('article', { class: 'reference-index-card', id: 'row-' + item.id }, [
      el('div', {}, [pill(item.stage), el('h3', {}, item.title), el('p', {}, item.note)]),
      openButton(item.title, item.refs),
    ]));
  }
  showCount(target, visible.length);
}

function showCount(target, count) {
  if (state.query || !count) target.prepend(el('p', { class: 'reference-result-count', role: 'status' },
    count ? `${count} 个匹配条目` : '没有匹配的条目。'));
}

function renderResults() {
  const target = document.querySelector('#reference-results');
  target.replaceChildren();
  if (state.view === 'agents') drawBlocks(target, current().sample);
  else drawIndexResults(target);
}

function render() {
  for (const tab of tabs) {
    const selected = tab.dataset.tab === state.view;
    tab.setAttribute('aria-selected', selected);
    tab.tabIndex = selected ? 0 : -1;
  }
  panel.setAttribute('aria-labelledby', 'tab-' + state.view);
  drawRail();
  if (state.view === 'agents') drawAgent(current());
  else drawIndex();
  renderResults();
}

function navigateFromHash() {
  readHash();
  render();
  if (state.section) requestAnimationFrame(() => document.getElementById('row-' + state.section)?.scrollIntoView());
}

try {
  const response = await fetch(new URL('../data/prompt-archive.json', import.meta.url));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  archive = await response.json();
  agents = [...archive.agents, ...archive.special];
  const sampleCount = agents.reduce((count, agent) => count + agent.modes.length, 0);
  document.querySelector('#archive-snapshot').append(
    el('p', { class: 'eyebrow' }, '历史归档'),
    el('p', { class: 'reference-stat' }, [
      el('strong', {}, String(sampleCount)), ' 个双语样本 · ',
      el('strong', {}, String(Object.keys(archive.sources).length)), ' 处源码摘录',
    ]),
    el('p', {}, [
      el('time', { datetime: archive.date }, archive.date), ' · ', el('code', {}, archive.revision.slice(0, 9)),
      archive.workingTree ? ' · 历史工作区' : null,
    ]),
  );
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      update({ view: tab.dataset.tab, section: '', query: '', raw: false });
      render();
    });
    tab.addEventListener('keydown', event => {
      const index = tabs.indexOf(tab);
      const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!offset && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const target = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + offset + tabs.length) % tabs.length];
      target.click();
      target.focus();
    });
  }
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  window.addEventListener('hashchange', () => { if (location.hash !== '#main') navigateFromHash(); });
  navigateFromHash();
} catch {
  reader.replaceChildren(el('p', { role: 'alert' }, '无法加载双语图谱。请刷新页面重试。'));
}
