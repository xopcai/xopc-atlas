function node(tag, text, attrs = {}) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  return element;
}

for (const group of document.querySelectorAll('[data-switcher]')) {
  const buttons = [...group.querySelectorAll('[data-switch]')];
  const panels = [...group.querySelectorAll('[data-panel]')];
  const deep = group.hasAttribute('data-deep-steps');
  const initial = buttons.find(button => button.getAttribute('aria-pressed') === 'true') ?? buttons[0];
  const menu = group.querySelector('.handbook-step-menu');
  const activate = (value) => {
    for (const button of buttons) button.setAttribute('aria-pressed', button.dataset.switch === value);
    for (const panel of panels) panel.hidden = panel.dataset.panel !== value;
    if (menu) {
      const index = panels.findIndex(panel => panel.dataset.panel === value);
      menu.querySelector('summary').textContent = `步骤 ${index + 1}/${panels.length} · ${panels[index].querySelector('h3').textContent}`;
    }
  };
  const activateFromLocation = () => {
    const target = deep && panels.find(panel => `#${panel.id}` === location.hash);
    activate(target ? target.dataset.panel : initial.dataset.switch);
    return target;
  };
  const target = activateFromLocation();
  if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'nearest' }));
  if (deep) window.addEventListener('hashchange', () => {
    const panel = activateFromLocation();
    if (panel?.getBoundingClientRect().top < 90) panel.scrollIntoView({ block: 'start' });
  });
  for (const button of buttons) button.addEventListener('click', () => {
    activate(button.dataset.switch);
    const target = panels.find(panel => panel.dataset.panel === button.dataset.switch);
    if (deep && `#${target.id}` !== location.hash) history.pushState(null, '', `#${target.id}`);
    if (menu && matchMedia('(max-width: 720px)').matches) {
      menu.open = false;
      target.scrollIntoView({ block: 'nearest' });
      target.querySelector('h3').focus({ preventScroll: true });
    }
  });
}

function makeButtons(options, selected, onChange, title) {
  const wrap = node('div', '', { class: 'segment', 'aria-label': title, role: 'group' });
  for (const [value, title] of options) {
    const btn = node('button', title, { type: 'button', 'aria-pressed': value === selected });
    btn.addEventListener('click', () => {
      for (const child of wrap.children) child.setAttribute('aria-pressed', child === btn);
      onChange(value);
    });
    wrap.append(btn);
  }
  return wrap;
}

const codePane = (title, text, lang) => {
  const figure = node('figure');
  figure.append(node('figcaption', title), node('pre', text, { class: 'prompt-text', ...(lang ? { lang } : {}) }));
  return figure;
};

function renderExplorer(target, data) {
  const query = new URLSearchParams(location.search);
  const pick = node('select', '', { id: 'agent-sample' });
  for (const sample of data.variants) pick.append(node('option', sample.title, { value: sample.id }));
  pick.value = data.variants.some(item => item.id === query.get('agent')) ? query.get('agent') : 'ada';
  const agentLabel = node('label', 'Agent 与场景', { class: 'field', for: 'agent-sample' });
  agentLabel.append(pick);
  const search = node('input', '', { type: 'search', id: 'prompt-search', placeholder: '例如 personal_task' });
  const searchLabel = node('label', '筛选区块', { class: 'field', for: 'prompt-search' });
  searchLabel.append(search);
  let language = ['source', 'zh', 'both'].includes(query.get('lang')) ? query.get('lang') : 'both';
  let full = false;
  const languagePicker = makeButtons([['both', '中英对照'], ['zh', '中文'], ['source', '原文']], language, (value) => {
    language = value;
    updateQuery();
    draw();
  }, '提示词语言');
  const raw = node('button', '完整指令', { type: 'button', class: 'plain', 'aria-pressed': 'false' });
  const copy = node('button', '复制原文', { type: 'button', class: 'plain' });
  const status = node('span', '', { role: 'status' });
  const controls = node('div', '', { class: 'explorer-controls' });
  const metadata = node('div', '', { class: 'prompt-meta' });
  const results = node('div');
  controls.append(agentLabel, searchLabel, languagePicker, raw, copy, status);
  target.replaceChildren(controls, metadata, results);
  const selected = () => data.variants.find(item => item.id === pick.value);
  function updateQuery() {
    const target = new URL(location.href);
    target.searchParams.set('agent', pick.value);
    target.searchParams.set('lang', language);
    history.replaceState(history.state, '', target);
  }
  function panes(text, translation) {
    const wrap = node('div', '', { class: language === 'both' ? 'prompt-pair' : '' });
    if (language !== 'source') wrap.append(codePane('中文（新增文字保留原文）', translation, 'zh-CN'));
    if (language !== 'zh') wrap.append(codePane('原文', text, 'en'));
    return wrap;
  }
  function draw() {
    const sample = selected();
    metadata.textContent = `${sample.kind} · ${sample.chars.toLocaleString('zh-CN')} 字符 · ${sample.blocks.length} 个区块`;
    results.replaceChildren();
    if (full) {
      results.append(panes(sample.prompt, sample.blocks.map(block => block.zh).join('\n')));
      return;
    }
    const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const matching = sample.blocks.filter(block => words.every(word => [block.label, block.text, block.zh, ...block.sources.map(source => source.path)].some(field => field.toLowerCase().includes(word))));
    if (!matching.length) results.append(node('p', '没有匹配的区块。', { role: 'status' }));
    for (const block of matching) {
      const entry = node('details', '', { class: 'prompt-block' });
      if (words.length || block.label === '自定义指令') entry.open = true;
      const heading = node('summary');
      const stage = { stable: '稳定前缀', boundary: '边界', dynamic: '动态后缀' }[block.phase];
      heading.append(node('span', block.label), node('small', stage));
      entry.append(heading, panes(block.text, block.zh));
      if (block.sources.length) {
        const refs = node('div', '', { class: 'source-strip' });
        for (const source of block.sources) refs.append(node('a', source.path, { class: 'source-link', href: source.url }));
        entry.append(refs);
      }
      results.append(entry);
    }
  }
  pick.addEventListener('change', () => { updateQuery(); draw(); });
  search.addEventListener('input', () => {
    full = false;
    raw.setAttribute('aria-pressed', 'false');
    draw();
  });
  raw.addEventListener('click', () => {
    full = !full;
    raw.setAttribute('aria-pressed', full);
    draw();
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(selected().prompt);
      status.textContent = '已复制';
    } catch {
      full = true;
      raw.setAttribute('aria-pressed', 'true');
      draw();
      status.textContent = '可在完整指令中选取文字';
    }
  });
  draw();
}

