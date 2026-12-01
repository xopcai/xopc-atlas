const lab = document.querySelector('#model-turn-lab, #skill-loading-lab, #tool-calling-lab');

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

function toolCalling({ toolCalling: example }) {
  const variants = [
    ['组装与首轮声明', { eligible: example.eligible, firstRequest: example.offered.first },
      'read_file 首轮可用。data_batch 已通过会话筛选，首轮请求里还没有它的定义。'],
    ['搜索后激活', { search: example.search, before: example.offered.first, after: example.offered.afterSearch },
      '执行实际 tool_search 后，下一次 Provider 请求增加了 data_batch。'],
    ['正常调用与回执', { call: example.call, events: example.events, nextRequest: example.toolResult, transcript: example.transcript, answer: example.answer },
      '同一个调用 ID 串起工具执行、会话记录和下一次请求。Responses API 使用 call_id 关联回执。'],
    ['参数校验失败', example.rejected,
      '重跑时只允许 read_file。脚本省略必填的 path，运行时返回校验错误和 isError 标记。'],
  ];
  const comparison = element('details', '', { class: 'lab course-tool-compare' });
  const columns = element('div', '', { class: 'course-io' });
  for (const [label, names] of [['首轮请求', example.offered.first], ['发现后的请求', example.offered.afterSearch]]) {
    const column = element('div', '');
    const list = element('ul', '');
    for (const name of names) {
      const added = !example.offered.first.includes(name);
      list.append(element('li', added ? `${name} · 新增` : name, added ? { class: 'course-tool-added' } : {}));
    }
    column.append(element('strong', label), list);
    columns.append(column);
  }
  comparison.append(element('summary', '并排比较工具声明'), columns);
  lab.replaceChildren(
    element('h3', '查看同一回合的工具声明与结果'),
    element('p', '脚本提供模型响应，xopc 执行真实的工具加载与调用。下面是本地生成的请求、事件和结果摘录。'),
    ...interactiveExamples('tool-calling-view', 'Tool 调用视图', variants),
    comparison,
    disclosure('展开 read_file 的 Provider 请求定义', example.readDefinition),
  );
}

if (lab) {
  try {
    const path = lab.id === 'model-turn-lab' ? '../data/runtime.json' : `../data/course/${lab.id.replace('-lab', '')}.json`;
    const response = await fetch(new URL(path, import.meta.url));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const render = { 'model-turn-lab': modelTurn, 'skill-loading-lab': skillLoading, 'tool-calling-lab': toolCalling };
    render[lab.id](data);
  } catch {
    lab.append(element('p', '无法加载交互实验，请刷新页面重试。', { role: 'status' }));
  }
}
