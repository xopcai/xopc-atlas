const lab = document.querySelector('#model-turn-lab, #skill-loading-lab');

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

function interactiveExamples(id, label, examples) {
  const controls = element('div', '', { class: 'segment', role: 'group', 'aria-label': label });
  const note = element('p', '', { class: 'handbook-version', role: 'status' });
  const panel = element('div', '', { id: id });
  const buttons = examples.map(([label, value, explanation], index) => {
    const button = element('button', label, { type: 'button', 'aria-pressed': index === 0, 'aria-controls': id });
    button.addEventListener('click', () => {
      for (const item of buttons) item.setAttribute('aria-pressed', item === button);
      note.textContent = explanation;
      panel.replaceChildren(preview(value));
    });
    return button;
  });
  controls.append(...buttons);
  buttons[0].click();
  return [controls, note, panel];
}

function modelTurn(data) {
  const { rows, first, continued, tool } = data.modelTurn;
  const prompt = data.variants.find(sample => sample.id === 'ada');
  const examples = [
    ['持久化记录', rows, '包含用户消息、审计条目、调用和工具回执。'],
    ['首轮模型历史', first, '首轮只包含需要传给模型的用户消息。'],
    ['带工具结果续接', continued, '保留 read_file 的请求与回执。过滤审计条目和未完成的 list_dir 调用。'],
  ];
  lab.replaceChildren(
    element('h3', '查看合成输入的实际投影'),
    element('p', '使用 xopc 的会话投影函数和隔离样例生成。视图展示 Provider 编码前的历史；系统指令和工具定义来自同一源码版本。'),
    ...interactiveExamples('model-turn-view', '模型历史视图', examples),
    disclosure('展开完整 System Prompt', prompt.prompt),
    disclosure('展开 read_file 工具定义', tool),
  );
}

function skillLoading({ skillLoading: example }) {
  const variants = [
    ['来源与项目权限', { skill: example.skill, untrusted: example.untrusted, trusted: example.trusted },
      '同名 Skill 先合并。项目获得信任后，兼容目录中的项目版本优先。'],
    ['System Prompt 目录', example.catalog,
      '这里是实际注入稳定前缀的目录。正文仍留在 Skill 文件中。'],
    ['缺少 read_file', { missingTool: example.missingTool, inCatalog: false, skillViewError: example.denial },
      '已发现的项目版需要 read_file。本轮缺少此工具时，目录省略它，skill_view 返回明确的拒绝。'],
    ['按需读取正文', example.markdown,
      '本轮可用工具满足条件，实际 skill_view 调用读取 SKILL.md。'],
  ];
  lab.replaceChildren(
    element('h3', '查看加载器的实际结果'),
    element('p', '用隔离目录构造两个同名 Skill，再调用 xopc 的 SkillManager、SystemPromptBuilder 和 skill_view。'),
    ...interactiveExamples('skill-loading-view', 'Skill 加载视图', variants),
  );
}

if (lab) {
  try {
    const response = await fetch(new URL('../data/runtime.json', import.meta.url));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (lab.id === 'skill-loading-lab') skillLoading(data);
    else modelTurn(data);
  } catch {
    lab.replaceChildren(element('p', '无法加载实验样例，请刷新页面重试。', { role: 'alert' }));
  }
}
