export const deliveryRevision = '31c52dad94612bf5689a4748878c11cc4566b40f';

export const deliverySources = {
  productSearchPrompt: ['src/personal-agent/prompts.ts', 85],
  productSearchGateway: ['src/gateway/hono/routes/search.ts', 10],
  productSearchTool: ['src/agent/tools/product-search-tool.ts', 15],
  productSearchRuntime: ['src/capabilities/runtime/product-search.ts', 45],
  productSearchRegistration: ['src/agent/tools/factory.ts', 989],
  productSearchLinks: ['packages/gateway-contract/src/product-delivery.ts', 159],
  productSearchTest: ['src/gateway/hono/routes/__tests__/projects-routes.test.ts', 316],
  reportDelivery: ['src/tasks/task-result-delivery-service.ts', 94],
  reportPackaging: ['src/personal-agent/reply-result.ts', 38],
  reportReuse: ['src/personal-agent/reply-result.ts', 71],
  reportTitle: ['src/personal-agent/reply-report-title.ts', 167],
  reportRender: ['src/personal-agent/reply-report-html.ts', 472],
  reportArchive: ['src/personal-agent/reply-composer.ts', 515],
  reportTest: ['src/personal-agent/__tests__/reply-result.test.ts', 126],
};

export const deliveryLessons = {
  'product-search': {
    tag: '工作对象与工具',
    title: '从对象搜索到可点击引用',
    summary: '跟踪全局搜索和 Ada 如何使用同一套查询实现，再把已查到的对象交给界面打开。',
    question: '想继续上周的 CSV 任务时，搜索框和 Ada 各自怎样找到正确的任务？',
    flow: [
      ['从搜索入口发起', '全局搜索走已认证的 /api/search。Ada 在工具已注册时可调用 product_search，按对象类型或项目缩小范围。', '查询词、可选对象类型或项目', '带访问上下文的查询', 'productSearchTool'],
      ['按入口限制可读范围', 'HTTP 根据 Gateway 的 scope 决定可查类型。Agent 查其他会话时沿用跨会话和条目访问策略，并排除当前会话。', '访问范围、对象类型、查询词', '允许查询的对象及会话条目', 'productSearchRuntime'],
      ['把命中转成引用', '共享查询返回包含类型、真实 ID、标题和可用动作的引用。标题完全匹配优先，其次是前缀和包含匹配。', '可见的聊天、项目、任务或笔记命中', '排序后的引用、可能的截断标记', 'productSearchGateway'],
      ['由界面打开对象', 'Agent 工具把引用放进结构化结果表，打开动作按引用生成产品路由。多个相近结果保留供用户选择。', '命中对象的引用', '可打开的对象入口', 'productSearchLinks'],
    ],
    example: ['找到上次的月度汇总', 'Ada，找到「发布准备」项目里的 CSV 月度汇总任务。', '命中：CSV 月度汇总（任务）\n所属：发布准备\n操作：打开任务，或在聊天中继续。', '合成示例。点击动作使用查询回执中的对象 ID。'],
    decisions: [
      ['定位对象和读取原始对话各有工具', 'Ada 的提示词在工具可用时用 product_search 找入口，用 session_search 查阅其他对话的原始轮次。', 'productSearchPrompt'],
      ['查询入口共享，访问条件各自传入', '工具工厂按服务是否可用注册工具。查询保留调用面的身份和授权上下文。', 'productSearchRegistration'],
      ['客户端消费结构化引用', '标题用来展示，类型和 ID 用来导航。任务引用还可以声明在聊天中继续的动作。', 'productSearchLinks'],
    ],
    exercise: ['比较全局搜索与 Agent 结果卡', '用合成笔记和会话查询同一关键词，对照引用类型、ID 和可打开的路由。再缩小访问范围，复查会话是否仍出现在结果里。', 'productSearchTest', 'pnpm exec vitest run src/gateway/hono/routes/__tests__/projects-routes.test.ts packages/gateway-contract/src/product-delivery.test.ts'],
    related: ['workspace-data', 'agent-tools', 'system-prompt'],
  },
  'personal-report': {
    tag: '个人助理与交付',
    title: '长报告怎样交付为网页',
    summary: '从 Worker 已发布的文件和报告正文出发，跟踪 Ada 如何复用或生成可预览网页，以及成果怎样进入 Space。',
    question: 'CSV 汇总附带一份很长的分析报告。原聊天怎么保留结论，同时让读者打开完整内容？',
    flow: [
      ['接收任务交付', '个人会话的交付服务把可用 HTML 成果投影为 site，给通用文件名补上可读标题，并保留交付状态。', 'Worker 正文、状态、已发布成果', '报告正文与规范化引用', 'reportDelivery'],
      ['判断是否需要打包', '普通正文超过 1200 字符才进入长报告路径。超过 750 字符且带表格或至少三个二至六级标题，也会进入。', '报告 Markdown', '长报告判断', 'reportPackaging'],
      ['优先复用已发布成果', '先查找校验值相同且可下载的原始报告，再检查 Worker 已发布的自包含 HTML。两者均未命中时，从 Markdown 生成带目录和表格的独立 HTML。', '报告正文与现有成果', '复用的成果，或新增的 HTML 附件', 'reportReuse'],
      ['回到聊天并归档', '聊天回复保留结论和待办，完整内容可从成果打开。新生成的网页附件随回复归档到 Space，同一任务的后续报告可归入同一个条目的不同版本。', '短回复、报告引用、任务与交付标识', '聊天回执和可回访的成果', 'reportArchive'],
    ],
    example: ['月度汇总的交付回执', 'sales.csv 计算得一月 150、二月 210。\nWorker 尚未发布网页，交付附一份带表格的长分析。', '聊天：二月环比增长 40%。\n成果：可预览、可下载的月度汇总 HTML。\nSpace：可回访报告版本。', '合成示例。CSV 数据文件仍可作为独立成果交付。'],
    decisions: [
      ['先查已有成果', '同一份原始报告或可复用的 Worker 网页可沿用原文件。这个分支依赖交付引用的可用性和实际文件。', 'reportReuse'],
      ['显示标题和文件名各有规则', '标题从报告、任务标题和目标中提取，并清理文件名中的标记和不适用字符。', 'reportTitle'],
      ['回退渲染无需再次调用模型', 'Markdown 在本地按固定规则生成 HTML，原始 HTML 文本经过转义，链接按允许的协议处理。', 'reportRender'],
    ],
    exercise: ['复验复用、回退和 Space 版本', '对照可复用的 Worker 网页和需要外部样式表的网页，检查是否新增了附件。再比较同一任务两版报告的 Space 条目。', 'reportTest', 'pnpm exec vitest run src/personal-agent/__tests__/reply-result.test.ts src/personal-agent/__tests__/reply-report-html.test.ts'],
    related: ['delivery', 'task-artifacts', 'workspace-data'],
  },
};
