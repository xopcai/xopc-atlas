import { handbookPages } from './handbook/index.mjs';
import { salesRequest } from './course/content.mjs';
import { courseIndex, journeyPage, promptDiagram } from './course/views.mjs';
import { benchmarkPage, practicePage } from './course/practice.mjs';
import { icon } from './course/icons.mjs';
import { localAppPages } from './local-app-pages.mjs';

export const navigation = [
  ['index', '产品全景'], ['journey', '跟一条链路'], ['agents', '内置 Agent'], ['modules', '技术模块'], ['local-apps', '应用开发'], ['updates', '站点更新'],
];

const code = value => `<code>${value}</code>`;
const label = (text, source) => `<a class="source-link" href="{{${source}}}">${text}</a>`;
const more = (page, text) => `<a class="text-link" href="./${page}.html">${text}</a>`;
const header = (tag, title, text) => `<header class="chapter-head"><p class="eyebrow">${tag}</p><h1>${title}</h1><p class="lede">${text}</p></header>`;
const sectionHead = (tag, title, text = '') => `<div class="section-head"><p class="eyebrow">${tag}</p><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}</div>`;
const lab = (question, answer) => `<details class="lab"><summary><span>动手验证</span>${question}</summary><div>${answer}</div></details>`;
const clip = content => `<pre class="example"><code>${content}</code></pre>`;
const showStory = () => `<aside class="case"><div><p class="eyebrow">贯穿案例</p><p>${salesRequest}</p></div></aside>`;

