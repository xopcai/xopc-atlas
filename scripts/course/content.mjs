export const courseRevision = '28e6400a9ca7a882823c1d28103b8ef954c7abf7';
export const repository = 'https://github.com/xopcai/xopc';
export const salesRequest = '请把这项工作交给 Data Analyst，读取工作区中的 sales.csv，计算一月和二月销售额及二月环比，完成后在当前聊天用纯文本交付。';

const step = (id, title, actor, summary, input, output, sources, links, evidence) => ({
  id, title, actor, summary, input, output, sources, links, evidence,
});

export const scenarios = [
  {
    id: 'sales', shortTitle: '销售分析', title: '一次销售分析怎么交付', description: '从聊天发出委派，沿 Gateway、Ada 和 Data Analyst 追到结果回流。', request: salesRequest,
    steps: [
      step('receive', '接收消息', '用户 · Gateway', 'Gateway 接收聊天输入，持久化后交给会话领取。输入 ID、会话 ID 和 Run ID 分别标识用户这次提交、持续聊天和一次执行。', '用户原文、附件引用、会话', '会话输入和接收回执', ['inputProtocol', 'inputCoordinator'], [['一条消息的旅程', 'message.html'], ['断线与恢复', 'session-recovery.html']], 'input'),
      step('delegate', 'Ada 委派', 'Ada · 任务调度', 'Ada 提交自包含任务，并保留用户明确点名的专家。宿主先找到符合条件的执行者，再启动 Worker。', '分析目标、显式专家、交付要求', '任务、执行者和 Run', ['taskTool', 'allocation'], [['委派与交付', 'delivery.html']], 'assignment'),
      step('context', '组装上下文', 'Worker · 模型适配', '运行时组装工作指令、会话历史与本轮工具。Skill 目录可进入稳定前缀，正文读取发生在需要时。', 'Agent 档案、历史和工作区', 'System Prompt、消息与工具定义', ['composition', 'skillCatalog'], [['System Prompt 装配', 'system-prompt.html#prompt-role'], ['Skill 加载', 'skill-loading.html#skill-loading-step-0'], ['KV Cache', 'kv-cache.html']], 'context'),
      step('execute', '执行与回执', 'Worker · 工具 · Provider', '模型返回调用请求。宿主匹配工具并执行，随后用调用 ID 将结果交回下一次模型请求。', '工具名、调用 ID 和参数', '工具事件、结果与下一轮请求', ['toolBeforeCall', 'toolEvents'], [['Tool 加载与调用', 'tool-calling.html#tool-calling-step-4'], ['模型请求与历史', 'model-turn.html']], 'tool'),
      step('deliver', '验收与交付', '任务协调 · 原聊天', '任务协调器根据契约检查结果。交付服务把可交付内容写回原聊天，交付回执提供另一条可核对的记录。', '执行结果、证据和交付要求', '验收状态和聊天交付回执', ['verification', 'delivery'], [['委派与交付', 'delivery.html'], ['验收和产物', 'task-artifacts.html']], 'delivery'),
    ],
  },
  {
    id: 'conversation', shortTitle: '聊天恢复', title: '聊天中断后怎样接着看', description: '先核对消息是否已提交，再看能否补回断线期间的事件。', request: '用户让 Ada 检查发布清单。运行中关闭页面，重新打开后继续看结果。',
    steps: [
      step('input', '确认输入已接收', '聊天客户端 · Gateway', '先确认发送动作是否被接收。Gateway 持久化会话输入，客户端可以按原来的消息标识核对，避免重连时重复提交。', '用户消息、会话与客户端消息标识', '可核对的输入记录', ['inputCoordinator'], [['查看输入持久化', 'session-recovery.html#session-recovery-step-0'], ['一条消息的旅程', 'message.html']], 'recoveryInput'),
      step('history', '从游标补回事件', '客户端 · 实时事件缓冲区', '断线后用最后收到的事件序号重新订阅。缓冲区还留有后续事件时，服务端只发送游标之后的内容。', '运行主题和最后事件序号', '顺序回放的后续事件', ['journeyBroker'], [['查看按游标重连', 'session-recovery.html#session-recovery-step-2']], 'recoveryReplay'),
      step('recover', '遇到回放缺口时读取快照', '客户端 · Gateway', '游标太旧时会收到回放缺口。客户端再用持久会话快照校准已经写入的消息，并接上剩余事件。', 'realtime.gap、会话 ID 和仍可用的事件', '恢复到与 Gateway 一致的聊天状态', ['journeyRecovery', 'journeySnapshot'], [['查看如何用快照校准', 'session-recovery.html#session-recovery-step-3']], 'recoveryGap'),
    ],
  },
  {
    id: 'automation', shortTitle: '自动报告', title: '自动化怎样生成一份报告', description: '把计划触发、本次运行结果和通知回执分开看。', request: '每天检查发布清单，保留本次巡检摘要。示例将通知设为关闭，可以从运行记录打开结果。',
    steps: [
      step('trigger', '计划到期并入队', '自动化调度', '计划到期产生触发事件。宿主把事件和本轮运行写入队列，后续按运行 ID 单独追踪。', '已启用的巡检计划和到期事件', '待执行的运行记录', ['journeyAutomationDue', 'journeyAutomationQueue'], [['查看触发如何被接受', 'automations.html#automations-step-1']], 'automationTrigger'),
      step('gather', '领取并运行巡检', '执行 Agent', '宿主先领取队列中的运行，再把巡检指令交给 Agent。课程用固定执行输出，展示宿主怎样记录运行阶段。', '巡检指令和排队运行', '执行事件和固定巡检摘要', ['journeyAutomationQueue'], [['查看运行怎样保存', 'automations.html#automations-step-2'], ['工作数据', 'workspace-data.html']], 'automationRun'),
      step('report', '查看摘要与通知记录', '运行记录 · 通知交付', '自动化成功后，摘要可从该次运行读取。通知有独立策略与回执。本例关闭通知，保留下一次计划。若是交还给 Ada 的长篇任务报告，还有单独的网页打包路径。', '本轮摘要、运行状态和通知策略', '可查看的巡检结果、通知记录与下一次计划', ['journeyAutomationReceipt', 'journeyAutomationDelivery'], [['查看通知和下一轮', 'automations.html#automations-step-3'], ['延伸阅读：Ada 长报告如何打包', 'personal-report.html#personal-report-step-1']], 'automationReport'),
    ],
  },
  {
    id: 'connections', shortTitle: '连接与跨端', title: '从连接到跨端执行', description: '先确定服务账号，再看设备怎样执行并交回成果。', request: '从连接的服务读取发布材料，交给指定设备处理，再从聊天查看产物。账号选择和产物回传用独立样本演示。',
    steps: [
      step('discover', '确认使用哪个账号', 'Agent · Connector', '宿主先检查连接与授权，再看当前目标是否能唯一确定账号。两个账号都可用时，会留下选择入口。', '目标服务、当前任务范围和候选账号', '已选账号，或仍待选择', ['journeyConnector', 'journeyPreflight'], [['查看账号怎样选择', 'connections.html#connections-step-1'], ['Tool 发现', 'tool-calling.html#tool-calling-step-3']], 'accountChoice'),
      step('authorize', '核对账号能否使用', 'Connector · 授权', '选定账号后再检查它是否可用。指定账号缺失时，宿主保留该请求的账号限制，并提示恢复连接。', '指定账号、Agent 与操作权限', '可用账号，或需要恢复连接', ['journeyConnector', 'connectorRecovery'], [['查看调用前的授权检查', 'connections.html#connections-step-2']], 'accountCheck'),
      step('device', '选定设备并执行', 'Gateway · 设备', 'Gateway 按工具和执行目标选择设备。设备前后台状态、当前授权和必要的用户确认，都会影响这次调用能否执行。', '所需工具、目标设备与授权', '设备执行回执', ['journeyDeviceExport', 'journeyDeviceTest'], [['查看设备执行步骤', 'devices.html#devices-step-2'], ['实时与语音', 'realtime-media.html']], 'deviceRun'),
      step('artifact', '核验并取回产物', '设备 · Gateway 成果存储', '设备上传产物字节，Gateway 核对摘要和大小后给出产物引用。回读时可以用相同的摘要确认取回的是同一份数据。', '设备上报的摘要、文件大小与实际字节', '已核验的产物引用和下载记录', ['journeyDeviceVerify', 'journeyDeviceDownload'], [['查看产物回传步骤', 'devices.html#devices-step-3'], ['文件与媒体', 'media-files.html']], 'deviceArtifact'),
    ],
  },
];

