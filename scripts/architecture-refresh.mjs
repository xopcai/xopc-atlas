import { escape, sourceDetails } from './course/views.mjs';

export const snapshotLabel = runtime => runtime.localPreview
  ? `本地源码预览 <code>${runtime.revision.slice(0, 9)}</code>`
  : `公开源码 <a href="${runtime.repository}/commit/${runtime.revision}"><code>${runtime.revision.slice(0, 9)}</code></a>`;

const branchRows = [
  ['调用在当前对话完成', '读取一份短笔记或解释本轮信息。工具与授权由宿主提供，Ada 看到的能力随会话变化。', 'toolAssembly'],
  ['交给后台任务', '编译或生成多文件交付物。提交后会话可以继续，任务的进度和结果有独立记录。', 'taskTool'],
  ['查看已有结果', '使用已有任务或结果 ID 查询上一次交付。若用户补充要求，沿原任务继续处理。', 'personalResult'],
];

const source = (runtime, title, key) => sourceDetails(title, runtime.sources[key]);
const code = value => `<pre class="course-code"><code>${escape(value)}</code></pre>`;

export function renderPersonalAgent(runtime) {
  const ada = runtime.variants.find(sample => sample.id === 'ada');
  const unified = runtime.personalAgent?.mode === 'unified';
  const directRouting = Boolean(runtime.personalAgent?.routing);
  const delegationTool = ada.prompt.includes('`delegate_task(') ? 'delegate_task' : 'personal_task';
  const keyBlocks = ada.blocks.filter(block => (unified ? ['个人助理'] : ['自定义指令', '个人协调']).includes(block.label));
  const context = ada.blocks.find(block => block.label === '个人会话动态快照');
  const currentVariants = runtime.variants.filter(sample => sample.id.startsWith('ada'));
  const variantLinks = currentVariants.map(sample => `<a class="text-link" href="?agent=${sample.id}#prompt-explorer">${escape(sample.title)}</a>`).join(' ');
  const sources = [
    ['会话身份', 'personalIdentity'], ['角色注入', 'ada'], ['会话工具策略', 'executionPolicy'], ['工具装配', 'toolAssembly'],
  ];
  return `<section id="current-ada" class="section">
    <div class="section-head"><p class="eyebrow">Personal Agent · 当前样本</p><h2>Ada 的系统指令与执行入口</h2>
    <p>${snapshotLabel(runtime)} · 固定合成会话</p></div>
    <p>${unified ? '个人会话使用标准 Agent 的构建器和工具装配。Personal Assistant 区块补充个人对话行为、任务交接和结果回执规则。会话策略保留个人会话专属工具。' : '当前版本由个人会话身份选中 Ada 的协调规则。构建器将当前可用能力及个人指令组装在稳定前缀中，然后附加会话、项目和语言等运行时信息。'}</p>
    ${directRouting ? `<p>新版提示词让 Ada 把能在 0–2 次快速工具调用内完成的请求留在当前会话，并通过 <code>${delegationTool}</code> 异步提交慢任务、多步工作或专家领域的请求。前台和后台共用回复风格规则，状态表述根据提交、执行和交付回执确定。 <a href="./architecture-latest.html#personal-routing">查看专家选择与宿主分配</a></p>` : ''}
    ${unified ? `<p>本快照中的专属工具 ${runtime.personalAgent.exclusiveTools.map(name => `<code>${escape(name)}</code>`).join(' · ')}</p>` : ''}
    <div class="three-grid snapshot-branches">${branchRows.map(([title, description, key]) =>
      `<article class="paper"><h3>${title}</h3><p>${description}</p><a class="source-link" href="${runtime.sources[key].url}">对应源码</a></article>`).join('')}</div>
    ${keyBlocks.map(block => `<details class="course-evidence"${block.label === '自定义指令' ? '' : ' open'}><summary>${escape(block.label)} · 中英对照</summary>
      <div class="prompt-pair"><div><strong>中文</strong>${code(block.zh)}</div><div lang="en"><strong>Original</strong>${code(block.text)}</div></div>
      <div class="source-strip">${block.sources.map(ref => `<a class="source-link" href="${ref.url}">${escape(ref.path)}</a>`).join('')}</div>
    </details>`).join('')}
    ${context ? `<details class="course-evidence"><summary>个人会话动态快照 · Specialists</summary><div>
      <p>这组数据来自实际快照构建器与合成 Agent 目录，在缓存边界之后进入请求。</p>
      <div class="prompt-pair"><div><strong>中文</strong>${code(context.zh)}</div><div lang="en"><strong>Original</strong>${code(context.text)}</div></div>
      <div class="source-strip"><a class="source-link" href="${runtime.sources.personalContext.url}">查看快照生成源码</a>
      <a class="source-link" href="${runtime.sources.personalContextInjection.url}">查看会话注入源码</a></div></div></details>` : ''}
    ${sources.map(([title, key]) => source(runtime, title, key)).join('')}
    ${unified && runtime.sources.personalMigration ? `<p>升级时，迁移会移除已有个人 Agent 保存的工具白名单、Skill 覆盖和档案 instructions 字段。生成样本可以用来检查升级后的实际组装结果。</p>${source(runtime, '已有个人 Agent 的升级迁移', 'personalMigration')}` : ''}
    ${directRouting ? source(runtime, '前台与后台共用的回复风格', 'personalReplyStyle') : ''}
    <nav class="chapter-links" aria-label="当前 Ada 样本">${variantLinks}</nav>
  </section>`;
}

