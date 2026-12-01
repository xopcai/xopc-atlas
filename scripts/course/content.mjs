export const courseRevision = '28e6400a9ca7a882823c1d28103b8ef954c7abf7';
export const repository = 'https://github.com/xopcai/xopc';
export const salesRequest = '请把这项工作交给 Data Analyst，读取工作区中的 sales.csv，计算一月和二月销售额及二月环比，完成后在当前聊天用纯文本交付。';

const step = (id, title, actor, summary, input, output, sources, links, evidence) => ({
  id, title, actor, summary, input, output, sources, links, evidence,
});

export const scenarios = [
  {
    id: 'sales', title: '一次销售分析怎么交付', description: '从聊天发出委派，沿 Gateway、Ada 和 Data Analyst 追到结果回流。', request: salesRequest,
    steps: [
      step('receive', '接收消息', '用户 · Gateway', 'Gateway 接收聊天输入，持久化后交给会话领取。输入 ID、会话 ID 和 Run ID 分别标识用户这次提交、持续聊天和一次执行。', '用户原文、附件引用、会话', '会话输入和接收回执', ['inputProtocol', 'inputCoordinator'], [['一条消息的旅程', 'message.html'], ['断线与恢复', 'session-recovery.html']], 'input'),
      step('delegate', 'Ada 委派', 'Ada · 任务调度', 'Ada 提交自包含任务，并保留用户明确点名的专家。宿主先找到符合条件的执行者，再启动 Worker。', '分析目标、显式专家、交付要求', '任务、执行者和 Run', ['taskTool', 'allocation'], [['委派与交付', 'delivery.html']], 'assignment'),
      step('context', '组装上下文', 'Worker · 模型适配', '运行时组装工作指令、会话历史与本轮工具。Skill 目录可进入稳定前缀，正文读取发生在需要时。', 'Agent 档案、历史和工作区', 'System Prompt、消息与工具定义', ['composition', 'skillCatalog'], [['System Prompt 装配', 'system-prompt.html#prompt-role'], ['Skill 加载', 'skill-loading.html#skill-loading-step-0'], ['KV Cache', 'kv-cache.html']], 'context'),
      step('execute', '执行与回执', 'Worker · 工具 · Provider', '模型返回调用请求。宿主匹配工具并执行，随后用调用 ID 将结果交回下一次模型请求。', '工具名、调用 ID 和参数', '工具事件、结果与下一轮请求', ['toolBeforeCall', 'toolEvents'], [['Tool 加载与调用', 'tool-calling.html#tool-calling-step-4'], ['模型请求与历史', 'model-turn.html']], 'tool'),
      step('deliver', '验收与交付', '任务协调 · 原聊天', '任务协调器根据契约检查结果。交付服务把可交付内容写回原聊天，交付回执提供另一条可核对的记录。', '执行结果、证据和交付要求', '验收状态和聊天交付回执', ['verification', 'delivery'], [['委派与交付', 'delivery.html'], ['验收和产物', 'task-artifacts.html']], 'delivery'),
    ],
  },
  {
    id: 'conversation', title: '聊天中断后怎样接着看', description: '沿输入、实时事件与持久历史排查聊天断线。', request: '用户在 Ada 执行时关闭了聊天页面，重新打开后查看结果。',
    steps: [
      step('input', '记录输入', 'Gateway', '提交成功后可用持久输入状态检查是否已被领取。', '用户消息与会话', '持久输入记录', ['inputCoordinator'], [['会话输入', 'message.html']], 'input'),
      step('history', '准备会话历史', 'Agent · 会话存储', '会话投影从持久记录恢复模型需要的历史，记忆另按本轮相关性和范围选择。', '会话与记忆数据', '投影后的模型历史和选中的记忆', ['transcript', 'memoryArchitecture'], [['模型历史', 'model-turn.html'], ['上下文与记忆', 'memory-context.html']], 'history'),
      step('recover', '重新订阅与读取', '客户端 · Gateway', '客户端拉取持久会话快照，并用实时连接接收后续 Run 事件。', '会话 ID 和实时运行标识', '已写入的聊天记录和后续增量', ['realtime', 'storageRecovery'], [['会话恢复', 'session-recovery.html']], 'recovery'),
    ],
  },
  {
    id: 'automation', title: '自动化怎样生成一份报告', description: '跟着触发、会话和交付拆解后台运行。', request: '定期整理项目进度，并在运行完成后查看报告。',
    steps: [
      step('trigger', '触发运行', '自动化调度', '调度器接受计划或事件，派发一次独立运行。', '计划或事件', '可追踪的后台执行', ['automationDispatcher', 'automationEvent'], [['自动化', 'automations.html']], 'automation'),
      step('gather', '选取工作证据', '执行 Agent', '运行按当前权限和目标获取项目证据，模型请求仍使用自身会话状态。', '目标、权限和相关项目', '引用与运行输出', ['workspaceGuide', 'modelRouting'], [['工作数据', 'workspace-data.html'], ['模型来源', 'providers.html']], 'history'),
      step('report', '保存结果', '报告 · 交付', '运行结果通过报告或相应的交付入口变成用户能查看的对象。', '执行结果和输出约束', '报告和相关回执', ['automationGuide'], [['Ada 报告如何交付', 'personal-report.html'], ['任务产物', 'task-artifacts.html']], 'delivery'),
    ],
  },
  {
    id: 'connections', title: '从连接到跨端执行', description: '看连接、账号选择、设备与产物如何进入一次请求。', request: '从已连接的服务读取材料，必要时指定设备处理，再在聊天查看输出。',
    steps: [
      step('discover', '发现可用能力', 'Agent · Connector', '宿主按会话策略发现可用能力，并根据账号与连接状态决定是否需要用户操作。', '服务名、会话权限和账号', '工具引用、账号选择或连接提示', ['connectorPreflight', 'accountSelection'], [['外部连接与授权', 'connections.html'], ['Tool 发现', 'tool-calling.html#tool-calling-step-3']], 'connection'),
      step('device', '选定执行端', 'Gateway · 设备', '运行时按设备能力和授权路由。设备产物通过受管入口回到聊天或项目。', '执行要求和设备能力', '设备回执和产物引用', ['deviceGuide', 'artifactBroker'], [['跨端与设备', 'devices.html'], ['文件与媒体', 'media-files.html'], ['实时与语音', 'realtime-media.html']], 'device'),
    ],
  },
];