export const chapterPlaces = Object.fromEntries([
  ['message', 'sales', 'receive'], ['delivery', 'sales', 'delegate'], ['system-prompt', 'sales', 'context'],
  ['skill-loading', 'sales', 'context'], ['kv-cache', 'sales', 'context'], ['model-turn', 'sales', 'execute'],
  ['tool-calling', 'sales', 'execute'], ['task-artifacts', 'sales', 'deliver'],
  ['session-recovery', 'conversation', 'recover'], ['memory-context', 'conversation', 'history'],
  ['automations', 'automation', 'trigger'], ['personal-report', 'automation', 'report'],
  ['connections', 'connections', 'discover'], ['devices', 'connections', 'device'], ['media-files', 'connections', 'artifact'],
  ['realtime-media', 'connections', 'device'], ['providers', 'sales', 'context'], ['agent-tools', 'sales', 'execute'],
  ['product-search', 'automation', 'gather'], ['workspace-data', 'automation', 'gather'],
].map(([page, scenario, stepId]) => [page, { scenario, stepId }]));

const archiveSections = (ada, worker = ada) => Object.fromEntries([
  ['ada', 'personal', ada], ['data-analyst', 'data-analyst', worker],
].map(([key, agent, section]) => [key, `view=agents&agent=${agent}&lang=both&section=${section}`]));