export function renderPromptFallback(runtime) {
  if (!runtime.localPreview) return '<p role="status">正在加载提示词样本…</p>';
  return runtime.variants.map(sample => `<details class="course-evidence"><summary>${escape(sample.title)} · 完整指令</summary>
    <div class="prompt-pair"><div><strong>中文</strong>${code(sample.blocks.map(block => block.zh).join('\n'))}</div><div lang="en"><strong>Original</strong>${code(sample.prompt)}</div></div>
    <div class="source-strip">${[...new Map(sample.blocks.flatMap(block => block.sources).map(ref => [ref.path, ref])).values()].map(ref =>
      `<a class="source-link" href="${ref.url}">${escape(ref.path)}</a>`).join('')}</div></details>`).join('');
}

const architectureTopics = [
  {
    id: 'catalog', title: 'Agent Store 与本地目录', flow: ['目录包', '校验蓝图与权限', '本地 Agent 目录', '会话选用'],
    detail: 'Store 负责发现、预览、安装与更新。安装路径校验蓝图，约束工具策略，并在本地保存目录来源。会话执行沿用 Agent 的本地配置和选定模型。',
    sources: [['包校验与安装协调', 'agentStore'], ['配置如何解析', 'agentConfig']],
  },
  {
    id: 'calendar', title: '日历与自动化分开建模', flow: ['日历事件输入', 'CalendarService', '事件与重复规则', 'Web 与 Agent 读写'],
    detail: '日历保存用户的事件与时间规则，支持按范围查询和带来源键的导入去重。自动化另有触发器、运行记录和结果交付；可从各自回执核对状态。',
    sources: [['日历服务', 'calendarRuntime'], ['事件协议', 'calendarContract'], ['自动化调度', 'automationDispatcher']],
  },
  {
    id: 'project-context', title: '项目上下文与会话归属', flow: ['项目资料或会话', '保存引用或移动会话', '项目上下文', '本轮 Agent 请求'],
    detail: '项目有独立的上下文条目与来源引用。会话移动更新项目归属并保留原会话身份。请求执行时再解析当前项目及材料。',
    sources: [['项目资料仓储', 'projectContextItems'], ['会话归属变更', 'projectSessionBind'], ['会话持久化', 'conversationStore']],
  },
  {
    id: 'browser-tab', title: '桌面嵌入浏览器', flow: ['桌面标签页', '会话绑定的执行目标', '共享浏览器协议', '返回工具事件'],
    detail: 'Electron 的嵌入标签页可作为显式执行目标。Gateway 通过嵌入式浏览器运行时分派操作，结果走已有工具通道；目标与当前会话的绑定在宿主校验。',
    sources: [['嵌入运行时', 'embeddedBrowser'], ['共享协议', 'embeddedBrowserContract']],
  },
];

export function renderArchitectureRefresh(runtime) {
  const routing = runtime.personalAgent?.routing;
  const topics = routing ? [{
    id: 'personal-routing', title: 'Personal Agent 专家路由与交付',
    flow: ['读取本轮 Specialists', '提交目标与执行者建议', '宿主校验并确定分配', 'Worker 执行并交付'],
    detail: 'Ada 可以直接推荐快照里匹配的专家，用户点名时沿用该选择。宿主核对模型、工具、输入输出与必需 Skill，分配阶段以零次额外模型调用确定执行者。通用任务可由 main 承接，候选均不合格时记录受阻原因。',
    sources: [['动态候选目录', 'personalContext'], ['任务提交与 follow_up', 'taskTool'], ['宿主的确定性选择', 'routingSelection'],
      ...(runtime.sources.taskRouterMigration ? [['旧路由 Agent 的升级迁移', 'taskRouterMigration']] : []),
      ['回复风格复用', 'personalReplyStyle'], ['后台报告打包与复用', 'personalReplyResult']],
  }, ...architectureTopics] : architectureTopics;
  const caseLabels = { suggested: 'Ada 建议专家或用户点名', domain: '按任务领域匹配', general: '分配通用工作', blocked: '指定专家未通过资格检查' };
  return `<p class="course-origin">${snapshotLabel(runtime)}</p>
  <nav class="chapter-links" aria-label="架构变更索引">${topics.map(({ id, title }) => `<a href="#${id}">${title}</a>`).join('')}</nav>
  ${topics.map(({ id, title, flow, detail, sources }) => `<section id="${id}" class="section">
    <div class="section-head"><h2>${title}</h2><p>${detail}</p></div>
    <ol class="snapshot-flow">${flow.map(step => `<li>${step}</li>`).join('')}</ol>
    ${id === 'personal-routing' ? `<p>以下结果来自同版本的宿主选择函数，输入使用合成候选和已完成的资格筛选。</p>
      <ul>${routing.map(item => `<li><strong>${caseLabels[item.id]}</strong> · ${item.agentId ? `<code>${escape(item.agentId)}</code> · ${escape(item.reason)}` : '没有可分配的候选'}</li>`).join('')}</ul>
      <p><a class="text-link" href="./personal-report.html#current-report">继续看后台报告怎样打包</a></p>` : ''}
    ${id === 'calendar' ? '<p><a class="text-link" href="./calendar.html">继续看重复日程和单次改期</a></p>' : ''}
    ${sources.map(([name, key]) => source(runtime, name, key)).join('')}
  </section>`).join('')}`;
}

export function renderCurrentReport(runtime) {
  const report = runtime.personalAgent?.report;
  if (!report) return '';
  return `<section id="current-report" class="section paper">
    <h2>当前版本的报告打包条件</h2><p class="course-origin">${snapshotLabel(runtime)}</p>
    <p>普通正文超过 <strong>${report.inlineLimit}</strong> 字符进入长报告流程。带表格或至少两个二至六级标题的报告，超过 <strong>${report.structuredLimit}</strong> 字符即可进入。两个边界均已用宿主判断函数验证。下方流程与回执对应课程核验版本。</p>
    ${source(runtime, '当前报告判断与交付路径', 'personalReplyResult')}
  </section>`;
}
