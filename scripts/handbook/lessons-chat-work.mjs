export const chatWorkRevision = '895445b68f3c19fb723fb1afbf3ac19313e5b725';
export const chatWorkSources = {
  asyncMediaTools: ['src/agent/tools/factory.ts', 614],
  videoDraftConfirm: ['src/video-generation/confirm-draft.ts', 61],
  mediaStatusPrompt: ['src/media/generation-prompt-context.ts', 59],
  mediaChatDelivery: ['src/media/generation-delivery.ts', 125],
  asyncMediaTest: ['src/media/__tests__/unified-media-generation.test.ts', 133],
  calendarApi: ['src/gateway/hono/routes/calendar.ts', 88],
  calendarCommand: ['src/agent/tools/calendar-tool-handler.ts', 236],
  calendarRecurrence: ['src/calendar/recurrence.ts', 203],
  calendarOccurrenceWrite: ['src/calendar/service.ts', 801],
  calendarSchedule: ['src/chat-schedules/service.ts', 115],
  calendarTest: ['src/calendar/__tests__/calendar-service.test.ts', 134],
};

export const chatWorkLessons = {
  'async-media': {
    tag: '聊天与后台作业',
    title: '媒体生成怎样回到原聊天',
    summary: '追踪图片、音乐和视频从聊天工具进入后台作业，查看生成状态怎样进入下一轮，以及结果如何按渠道送达。',
    question: '请 Ada 为 sales.csv 的月报生成封面。工具已经回执排队，下一次追问怎样得到当前状态？',
    flow: [
      ['按会话选择工具', '工具工厂按会话类型和渠道选择生成工具。交互聊天可以提交异步作业，CLI 和内部自动化等会话保留同步图片工具。', '会话类型、来源和模型配置', '本轮可注册的媒体工具', 'asyncMediaTools'],
      ['提交请求或确认草稿', '图片和音乐请求可启动作业。视频先准备草稿，宿主收到确认后再尝试提交。', '生成要求或对视频草稿的确认', '作业回执或待确认草稿', 'videoDraftConfirm'],
      ['下一轮读取最新作业状态', '宿主按会话和当前 transcript 读取近期状态，写入动态提示词。追问时，模型可用最新状态解释之前的排队回执，聊天历史不增加状态消息。', '当前会话、transcript 和持久作业记录', '本轮状态摘要', 'mediaStatusPrompt'],
      ['按会话来源交付', 'Web 聊天会话收到实时刷新并呈现卡片。外部消息渠道在作业进入终态后收到附件或提示，交付成功时宿主记录已送达。', '作业状态事件和原会话路由', '卡片刷新、附件或状态提示', 'mediaChatDelivery'],
    ],
    example: ['给月报生成一张封面', '在原聊天里请求生成 sales.csv 月报封面。', '工具首轮回执：已排队。\n稍后追问：按作业记录回答当前状态。\n生成完成：在原会话打开图片。', '合成示例。排队、生成成功和渠道送达各有可核对的记录。'],
    decisions: [
      ['状态摘要只取当前 transcript', '恢复或继续会话时，先核对当前 transcript，再检查作业 ID 和状态。', 'mediaStatusPrompt'],
      ['外部送达成功后记账', '服务用会话与作业键阻止并发重复投递，并在发送完成后记录交付。排查时分别看作业终态与投递结果。', 'mediaChatDelivery'],
      ['确认视频草稿后再提交', '用户可以先检查草稿，宿主在确认时解析当前草稿并尝试提交。', 'videoDraftConfirm'],
    ],
    exercise: ['复验终态分流与作业状态', '检查重复终态事件、Web 实时刷新和工具回执后的动态上下文断言。', 'asyncMediaTest', 'pnpm exec vitest run src/media/__tests__/unified-media-generation.test.ts'],
    related: ['media-files', 'model-turn', 'session-recovery'],
  },
  calendar: {
    tag: '工作区与日历',
    title: '日历怎样展开重复日程',
    summary: '沿 Agent 工具、Gateway 和日历服务，理解查询窗口怎样展开重复日程，以及只改其中一次时如何保存。',
    question: '每个工作日核对 sales.csv，只把周二的核对移到 10:00。系统怎样保留其他日程？',
    flow: [
      ['从工作区或聊天进入日历', 'Web 使用 Gateway 日历 API。Agent 的日历命令将输入校验后交给同一日历服务，结果可带事件引用。', '时间范围、日程字段或修改指令', '日历查询或写入请求', 'calendarCommand'],
      ['将重复规则展开到查询窗口', '服务按事件时区推算发生日期，跳过例外，再取与查询窗口相交的实例。列表与冲突检查可以使用这些实际时间段。', '原事件、重复规则、例外与查询范围', '窗口内的日程实例', 'calendarRecurrence'],
      ['单独改一次时保留原系列', '改单次时，服务将原日期记为例外，再创建独立事件。只取消单次则在原系列中记录例外。', '事件 ID、修改范围和发生日期', '更新后的系列与可选的独立事件', 'calendarOccurrenceWrite'],
    ],
    example: ['只改周二的核对', '工作日 09:30 核对 sales.csv。仅把周二改为 10:00。', '原系列：仍为工作日 09:30，周二记为例外。\n独立事件：周二 10:00。\n查询周二：显示调整后的一次。', '合成示例。日程实例使用事件时区计算。'],
    decisions: [
      ['查询和修改共享日历服务', '从页面验证时，顺着 Gateway 路由可以检查同一套查询窗口、修改范围和版本冲突处理。', 'calendarApi'],
      ['返回冲突供调用方判断', '写入结果可包含重叠日程。测试也覆盖用已占用窗口计算工作时间内的空档。', 'calendarTest'],
      ['日历事件与聊天计划各有入口', '日历记录及查询日程。要在指定时间让聊天执行一次工作，查阅聊天计划服务的创建和触发路径。', 'calendarSchedule'],
    ],
    exercise: ['复验单次改期和取消', '先查询工作日系列，取消其中一天再挪动另一天，核对例外日期及独立事件。', 'calendarTest', 'pnpm exec vitest run src/calendar/__tests__/calendar-service.test.ts src/gateway/hono/routes/__tests__/calendar-routes.test.ts src/agent/tools/__tests__/calendar-tools.test.ts'],
    related: ['workspace-data', 'automations', 'agent-tools'],
  },
};
