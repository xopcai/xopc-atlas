export const toolsRevision = '28e6400a9ca7a882823c1d28103b8ef954c7abf7';

export const toolLessons = {
  'tool-calling': {
    tag: 'Agent Runtime',
    title: 'Tool 加载与调用机制',
    summary: '从 Agent 的候选工具追到模型实际收到的定义，再跟着一次调用看权限校验、执行事件和结果回流。',
    question: '同一个会话里，为什么 read_file 一开始就能调用，data_batch 要先搜索才会出现？模型发来的调用由谁执行？',
    flow: [
      ['组装候选工具', 'AgentManager 读取会话对应的有效 Agent 配置，将禁用名单、allowlist、工作区和 Skill 管理器传给 Tool Factory。Factory 根据运行环境构造内置工具、外部发现入口和设备能力等，给实际运行的工具加上执行保护。', '有效 Agent 配置、工作区和宿主能力', '具有名称、参数 schema 和 execute 的候选定义', 'toolAssembly'],
      ['按会话筛选', '宿主从会话元数据与执行身份解析策略。Ada 的个人对话、个人请求 Worker 和通用执行 Agent 有各自的工具范围，计划或只读模式以及委派授权会进一步收窄范围。', '候选工具、会话身份、交互模式和执行授权', '会话允许使用的工具', 'executionPolicy'],
      ['激活并声明', 'xopc 将工具适配为 pi 的 ToolDefinition。默认可见的定义直接随 Provider 请求发送，延迟工具按策略和会话状态激活。模型请求中的工具定义带名称、描述和参数 schema，System Prompt 提供使用指引。', '已筛选定义、曝光标记和会话内已加载状态', '这次模型请求的工具声明', 'toolActivation'],
      ['按需查找工具', '模型在允许发现时可调用 tool_search。匹配的延迟工具会进入后续请求的工具声明；一部分 Connector 返回的是引用，模型先用 xopc_tool_describe 取得契约，再带准确 revision 调用 xopc_tool_execute。搜索不会扩大当前授权。', '能力关键词和当前会话可用的目录', '已激活工具、外部引用，或连接与安装候选', 'toolDiscovery'],
      ['校验并执行', '模型给出工具名、调用 ID 和 JSON 参数。pi 匹配当前工具声明并校验参数，xopc 在执行前应用运行策略和授权检查。通过后由宿主执行工具；包装层处理取消、超时、并发和可重试性。', 'toolCall、参数 schema 和会话权限', '执行回执、参数错误或拦截结果', 'toolBeforeCall'],
      ['发布执行事件', '会话订阅把工具开始、增量更新与结束事件送到上层。工具抛出的错误由运行时标记；有些业务失败会通过结构化 details 返回，也要一起看。', '工具执行状态、回执和 toolCallId', '供上层消费的事件与最终结果', 'toolEvents'],
      ['回流到下一轮', 'pi 将回执写成 toolResult，与发起调用的 toolCall 共享 ID。会话历史投影保留能配对的调用与结果，Provider 再编码成自身格式。模型根据回执继续调用或给出最终回复。', '已产生的调用、回执和会话历史', '带工具结果的下一次模型请求', 'toolHistory'],
    ],
    lab: 'tool-calling',
    example: ['同一个回合里看见两种加载时机', '初始请求声明 read_file 和 tool_search。\n模型先用 tool_search 查找 data_batch，再调用 read_file 读取测试文件。', '第二次请求新增 data_batch 的声明。\nread_file 的结果随后以 function_call_output 回到下一次请求，并通过 call_id 与原调用配对。', '实验使用脚本化模型响应和真实 xopc 运行时，记录实际生成的 OpenAI Responses 请求、工具事件及会话投影。'],
    decisions: [
      ['按需激活减少首轮 schema', '常用工具随请求准备好，低频能力可延后。已激活的延迟定义可随会话状态复用，恢复时核对工具契约。', 'toolActivation'],
      ['工具契约和执行保护各有职责', '桥接层把 xopc 的参数定义和执行函数交给 pi。执行包装会传递取消信号，并仅对明确声明幂等的工具启用自动重试。', 'toolProtection'],
      ['服务连接与调用授权由宿主判断', '原生 MCP 可由 pi 扩展接入，外部发现也可以通过 Connector 返回受约束的引用与账户候选。能查到能力后，执行仍需满足实际连接和授权。', 'nativeToolDiscovery'],
    ],
    exercise: ['复验首轮声明、延迟激活与错误回执', '在实验中比较 tool_search 前后的声明，再查看合法调用如何关联下一轮结果。最后去掉 read_file 必填的 path，观察校验错误仍沿同一个调用 ID 返回。', 'toolFactoryTests', 'pnpm exec vitest run src/agent/tools/__tests__/factory.test.ts src/agent/tools/__tests__/executor.test.ts src/agent/embedded/__tests__/tool-search-extension.test.ts src/agent/embedded/__tests__/xopc-tools-bridge.test.ts src/agent/embedded/__tests__/session-tool-result-guard.test.ts'],
    related: ['agent-tools', 'skill-loading', 'model-turn', 'connections'],
  },
};
