const lab = document.querySelector('#model-turn-lab');

function element(tag, text, attributes = {}) {
  const node = document.createElement(tag);
  node.textContent = text;
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function preview(value) {
  return element('pre', typeof value === 'string' ? value : JSON.stringify(value, null, 2), {
    class: 'prompt-text', tabindex: 0,
  });
}

function disclosure(title, value) {
  const details = element('details', '', { class: 'lab' });
  details.append(element('summary', title), preview(value));
  return details;
}

function modelTurn(data) {
  const { rows, first, continued, tool } = data.modelTurn;
  const prompt = data.variants.find(sample => sample.id === 'ada');
  const controls = element('div', '', { class: 'segment', role: 'group', 'aria-label': '模型历史视图' });
  const note = element('p', '', { class: 'handbook-version', role: 'status' });
  const panel = element('div', '', { id: 'model-turn-view' });
  const examples = [
    ['持久化记录', rows, '包含用户消息、审计条目、调用和工具回执。'],
    ['首轮模型历史', first, '首轮只包含需要传给模型的用户消息。'],
    ['带工具结果续接', continued, '保留 read_file 的请求与回执。过滤审计条目和未完成的 list_dir 调用。'],
  ];
  const buttons = examples.map(([label, value, explanation], index) => {
    const button = element('button', label, { type: 'button', 'aria-pressed': index === 0, 'aria-controls': 'model-turn-view' });
    button.addEventListener('click', () => {
      for (const item of buttons) item.setAttribute('aria-pressed', item === button);
      note.textContent = explanation;
      panel.replaceChildren(preview(value));
    });
    return button;
  });
  controls.append(...buttons);
  lab.replaceChildren(
    element('h3', '查看合成输入的实际投影'),
    element('p', '使用 xopc 的会话投影函数和隔离样例生成。视图展示 Provider 编码前的历史；系统指令和工具定义来自同一源码版本。'),
    controls, note, panel,
    disclosure('展开完整 System Prompt', prompt.prompt),
    disclosure('展开 read_file 工具定义', tool),
  );
  buttons[0].click();
}

if (lab) {
  try {
    const response = await fetch(new URL('../data/runtime.json', import.meta.url));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    modelTurn(await response.json());
  } catch {
    lab.replaceChildren(element('p', '无法加载投影样例，请刷新页面重试。', { role: 'alert' }));
  }
}