export const promptNodes = [
  { id: 'role', title: '角色与规则', summary: '角色、协调规则和执行倾向定义本轮 Agent 的职责。', input: 'Agent 角色和档案', output: '基础指令', source: 'composition', labels: ['产品身份', '个人协调', '个人助理', '执行倾向'], archive: archiveSections('coord', 'exec') },
  { id: 'tools', title: '工具与技能', summary: '工具概要可以写入系统指令。工具的参数声明和 Skill 正文有各自的加载路径。', input: '已注册工具与可见 Skill', output: '指令中的目录和操作指引', source: 'skillCatalog', labels: ['工具概览', '可用技能索引'], archive: archiveSections('tooling', 'skills-list') },
  { id: 'boundary', title: '缓存边界', summary: '稳定段与运行时变化分开。最终能否命中缓存取决于 Provider 和请求条件。', input: '稳定指令与会话上下文', output: '带缓存边界的系统指令', source: 'cacheBoundary', labels: ['缓存分界'], archive: archiveSections('boundary') },
  { id: 'runtime', title: '动态上下文', summary: '把当前会话、角色身份和响应语言等信息带到本轮。历史、当前输入与函数声明分别进入模型请求。', input: '当前运行信息与用户设置', output: '完整请求的系统指令部分', source: 'providerRequest', labels: ['运行时信息', '当前 Agent 身份', '响应语言', '个人会话动态快照'], archive: archiveSections('runtime') },
];

export const trackedChapters = {
  'system-prompt': ['composition', 'bootstrap', 'ada', 'cacheBoundary', 'skillCatalog'],
  'skill-loading': ['skillSources', 'skillLoader', 'skillVisibility', 'skillGating', 'skillView', 'skillReload'],
  'tool-calling': ['toolAssembly', 'toolActivation', 'toolDiscovery', 'toolBeforeCall', 'toolProtection', 'toolEvents', 'executionPolicy'],
  'message': ['inputProtocol', 'inputCoordinator', 'gatewayRunner'],
  'delivery': ['taskTool', 'allocation', 'runDispatcher', 'verification', 'delivery'],
  'session-recovery': ['storageRecovery', 'transcript', 'journeyBroker', 'journeyRecovery', 'journeySnapshot'],
  'memory-context': ['memoryArchitecture', 'memoryGuide', 'memoryLearning'],
  'kv-cache': ['cacheBoundary', 'cachePolicy', 'cachePayload'],
  'automations': ['automationEvent', 'journeyAutomationQueue', 'journeyAutomationDelivery'],
  'personal-report': ['reportPackaging', 'reportRender', 'reportArchive'],
  'connections': ['journeyPreflight', 'journeyConnector', 'connectorRecovery'],
  'devices': ['deviceGuide', 'journeyDeviceExport', 'journeyDeviceVerify', 'journeyDeviceTest'],
};