const architecture = [
  { name: '入口', nodes: [
    ['clients', 'Web / 移动端', '发送消息、查看执行状态', '客户端提交内容与附件引用。聊天界面订阅 Run 输出，并用 REST 读取持久状态。', 'message', 'inputProtocol'],
    ['channels', '渠道 / CLI', '接入不同交互表面', '渠道插件把外部平台事件归一化后交给 AgentService。CLI/TUI 另有直接执行入口。', 'message', 'architecture'],
  ] },
  { name: '宿主', nodes: [
    ['gateway', 'Gateway', '认证、HTTP、实时事件', 'Gateway 负责接收请求、编排服务并发出实时事件，连接客户端与 Agent 运行时。', 'message', 'gatewayRunner'],
    ['session', 'Session Input', '排队、领取、停止', '宿主为输入分配交付状态，将输入绑定到会话，执行前依据当前控制状态领取。', 'message', 'inputCoordinator'],
  ] },
  { name: '执行', nodes: [
    ['runtime', 'Agent Runtime', '上下文、模型、工具循环', '运行时准备 System Prompt、历史与工具定义，消费模型事件并把工具回执接回对话。', 'agents', 'runTurn'],
    ['tasks', 'Tasks / Workers', '分配、执行、验收、回传', '委派创建独立任务与执行记录。Worker 返回结果后，宿主按契约检查证据，并把可交付内容写回原聊天。', 'delivery', 'runDispatcher'],
  ] },
  { name: '基础能力', nodes: [
    ['provider', '模型与缓存', '模型协议、前缀复用', 'xopc 为适配器准备前缀与负载，实际 KV 复用由提供方实现；缓存计量来自提供方响应。', 'kv-cache', 'cachePayload'],
    ['storage', 'SQLite', '会话、任务、回执', '持久记录支撑恢复、审计和界面重载。构建模型上下文时只选取该轮需要的会话内容。', 'message', 'schema'],
  ] },
  { name: '外部能力', nodes: [
    ['connector', 'Connector', '外部服务与账号', '连接层管理账号与连接状态，并在执行前核对工具所需的授权。', 'connections', 'connectorPreflight'],
    ['device', '设备能力', '跨端执行与产物回传', 'Gateway 根据已登记的能力和执行策略选择设备，产物由受管入口回到聊天或项目。', 'devices', 'deviceGuide'],
  ] },
];
const products = [
  ['chat', '聊天', '一条输入连接客户端、会话、Agent 与模型。', ['clients', 'channels', 'gateway', 'session', 'runtime', 'provider', 'storage'], './journey.html?case=conversation#input'],
  ['project', '项目', '项目材料为 Agent 提供上下文，并由存储层维持边界。', ['clients', 'gateway', 'runtime', 'provider', 'storage'], './workspace-data.html'],
  ['task', '任务', 'Ada 分配专家，Worker 执行，验收结果回到用户。', ['clients', 'gateway', 'runtime', 'tasks', 'provider', 'storage'], './journey.html#delegate'],
  ['automation', '自动化', '计划或事件触发后台运行，再进入执行与结果交付。', ['gateway', 'tasks', 'runtime', 'provider', 'storage'], './journey.html?case=automation#trigger'],
  ['connections', '连接与设备', '运行时依据会话权限和连接状态分派外部能力。', ['clients', 'channels', 'gateway', 'runtime', 'tasks', 'connector', 'device'], './journey.html?case=connections#discover'],
];
const moduleIcons = { clients: 'screen', channels: 'terminal', gateway: 'gateway', session: 'queue', runtime: 'agent', tasks: 'task', provider: 'layers', storage: 'store', connector: 'link', device: 'device' };
const map = () => `<div data-course-map>
  <fieldset class="course-products"><legend>选择产品能力</legend>${products.map(([id, name], index) => `<label><input type="radio" name="atlas-product" value="${id}"${index === 0 ? ' checked' : ''}> ${name}</label>`).join('')}</fieldset>
  ${products.map(([id, , summary, , href]) => `<p class="course-product-summary" data-product-detail="${id}">${summary}<a href="${href}">沿流程查看</a></p>`).join('')}
  <div class="atlas-map-workspace">
    <div class="map-grid" aria-label="xopc 模块导航">${architecture.map(({ name, nodes }) => `<div class="map-lane"><h3>${name}</h3>${nodes.map(([id, title, subtitle]) =>
      `<button type="button" class="map-node" data-switch="${id}" data-map-products="${products.filter(([, , , members]) => members.includes(id)).map(([key]) => key).join(' ')}" aria-controls="module-${id}" aria-pressed="${id === 'gateway'}">${icon(moduleIcons[id])}<span><strong>${title}</strong><small>${subtitle}</small></span></button>`).join('')}<div class="map-slot"></div></div>`).join('')}</div>
    <aside class="map-inspector" aria-label="模块详情">
    ${architecture.flatMap(({ nodes }) => nodes).map(([id, title, , detail, page, source]) =>
      `<section class="map-detail" id="module-${id}" data-panel="${id}"><div>${icon(moduleIcons[id])}<h3 tabindex="-1">${title}</h3><p>${detail}</p></div><div class="detail-links">${more(page, '阅读实现')}${label('查看源码', source)}</div></section>`).join('')}
    </aside>
  </div></div>`;

const stepper = (name, steps) => `<div class="stepper" data-switcher>
  <div class="step-rail" aria-label="${name}">
  ${steps.map(({ title }, index) => `<button type="button" data-switch="${index}" aria-controls="${name}-${index}" aria-pressed="${index === 0}"><span>${index + 1}</span>${title}</button>`).join('')}
  </div>
  ${steps.map(({ title, summary, input, output, sources }, index) => `<section class="step-panel" id="${name}-${index}" data-panel="${index}" ${index ? 'hidden' : ''}>
    <h3>${title}</h3><p>${summary}</p>
    <dl class="step-io"><div><dt>输入</dt><dd>${input}</dd></div><div><dt>产出</dt><dd>${output}</dd></div></dl>
    <div class="source-strip">${sources.map(([text, source]) => label(text, source)).join('')}</div>
  </section>`).join('')}
  </div>`;