export const chapterPlaces = Object.fromEntries([
  ['message', 'sales', 'receive'], ['delivery', 'sales', 'delegate'], ['system-prompt', 'sales', 'context'],
  ['skill-loading', 'sales', 'context'], ['kv-cache', 'sales', 'context'], ['model-turn', 'sales', 'execute'],
  ['tool-calling', 'sales', 'execute'], ['task-artifacts', 'sales', 'deliver'],
  ['session-recovery', 'conversation', 'recover'], ['memory-context', 'conversation', 'history'],
  ['automations', 'automation', 'trigger'], ['personal-report', 'automation', 'report'],
  ['connections', 'connections', 'discover'], ['devices', 'connections', 'device'], ['media-files', 'connections', 'device'],
  ['realtime-media', 'connections', 'device'], ['providers', 'sales', 'context'], ['agent-tools', 'sales', 'execute'],
  ['product-search', 'automation', 'gather'], ['workspace-data', 'automation', 'gather'],
].map(([page, scenario, stepId]) => [page, { scenario, stepId }]));

const archiveSections = (ada, worker = ada) => Object.fromEntries([
  ['ada', 'personal', ada], ['data-analyst', 'data-analyst', worker],
].map(([key, agent, section]) => [key, `view=agents&agent=${agent}&lang=both&section=${section}`]));

export const promptNodes = [
  { id: 'role', title: '角色与规则', summary: '角色、协调规则和执行倾向定义本轮 Agent 的职责。', input: 'Agent 角色和档案', output: '基础指令', source: 'composition', labels: ['产品身份', '个人协调', '执行倾向'], archive: archiveSections('coord', 'exec') },
  { id: 'tools', title: '工具与技能', summary: '工具概要可以写入系统指令。工具的参数声明和 Skill 正文有各自的加载路径。', input: '已注册工具与可见 Skill', output: '指令中的目录和操作指引', source: 'skillCatalog', labels: ['工具概览', '可用技能索引'], archive: archiveSections('tooling', 'skills-list') },
  { id: 'boundary', title: '缓存边界', summary: '稳定段与运行时变化分开。最终能否命中缓存取决于 Provider 和请求条件。', input: '稳定指令与会话上下文', output: '带缓存边界的系统指令', source: 'cacheBoundary', labels: ['缓存分界'], archive: archiveSections('boundary') },
  { id: 'runtime', title: '动态上下文', summary: '把当前会话、角色身份和响应语言等信息带到本轮。历史、当前输入与函数声明分别进入模型请求。', input: '当前运行信息与用户设置', output: '完整请求的系统指令部分', source: 'providerRequest', labels: ['运行时信息', '当前 Agent 身份', '响应语言'], archive: archiveSections('runtime') },
];

export const trackedChapters = {
  'system-prompt': ['composition', 'bootstrap', 'ada', 'cacheBoundary', 'skillCatalog'],
  'skill-loading': ['skillSources', 'skillLoader', 'skillVisibility', 'skillGating', 'skillView', 'skillReload'],
  'tool-calling': ['toolAssembly', 'toolActivation', 'toolDiscovery', 'toolBeforeCall', 'toolProtection', 'toolEvents', 'executionPolicy'],
  'message': ['inputProtocol', 'inputCoordinator', 'gatewayRunner'],
  'delivery': ['taskTool', 'allocation', 'runDispatcher', 'verification', 'delivery'],
  'session-recovery': ['storageRecovery', 'realtime', 'transcript'],
  'memory-context': ['memoryArchitecture', 'memoryGuide', 'memoryLearning'],
  'kv-cache': ['cacheBoundary', 'cachePolicy', 'cachePayload'],
  'automations': ['automationDispatcher', 'automationEvent'],
  'connections': ['connectorPreflight', 'accountSelection', 'connectorRecovery'],
  'devices': ['deviceGuide', 'artifactBroker', 'deviceTest'],
};
