(() => {
  const { agents, sources } = JSON.parse(document.querySelector('#compare-data').textContent);
  if (agents.length < 2) {
    document.querySelector('[data-compare-unavailable]').hidden = false;
    return;
  }
  const root = document.querySelector('[data-agent-comparison]');
  const leftSelect = root.querySelector('[name="left"]');
  const rightSelect = root.querySelector('[name="right"]');
  const language = root.querySelector('[data-compare-language]');
  const differencesOnly = root.querySelector('[data-differences-only]');
  const search = root.querySelector('[data-compare-tool-search]');
  const promptRows = root.querySelector('[data-prompt-rows]');
  const toolRows = root.querySelector('[data-tool-rows]');
  const promptCount = root.querySelector('[data-prompt-count]');
  const toolCount = root.querySelector('[data-tool-count]');
  const phases = { stable: '稳定前缀', boundary: '缓存边界', dynamic: '动态后缀' };
  const exposure = { first: '首轮可见', deferred: '按需发现', registered: '其他已注册' };
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  const byId = new Map(agents.map(agent => [agent.id, agent]));
  const query = new URLSearchParams(location.search);
  leftSelect.value = (byId.get(query.get('left')) ?? byId.get('ada') ?? agents[0]).id;
  rightSelect.value = (byId.get(query.get('right')) ?? byId.get('coder') ?? agents[1]).id;
  if (leftSelect.value === rightSelect.value) rightSelect.value = agents.find(agent => agent.id !== leftSelect.value).id;

  // Occurrence keeps repeated headings distinct within a cache phase.
  function indexBlocks(blocks) {
    const occurrences = new Map();
    return new Map(blocks.map((block, index) => {
      const base = JSON.stringify([block.phase, block.label]);
      const occurrence = (occurrences.get(base) ?? 0) + 1;
      occurrences.set(base, occurrence);
      return [`${base}:${occurrence}`, { ...block, index }];
    }));
  }

  function alignBlocks(left, right) {
    const lhs = indexBlocks(left.blocks);
    const rhs = indexBlocks(right.blocks);
    const order = [...lhs.keys()];
    let before = order.length;
    // Insert right-only rows before their next matching neighbour.
    for (const key of [...rhs.keys()].reverse()) {
      const index = order.indexOf(key);
      if (index === -1) order.splice(before, 0, key);
      else before = index;
    }
    return order.map(key => {
      const l = lhs.get(key);
      const r = rhs.get(key);
      const state = !l ? 'right' : !r ? 'left' : l.text === r.text ? 'same' : 'changed';
      return { l, r, state, block: l ?? r };
    });
  }

  function sourceLink(ref, label) {
    return `<a class="source-link" href="${escape(ref.url)}" title="${escape(ref.path)}:${ref.line ?? 1}">${escape(label)}</a>`;
  }

  function promptSide(agent, block) {
    return `<div class="compare-side"><h4>${escape(agent.title)} <code>${escape(agent.id)}</code></h4>
      ${block ? `<pre><code>${escape(block[language.value])}</code></pre><div class="agent-tool-refs">
        <a href="./agent-${escape(agent.id)}.html#prompt-${escape(agent.id)}-${block.index + 1}">区块详情</a>
        ${block.sources.map(ref => sourceLink(ref, ref.path)).join('')}</div>`
        : '<p class="compare-muted">此 Agent 没有这个区块。</p>'}</div>`;
  }

  function renderPrompts(left, right) {
    const aligned = alignBlocks(left, right);
    const different = aligned.filter(row => row.state !== 'same').length;
    promptCount.textContent = `${different} 个有差异 · ${aligned.length - different} 个相同`;
    const open = new Set([...promptRows.querySelectorAll('details[open]')].map(row => row.id));
    const states = { same: '相同', changed: '内容不同', left: `仅 ${left.id}`, right: `仅 ${right.id}` };
    const visible = aligned.map((row, index) => ({ ...row, id: `compare-prompt-${index + 1}` }))
      .filter(row => !differencesOnly.checked || row.state !== 'same');
    promptRows.innerHTML = Object.entries(phases).map(([phase, label]) => {
      const rows = visible.filter(row => row.block.phase === phase);
      return rows.length ? `<div class="compare-phase"><h3>${label}</h3>${rows.map(({ id, l, r, state, block }) =>
        `<details class="compare-row" id="${id}" data-state="${state}"${open.has(id) ? ' open' : ''}>
          <summary><strong>${escape(block.label)}</strong><span class="compare-badge">${escape(states[state])}</span></summary>
          <div class="compare-columns">${promptSide(left, l)}${promptSide(right, r)}</div>
        </details>`).join('')}</div>` : '';
    }).join('') || '<p class="compare-empty">所选样本的对齐区块内容相同。</p>';
  }

  function sameSet(left = [], right = []) {
    return left.length === right.length && left.every(value => right.includes(value));
  }

  function toolSide(agent, tool) {
    return `<div class="compare-tool-side"><strong>${escape(agent.id)}</strong><span>${tool ? exposure[tool.phase] : '样本未提供'}</span>
      ${tool ? `<a href="./agent-${escape(agent.id)}.html#tool-${escape(tool.name)}">参数与说明</a>` : ''}</div>`;
  }

  function toolRow(left, right, row) {
    const { name, l, r } = row;
    const refs = Object.hasOwn(sources, name) ? sources[name] : {};
    const labels = [];
    if (l && r) {
      if (l.phase !== r.phase) labels.push('可见阶段不同');
      if (!sameSet(l.args, r.args) || !sameSet(l.required, r.required)) labels.push('参数清单不同');
    }
    return `<details class="compare-row compare-tool" id="tool-${escape(name)}" data-tool-name="${escape(name)}">
      <summary><strong><code>${escape(name)}</code></strong>${labels.map(label => `<span class="compare-badge">${label}</span>`).join('')}</summary>
      <div class="compare-tool-meta">${toolSide(left, l)}${toolSide(right, r)}</div>
      <div class="agent-tool-refs compare-tool-sources">
        ${[['definition', '工具定义'], ['assembly', '装配源码']].map(([kind, label]) => {
          const ref = refs[kind];
          return ref ? `<div>${sourceLink(ref, label)} <code>${escape(ref.path.split('/').at(-1))} · L${ref.line}</code></div>`
            : `<span>${label}链接待补</span>`;
        }).join('')}
      </div>
    </details>`;
  }

  function renderTools(left, right) {
    const lhs = new Map(left.tools.map(tool => [tool.name, tool]));
    const rhs = new Map(right.tools.map(tool => [tool.name, tool]));
    const groups = { left: [], right: [], shared: [] };
    for (const name of [...new Set([...lhs.keys(), ...rhs.keys()])].sort()) {
      const l = lhs.get(name);
      const r = rhs.get(name);
      groups[l && r ? 'shared' : l ? 'left' : 'right'].push({ name, l, r });
    }
    const sections = [
      ['left', `仅 ${left.id}`, true],
      ['right', `仅 ${right.id}`, true],
      ['shared', '共享工具', !groups.left.length && !groups.right.length],
    ];
    toolRows.innerHTML = sections.map(([key, label, open]) => `<details class="compare-tool-group" data-tool-group data-default-open="${open}"${open ? ' open' : ''}>
      <summary><strong>${escape(label)}</strong><span>${groups[key].length} 项</span></summary>
      ${groups[key].length ? groups[key].map(row => toolRow(left, right, row)).join('') : '<p class="compare-empty">本次样本中没有此类工具。</p>'}
    </details>`).join('');
    filterTools();
  }

  function filterTools() {
    const query = search.value.trim().toLowerCase();
    let total = 0;
    for (const group of toolRows.querySelectorAll('[data-tool-group]')) {
      let matches = 0;
      for (const row of group.querySelectorAll('[data-tool-name]')) {
        row.hidden = !row.dataset.toolName.toLowerCase().includes(query);
        if (!row.hidden) matches++;
      }
      group.hidden = Boolean(query) && !matches;
      group.open = Boolean(query) || group.dataset.defaultOpen === 'true';
      total += matches;
    }
    toolCount.textContent = query ? `找到 ${total} 项工具` : '';
  }

  function syncSection() {
    const hash = location.hash;
    for (const link of root.querySelectorAll('.compare-nav a')) {
      if (link.hash === (hash === '#tools' || hash.startsWith('#tool-') ? '#tools' : '#prompt')) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
    const item = document.getElementById(location.hash.slice(1));
    if (!item?.matches('[data-tool-name]')) return;
    if (item.hidden) {
      search.value = '';
      filterTools();
    }
    item.closest('[data-tool-group]').open = true;
    item.open = true;
    item.scrollIntoView();
  }

  function render(updateUrl = false) {
    const left = byId.get(leftSelect.value);
    const right = byId.get(rightSelect.value);
    for (const option of leftSelect.options) option.disabled = option.value === right.id;
    for (const option of rightSelect.options) option.disabled = option.value === left.id;
    promptRows.replaceChildren();
    renderPrompts(left, right);
    renderTools(left, right);
    if (updateUrl && location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.set('left', left.id);
      url.searchParams.set('right', right.id);
      if (url.hash.startsWith('#tool-') && !document.getElementById(url.hash.slice(1))) url.hash = 'tools';
      history.replaceState(null, '', url);
      if (url.hash.startsWith('#tool-')) syncSection();
    }
  }

  for (const select of [leftSelect, rightSelect]) select.addEventListener('change', () => render(true));
  root.querySelector('[data-swap-agents]').addEventListener('click', () => {
    [leftSelect.value, rightSelect.value] = [rightSelect.value, leftSelect.value];
    render(true);
  });
  for (const control of [language, differencesOnly]) control.addEventListener('change', () =>
    renderPrompts(byId.get(leftSelect.value), byId.get(rightSelect.value)));
  search.addEventListener('input', filterTools);
  window.addEventListener('hashchange', syncSection);
  render();
  root.hidden = false;
  syncSection();
})();