const messageSteps = [
  { title: '发送', summary: 'Web Chat 将消息提交给 Gateway。新消息与正在执行时的 steer 通过同一类会话输入入口表达。',
    input: '用户文本、附件引用、会话与客户端消息标识', output: '提交到会话的输入请求', sources: [['输入协议', 'inputProtocol']] },
  { title: '入队', summary: 'SessionInputCoordinator 持久化输入。队列与控制状态共同决定它什么时候会被领取。',
    input: '已验证的会话输入', output: '持久的输入记录与接收回执', sources: [['SessionInputCoordinator', 'inputCoordinator']] },
  { title: '准备上下文', summary: 'GatewayRunner 启动一轮 Agent Run。提示词构建器根据角色、档案、工具和会话上下文生成 System Prompt；会话层投影可用于模型的历史。',
    input: '选定 Agent、当前输入、档案与历史', output: '系统指令、模型历史、当前消息及工具定义', sources: [['GatewayAgentRunner', 'gatewayRunner'], ['SystemPromptBuilder', 'composition'], ['模型历史投影', 'transcript']] },
  { title: '调用模型与工具', summary: '模型可以流式回复，也可以返回工具请求。执行工具后，回执会作为后续模型上下文的一部分。',
    input: '模型请求负载与已注册工具', output: '文本、工具调用及工具结果', sources: [['嵌入式执行', 'runTurn'], ['模型请求准备', 'providerRequest']] },
  { title: '回流与持久化', summary: '实时频道传播 Run 事件。持久记录负责刷新、重连和历史展示。任务若被委派，可在初次回复完成后异步返回。',
    input: '执行事件与会话记录', output: '聊天增量、持久历史和可恢复状态', sources: [['实时主题', 'realtime'], ['会话存储结构', 'schema']] },
];
const deliverySteps = [
  { title: '提交', summary: 'Ada 用 personal_task 提交自包含请求时，可用 useOriginalRequest 保存原文。明确点名的专家随请求送到宿主。',
    input: '目标、原请求或完整描述、显式请求的专家', output: '任务与分配记录', sources: [['personal_task', 'taskTool']] },
  { title: '分配', summary: '分配器检查专家候选能否按契约执行。匹配明确时可以走宿主快速路径；后续仍由 Worker 执行。',
    input: '任务契约、候选专家与能力', output: '选中的专家与执行归属', sources: [['TaskAllocationDispatcher', 'allocation']] },
  { title: '执行', summary: '执行调度器启动专家会话。本例中 Worker 实际读取 sales.csv，再计算每月总额和环比。',
    input: '任务、源文件及执行上下文', output: '模型回复、工具证据与运行记录', sources: [['TaskRunDispatcher', 'runDispatcher'], ['专家预置', 'specialist']] },
  { title: '验收', summary: '协调器检查任务契约、交付物和核验证据。验收通过、待人工复核和运行完成可以是不同状态。',
    input: '执行结果、证据、约束与验收规则', output: '逐项检查结果与任务状态', sources: [['验收判定', 'verification'], ['确定性交付基准', 'taskTest']] },
  { title: '回传', summary: '结果服务把可交付内容写回原聊天。播报模型可以整理结果，已有结果也可以作为交付回退。',
    input: '执行回执与原始会话引用', output: '发送给用户的结果与交付回执', sources: [['交付服务', 'delivery'], ['回复组装', 'compositionReply']] },
];