function renderCache(target, { cache }) {
  const output = node('div', '', { 'aria-live': 'polite' });
  const draw = (value) => {
    const feb = value === 'feb';
    output.replaceChildren();
    const paired = node('div', '', { class: 'prompt-pair' });
    paired.append(codePane(`稳定前缀 · ${cache.stableChars.toLocaleString('zh-CN')} 字符`, `SHA-256\n${cache.stablePrefixSha256}`),
      codePane('动态后缀 · SHA-256', `${feb ? cache.dynamicAfterSha256 : cache.dynamicBeforeSha256}\n\n${feb ? cache.dynamicAfter : cache.dynamicBefore}`));
    output.append(paired);
  };
  const details = node('details', '', { class: 'lab' });
  details.append(node('summary', '展开实际稳定前缀'), node('pre', cache.stablePrefix, { class: 'prompt-text', lang: 'en' }));
  target.replaceChildren(makeButtons([['jan', '样本 A · January'], ['feb', '样本 B · February']], 'jan', draw, '活跃项目'), output, details);
  draw('jan');
}

function renderUpdates(target, data) {
  const link = data.localPreview
    ? node('code', data.revision.slice(0, 9))
    : node('a', data.revision.slice(0, 9), { href: `${data.repository}/commit/${data.revision}` });
  const commit = node('p', data.localPreview ? 'xopc 本地提交 ' : 'xopc 提交 ');
  commit.append(link, document.createTextNode(` · ${data.date} · ${data.variants.length} 个运行时样本`));
  const summary = node('p', data.delta.from ? `对比上一个版本 ${data.delta.from.slice(0, 9)}` : '首次记录当前版本。');
  target.replaceChildren(node('h2', '当前快照'), commit, summary);
  const list = node('ul', '', { class: 'update-list' });
  for (const changed of data.delta.variants) {
    const title = data.variants.find(item => item.id === changed.id)?.title ?? changed.id;
    list.append(node('li', `${title} · ${changed.previousChars === null ? '新增' : `${changed.previousChars.toLocaleString('zh-CN')} →`} ${changed.chars.toLocaleString('zh-CN')} 字符`));
  }
  for (const removed of data.delta.removed) list.append(node('li', `${removed} · 已移除`));
  if (list.children.length) target.append(list);
  else target.append(node('p', '提示词样本内容一致。'));
}

const explorer = document.querySelector('#prompt-explorer');
const cache = document.querySelector('#cache-lab');
const updates = document.querySelector('#update-summary');
const target = explorer ?? cache ?? updates;
if (target) {
  try {
    const response = await fetch(new URL('../data/runtime.json', import.meta.url));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (explorer) renderExplorer(explorer, data);
    if (cache) renderCache(cache, data);
    if (updates) renderUpdates(updates, data);
  } catch {
    target.replaceChildren(node('p', '无法加载源码快照。请刷新页面重试。', { role: 'alert' }));
  }
}