export const pages = {
  ...handbookPages,
  ...localAppPages,
  journey: journeyPage,
  practice: practicePage,
  benchmark: benchmarkPage,
  index: {
    title: 'xopc Atlas · 工程架构图谱',
    description: '从产品全景到模块源码，探索 xopc 的实际实现。',
    content: `<section class="hero reading-hero">
      <div><p class="eyebrow">xopc 工程架构图谱</p><h1>从一次对话，<br>读懂 <em>xopc</em>。</h1>
      <p class="lede">xopc 是一个能聊天、委派任务和调用工具的个人 AI。跟着一次请求，从界面读到执行过程和源码。</p>
      <div class="hero-links"><a class="button primary" href="./journey.html">跟一次销售分析 ${icon('forward')}</a><a class="text-link" href="#product-overview">探索产品全景 ${icon('forward')}</a></div></div>
      <figure class="reading-trace">
        <figcaption>${icon('chat')} <span>用户请求</span><strong>交给 Data Analyst 分析 CSV</strong></figcaption>
        <ol>
          <li><a href="./journey.html#receive">${icon('gateway')}<span><strong>Gateway</strong><small>接收消息</small></span></a></li>
          <li><a href="./journey.html#delegate">${icon('agent')}<span><strong>Ada</strong><small>分派任务</small></span></a></li>
          <li><a href="./journey.html#execute">${icon('task')}<span><strong>Worker</strong><small>执行分析</small></span></a></li>
        </ol>
        <a class="reading-trace-result" href="./journey.html#deliver">${icon('receipt')}<span><small>结果回到原聊天</small><strong>一月 150 · 二月 210 · 环比 +40%</strong></span></a>
      </figure>
    </section>
    <section class="reading-entry section" aria-labelledby="reading-entry-title">
      <div class="reading-section-head"><div><h2 id="reading-entry-title">从你关心的场景开始</h2><p>按步骤看运行、查回执、读源码。</p></div>
        <a class="reading-action text-link" href="./agent-compare.html">${icon('agent')}并排对比 Agent ${icon('forward')}</a></div>
      ${courseIndex()}</section>
    <section class="section" id="product-overview">${sectionHead('系统全景', '产品怎么连起来', '选择产品能力看参与模块，再点开一个模块查看职责与实现。')}${map()}
    <nav class="chapter-links" aria-label="继续学习">${more('modules', '查技术模块')}${more('architecture-latest', '近期架构变化')}${more('learn', '按主题学习')}${more('practice', '做诊断练习')}${more('benchmark', '看 Ada A/B 案例')}</nav></section>`,
  },
  message: {
    navSection: 'learn',
    title: '一条消息的旅程',
    description: '跟读 xopc Web Chat 从消息进入 Gateway 到模型、工具、实时回复和持久化的过程。',
    content: `${header('User Message', '一条消息的旅程', '从点击发送到回复出现在聊天里，追踪一次 Run 中消息、状态和工具结果的去向。')}
    ${showStory()}
    <section class="section">${sectionHead('运行顺序', '跟着消息走一遍', '此处以 Web Chat 为入口，使用合成样例。')}
    ${stepper('message', messageSteps)}</section>
    <section class="section">${sectionHead('数据视角', '同一轮，对应三种记录')}
    <div class="three-grid">
      <article class="paper"><h3>会话输入</h3><p>说明用户说了什么、归属哪个会话，以及输入正在等待还是已经被处理。</p>${clip('POST /api/sessions/…/inputs\ncontent: 请把这项工作交给…\ndelivery: next')}</article>
      <article class="paper"><h3>模型上下文</h3><p>会话历史经过投影，系统指令与工具定义也随模型请求送出。</p>${clip('system: 组装后的指令\nuser: 用户原文\nassistant / tool: 对话与工具回执')}</article>
      <article class="paper"><h3>聊天呈现</h3><p>实时事件驱动增量显示，REST 与持久历史支撑刷新恢复。</p>${clip('subscribe: run:&lt;runId&gt;\n事件: 文本增量与执行事件\n持久记录: 会话历史与回执')}</article>
    </div>
    ${lab('刷新页面后，聊天怎样找回已经写下来的结果？', `<p>重新读取会话快照。实时 Run 主题用于持续输出，持久化记录为恢复提供依据。跟读 ${label('实时协议', 'realtime')} 和 ${label('模型历史投影', 'transcript')}，比较两者的职责。</p>`)}
    <div class="chapter-links">${more('model-turn', '查看完整模型请求')}${more('tool-calling', '查看工具怎样加载和调用')}${more('session-recovery', '查看停止、重连与恢复')}${more('delivery', '继续看委派怎样执行')}</div></section>`,
  },
  'system-prompt': {
    title: 'System Prompt 图谱',
    description: '对照 xopc 当前运行时样本、双语历史图谱和实际构建源码。',
    content: `${header('System Prompt', '系统指令怎么组成', '从 Agent 角色与档案出发，看每段文字为什么进入请求。展开源码，再读渲染后的中英对照。')}
    <div class="chapter-links"><a class="button primary" href="./agents.html">逐个查看 Agent 与工具</a><a class="text-link" href="#current-ada">查看当前 Ada</a><a class="text-link" href="#prompt-explorer">检索全部提示词样本</a>${more('prompt-reference', '历史双语图谱')}${more('model-turn', '查看模型请求全貌')}${more('kv-cache', '了解 KV Cache')}</div>
    <!--current-personal-agent-->
    <section class="section">${sectionHead('当前源码快照', '按 Agent 探索提示词', '使用对应源码版本的真实构建器和固定样例。缺少译文的行保留原文。')}
      <div class="explorer" id="prompt-explorer"><!--prompt-explorer-fallback--></div>
    </section>
    ${promptDiagram()}
    <section class="section paper archive"><h2>完整中英双语图谱</h2><p>查看历史版本中的标准产品样例、组装与注入索引、独立模型调用，以及逐区块源码摘录。支持检索、复制和分享区块定位。</p><a class="button secondary" href="./prompt-reference.html">浏览双语图谱</a></section>`,
  },
  'architecture-latest': {
    title: '近期架构变化',
    description: '跟读 Agent Store、日历、项目上下文与嵌入浏览器的新路径。',
    navSection: 'modules',
    content: `${header('Architecture', '近期架构变化', '从用户操作沿图找到宿主职责、运行路径和对应源码。')}
    <!--architecture-refresh-->
    <nav class="chapter-links" aria-label="深入阅读"><a class="button primary" href="./system-prompt.html#current-ada">查看当前 Ada</a>${more('modules', '浏览完整技术模块')}</nav>`,
  },

  'prompt-reference': {
    title: '双语提示词图谱',
    description: '按 Agent、构建阶段与独立模型调用探索 xopc 的历史双语提示词与逐段源码。',
    navSection: 'system-prompt',
    extraAssets: '<link href="./assets/prompt-reference.css" rel="stylesheet">\n<script src="./assets/prompt-reference.js" type="module"></script>',
    content: `<header class="chapter-head reference-head">
    <div>
      <a class="text-link reference-back" href="./system-prompt.html">System Prompt</a>
      <h1>双语提示词图谱</h1>
      <p class="lede">按 Agent 阅读归档版本，并追到当时的拼装规则与源码。</p>
    </div>
    <div class="reference-snapshot" id="archive-snapshot" aria-label="归档快照"></div>
  </header>
  <aside class="course-context reference-course-context" data-course-archive-back hidden><div class="course-context-head"><strong>双语提示词归档</strong><a href="./system-prompt.html">回到课程区块</a></div></aside>
  <section class="reference-workbench" aria-label="提示词图谱">
    <div class="step-rail reference-tabs" role="tablist" aria-label="图谱视图">
      <button id="tab-agents" data-tab="agents" type="button" role="tab" aria-selected="true" aria-controls="reference-panel">Agent 提示词</button>
      <button id="tab-flow" data-tab="flow" type="button" role="tab" aria-selected="false" aria-controls="reference-panel" tabindex="-1">组装与注入</button>
      <button id="tab-helpers" data-tab="helpers" type="button" role="tab" aria-selected="false" aria-controls="reference-panel" tabindex="-1">独立模型调用</button>
    </div>
    <div class="reference-workspace" id="reference-panel" role="tabpanel" aria-labelledby="tab-agents">
      <nav class="reference-rail" id="reference-nav" aria-label="图谱导航"></nav>
      <div id="reference-reader" class="reference-reader"><p role="status">正在加载归档样本…</p></div>
    </div>
  </section>
  <dialog id="source-dialog" class="reference-dialog" aria-labelledby="source-title">
    <div class="reference-dialog-layout">
      <header><h2 id="source-title">源码</h2><form method="dialog"><button type="submit" class="plain">关闭</button></form></header>
      <nav id="source-nav" aria-label="相关源码" hidden></nav>
      <div class="reference-dialog-content" id="source-content" tabindex="0" role="region" aria-label="源码摘录"></div>
      <footer><span>行号对应归档时的源码快照。</span><span id="source-status" role="status"></span></footer>
    </div>
  </dialog>
  <div class="reference-toast" id="reference-toast" role="status"></div>
  <noscript>查看双语文本与源码需要开启 JavaScript。</noscript>`,
  },
  'kv-cache': {
    title: 'KV Cache 与提示词缓存',
    description: '通过真实构建器样本理解 xopc 稳定前缀、动态后缀、Provider 缓存和观测指标。',
    content: `${header('KV Cache', '变化留在后缀，前缀可以复用', '模型处理输入时会计算注意力的键和值。Provider 可复用匹配前缀的中间状态，xopc 负责组织可复用的输入并按提供方协议发出请求。')}
    <div class="cache-strip" aria-label="缓存前缀与后缀示意">
      <div class="stable"><span>稳定前缀</span><strong>角色 · 通用规则 · 档案 · 技能目录</strong></div>
      <div class="boundary"><span>边界</span><code>XOPC_CACHE_BOUNDARY</code></div>
      <div class="dynamic"><span>动态后缀</span><strong>运行上下文 · 活跃项目 · 响应语言</strong></div>
    </div>
    <section class="section">${sectionHead('动手比较', '只改活跃项目，会发生什么？', '下方两个样本由当前 xopc 构建器生成。切换样本，比较前后缀的 SHA-256。')}
      <div class="paper cache-lab" id="cache-lab"><p role="status">正在加载样本…</p></div>
    </section>
    <section class="section">${sectionHead('Provider 适配', '同一个边界，多种缓存机制')}
      <div class="table-wrap"><table><thead><tr><th>路径</th><th>xopc 如何准备请求</th><th>关键条件</th></tr></thead><tbody>
        <tr><th>OpenAI / Azure</th><td>官方路径可走隐式复用。兼容的 Responses 模型和凭据可启用显式缓存选项。</td><td>模型兼容标志、目标 API 与凭据能力</td></tr>
        <tr><th>Anthropic / Bedrock</th><td>将稳定段和历史转换为原生缓存控制或缓存点。</td><td>模型支持、缓存策略与寿命</td></tr>
        <tr><th>Google</th><td>可显式创建或复用 <code>cachedContents</code>，随后把资源名放入请求。</td><td>模型适配与稳定内容满足缓存条件</td></tr>
        <tr><th>XOPC Cloud</th><td>发送哈希后的会话亲和标识与前缀边界提示。返回缓存读写计量时可据此观测。</td><td>当前路由资格和上游计量</td></tr>
      </tbody></table></div>
      <div class="source-strip">${label('边界处理', 'cacheBoundary')}${label('策略选择', 'cachePolicy')}${label('负载转换', 'cachePayload')}${label('Google 缓存', 'cacheGoogle')}${label('Cloud 亲和', 'cacheAffinity')}</div>
    </section>
    <section class="section">${sectionHead('观察与诊断', '从前缀指纹到计量')}
      <div class="three-grid">
        <article class="paper"><h3>看策略</h3><p><code>runtime.promptCache</code> 提供 <code>auto/off</code> 和 <code>short/long</code>。具体行为取决于提供方和模型能力。</p>${label('缓存配置说明', 'cacheDoc')}</article>
        <article class="paper"><h3>比输入</h3><p>检查稳定前缀、模型、工具定义等。动态项目变化会反映在后缀，模型或工具变化也可能影响复用条件。</p>${label('缓存键', 'cacheKey')}</article>
        <article class="paper"><h3>看回执</h3><p>结合同一提供方的缓存读写 token、总输入 token 和耗时判断。上游缺少缓存计量时保留未知。</p>${label('缓存观测', 'cacheMetrics')}</article>
      </div>
      <div class="chapter-links">${more('model-turn', '查看前缀所在的完整请求')}${more('reliability', '跟踪缓存用量与耗时')}</div>
      ${lab('前缀指纹相同，能证明 Provider 已命中吗？', '<p>指纹证明样本中前缀一致。线上是否真正复用，还要结合原生请求条件和 Provider 的缓存读写回执。这个站只执行提示词构建，不调用模型。</p>')}
    </section>`,
  },
  delivery: {
    navSection: 'learn',
    title: '从委派到交付',
    description: '理解 xopc 中 Ada、宿主、Worker、验收、原聊天交付之间的边界。',
    content: `${header('Task Lifecycle', '工作怎样回到聊天', '用一个数据分析案例区分前台确认、后台执行、宿主验收和结果回传。')}
    ${showStory()}
    <section class="section">${sectionHead('任务路径', '从 Ada 提交到原会话交付')}${stepper('delivery', deliverySteps)}</section>
    <section class="section outcome-grid">
      <article class="paper"><p class="eyebrow">合成输入</p><h2>sales.csv</h2>${clip('date,amount\n2026-01-01,100\n2026-01-15,50\n2026-02-01,120\n2026-02-15,90')}</article>
      <article class="paper"><p class="eyebrow">预期聊天结果</p><h2>150 · 210 · +40%</h2><p>一月和二月总额分别为 150 和 210，环比为 (210 − 150) ÷ 150 = 40%。</p><p>在 GPT‑5.6 Sol 的两轮有效对照里，两版都两次交付了正确结果，宿主验收各通过一次。</p></article>
    </section>
    ${lab('聊天已收到正确结果，为什么任务还显示待验收？', `<p>交付回执记录结果是否进入原聊天。验收回执记录契约和证据检查是否通过。工具已读取源文件且数字正确时，仍可能缺少宿主验收所需的结构化证据。</p><p>可以先查 ${label('验收判定', 'verification')}，再对照 ${label('交付服务', 'delivery')}。</p>`)}
    <div class="chapter-links">${more('task-artifacts', '深入文件发布与验收')}${more('personal-report', '查看长报告怎样交付为网页')}${more('reliability', '用交付回执定位问题')}${more('system-prompt', '比较 Ada 与 Worker 指令')}</div>`,
  },
  updates: {
    title: '站点更新与源码版本',
    description: '查看 xopc Atlas 当前源码版本、样本变更和定时更新方式。',
    content: `${header('Snapshots', '站点更新与源码版本', '解说按主题维护，系统指令样本与源码定位随公开 xopc 主分支重新生成。')}
    <section class="section paper" id="update-summary"><h2>当前快照</h2><p role="status">正在加载版本…</p></section>
    <nav class="chapter-links" aria-label="本次更新">${more('architecture-latest', '近期架构变化')}<a class="text-link" href="./system-prompt.html#current-ada">当前 Ada 系统指令</a></nav>
    <!--course-updates-->
    <section class="section paper"><h2>更新怎么运行</h2><p>GitHub Actions 每天检查主分支，每周跑完整重建与对照。只在生成内容变化时提交快照。GitHub Pages 由同一条工作流发布。</p><p>每个源码链接固定到对应 xopc commit。译文未覆盖的新行会显示原文。历史图谱作为独立入口保留。</p></section>`,
  },
};
